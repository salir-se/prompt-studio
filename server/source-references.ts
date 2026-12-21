import * as fs from 'node:fs';
import { lstat, open } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { extractPromptFileReferences } from '@prompt-studio/prompts';
import * as git from 'isomorphic-git';
import { manifestFromPromptRepoFiles } from '../src/prompt-repo/layout';
import type { MemoryRepository } from '../src/prompt-repo/memory-repository';
import {
  MAX_TEXT_BYTES,
  ProjectFileConflict,
  projectTextFile,
  readProjectFile,
} from '../src/prompt-repo/project-files';
import { safeAdoptionReferencePath } from '../src/prompt-repo/reference-path';
import { DIR, safePath } from '../src/prompt-repo/repository-policy';
import { projectReferenceCandidates } from '../src/references-resolver';
import { checkout, verifiedFile } from './source-paths';

export function allowedReference(path: string) {
  if (
    !safePath(path) ||
    path.includes(':') ||
    /\.local\.[^/]+$/i.test(path) ||
    /(?:^|[/.\-_])(?:secrets?|credentials?|private|passwords?|tokens?|api[_-]?keys?)(?:[/.\-_]|$)/i.test(path)
  )
    return false;
  // Allow known documentation subtrees without opening other hidden files, settings or workflows.
  let visible = path.replace(/(^|\/)\.(?:agents|claude)\/skills\//g, '$1skills/');
  if (/\.(?:md|markdown|mdx)$/i.test(path)) {
    visible = visible.replace(/(^|\/)\.claude\/(agents|rules)\//g, '$1$2/').replace(/^\.github\//, 'github/');
    visible = visible.replace(/\.(?:markdown|mdx)$/i, '.md');
  } else if (/^\.github\/(?:ISSUE_TEMPLATE|PULL_REQUEST_TEMPLATE)(?:\/|\.)/i.test(path)) {
    visible = visible.slice(1);
  }
  return safeAdoptionReferencePath(visible);
}

function allowedInstruction(path: string) {
  return (
    /\.md$/i.test(path) &&
    allowedReference(
      path.replace(/(^|\/)\.claude\/(?=(?:CLAUDE\.md|AGENTS\.md|commands\/|output-styles\/))/, '$1claude/'),
    )
  );
}

// An adopted document retains its original relative base. This metadata never grants access to the file itself.
export function adoptedSource(paths?: readonly string[]) {
  return paths?.length === 1 && allowedInstruction(paths[0]) ? paths[0] : undefined;
}

function links(text: string, source: string, only?: string) {
  return new Set(
    extractPromptFileReferences(text)
      .flatMap((ref) => projectReferenceCandidates(ref.path, source, ref.loadBeforeBody))
      .filter((path) => (only === undefined || path === only) && allowedReference(path)),
  );
}

// Replay the chain from the saved document on every request. A via path alone never grants access.
async function candidates(repo: MemoryRepository, id: string | null, via: readonly string[], only?: string) {
  if (!repo.startupSource || !repo.sourcePath) throw new Error('Choose a local Claude Code import.');
  if (via.length > 8) throw new Error('Follow up to eight intermediate Markdown files from a document.');
  const layout = manifestFromPromptRepoFiles(repo.name, await repo.allFiles());
  const document = layout.ok && layout.documents.find((doc) => doc.id === id);
  if (!document) throw new Error('Choose an existing document.');
  const mapping = repo.startupSource.files;
  let source =
    mapping.find((file) => file.path === document.path)?.source ??
    adoptedSource((await repo.definitions()).documentSources?.[document.id]) ??
    document.path;
  let text = await repo.read(document.path);
  let index: Awaited<ReturnType<typeof trackedCheckout>> | undefined;
  for (const step of via) {
    if (!/\.(?:md|markdown|mdx)$/i.test(step) || !links(text, source, step).has(step))
      throw new Error('Follow a Markdown link from the current file.');
    const copy = mapping.find((file) => file.source === step)?.path ?? step;
    if (repo.vol.existsSync(DIR + '/' + copy)) {
      text = (await readProjectFile(repo, copy)).text;
    } else {
      index ??= await trackedCheckout(repo.sourcePath);
      const bytes = index.tracked.has(step) && (await sourceBytes(index.root, step, true).catch(() => undefined));
      if (!bytes) throw new Error('An intermediate Markdown file is unavailable.');
      text = projectTextFile(step, bytes).text;
    }
    source = step;
  }
  const paths = links(text, source, only);
  if (!paths.size) return { source, paths: [] };
  const { root, tracked } = index ?? (await trackedCheckout(repo.sourcePath));
  return { source, root, paths: [...paths].filter((path) => tracked.has(path)) };
}

async function trackedCheckout(sourcePath: string) {
  const root = await checkout(sourcePath);
  if (!root || !(await lstat(join(root, '.git'))).isDirectory())
    throw new Error('The original Git checkout is unavailable. Check the source folder.');
  // Consult the committed tree, never arbitrary untracked files or the user's staging area.
  const tracked = new Set(await git.listFiles({ fs, dir: root, ref: 'HEAD' }));
  return { root, tracked };
}

// Sample a short prefix for the graph. Preview and import always validate the full file.
async function sourceBytes(root: string, path: string, full: boolean) {
  const absolute = await verifiedFile(root, path);
  if (!absolute) return;
  const file = await open(absolute, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > MAX_TEXT_BYTES) return;
    const buffer = Buffer.alloc(full ? stat.size : Math.min(stat.size, 512));
    const { bytesRead } = await file.read(buffer);
    if (bytesRead !== buffer.length) return;
    if (
      full ||
      !new TextDecoder('utf-8', { fatal: true }).decode(buffer, { stream: bytesRead < stat.size }).includes('\0')
    )
      return buffer;
  } finally {
    await file.close();
  }
}

export async function sourceReferences(repo: MemoryRepository, id: string | null, via: readonly string[] = []) {
  const { source, root, paths } = await candidates(repo, id, via);
  return { source, files: await readablePaths(root, paths) };
}

async function readablePaths(root: string | undefined, paths: string[]) {
  const files: string[] = [];
  if (root)
    for (const path of paths) {
      if (await sourceBytes(root, path, false).catch(() => undefined)) files.push(path);
    }
  return files.sort();
}

export async function sourceFile(repo: MemoryRepository, id: string | null, path: string, via: readonly string[] = []) {
  const { root, paths } = await candidates(repo, id, via, path);
  const bytes = root && paths.includes(path) && (await sourceBytes(root, path, true).catch(() => undefined));
  if (!bytes) throw new Error('Choose an available text file referenced by the saved document.');
  return projectTextFile(path, bytes);
}

export async function importReference(
  repo: MemoryRepository,
  body: { id: string; path: string; expectedHash: string; via?: readonly string[] },
) {
  const { path, text, hash } = await sourceFile(repo, body.id, body.path, body.via);
  if (hash !== body.expectedHash)
    throw new ProjectFileConflict('The source file changed. Preview it again before importing.');
  await copyReference(repo, path, text);
  repo.revision++;
  await repo.describe();
}

export async function copyReference(repo: MemoryRepository, path: string, text: string) {
  const target = DIR + '/' + path;
  if (repo.vol.existsSync(target)) throw new ProjectFileConflict('The project already contains this path.');
  await repo.fs.promises.mkdir(posix.dirname(target), { recursive: true });
  await repo.fs.promises.writeFile(target, text, { flag: 'wx' });
  repo.editedFiles.push(path);
}

export function checkoutReader(sourcePath: string) {
  let index: ReturnType<typeof trackedCheckout> | undefined;
  return async (path: string) => {
    const { root, tracked } = await (index ??= trackedCheckout(sourcePath));
    if (!tracked.has(path)) return;
    const bytes = await sourceBytes(root, path, true);
    return bytes && projectTextFile(path, bytes).text;
  };
}

/** Rebuild the startup preview from tracked instructions without opening a different project. */
export async function startupCheckout(sourcePath: string) {
  const { root, tracked } = await trackedCheckout(sourcePath);
  const files = [...tracked].filter(allowedInstruction).sort();
  return {
    files,
    references(source: string, text: string) {
      return readablePaths(
        root,
        [...links(text, source)].filter((path) => tracked.has(path)),
      );
    },
    async read(path: string) {
      if (!files.includes(path)) throw new Error('Choose a tracked instruction.');
      const bytes = await sourceBytes(root, path, true);
      if (!bytes) throw new Error('This instruction is unavailable or exceeds the file size limit.');
      return projectTextFile(path, bytes).text;
    },
  };
}
