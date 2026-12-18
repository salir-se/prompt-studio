import { lstat, realpath } from 'node:fs/promises';
import type { IncomingMessage } from 'node:http';
import path from 'node:path';
import { documentPaths, sourcePrefix } from '../src/prompt-repo/document-paths';
import { isInsidePromptRepo, manifestFromPromptRepoFiles } from '../src/prompt-repo/layout';
import type { MemoryRepository } from '../src/prompt-repo/memory-repository';

const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

export function canUseLocalPaths(repo: MemoryRepository, req: IncomingMessage, bindHost?: string) {
  return !!repo.sourcePath && directLocalRequest(req, bindHost);
}

export function directLocalRequest(req: IncomingMessage, bindHost?: string) {
  return (
    loopback.has(bindHost ?? '') &&
    loopback.has(req.socket.remoteAddress ?? '') &&
    req.headers['sec-fetch-site'] === 'same-origin' &&
    /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(req.headers.host ?? '') &&
    !Object.keys(req.headers).some((key) => key === 'forwarded' || key.startsWith('x-forwarded-'))
  );
}

// A Git worktree has a .git file. Never follow a changed root or read repository configuration.
export async function checkout(root: string) {
  if (!path.isAbsolute(root) || root.startsWith('\\\\') || root.startsWith('//')) return;
  const absolute = path.resolve(root);
  try {
    const canonical = await realpath(absolute);
    if (path.relative(absolute, canonical) !== '' || (await lstat(absolute)).isSymbolicLink()) return;
    const marker = await lstat(path.join(canonical, '.git'));
    if (marker.isDirectory() || marker.isFile()) return canonical;
  } catch {
    // The local checkout may have moved or been deleted.
  }
}

export async function setSourceRoot(repo: MemoryRepository, id: string, prefix: string, root: string | null) {
  if (root === null) {
    delete repo.localSourceRoots[prefix];
    return;
  }
  const sources = (await repo.definitions()).documentSources;
  if (!sources || !Object.hasOwn(sources, id) || !sources[id].some((file) => sourcePrefix(file) === prefix))
    throw new Error('Choose a prefix declared by this document.');
  const folder = await checkout(root);
  if (!folder) throw new Error('Enter the absolute path of an existing local Git checkout without symbolic links.');
  repo.localSourceRoots = { ...repo.localSourceRoots, [prefix]: folder };
}

export async function verifiedFile(root: string, relative: string, directory = false) {
  if (!isInsidePromptRepo(relative)) return;
  const absolute = path.resolve(root, relative);
  try {
    let current = root;
    for (const part of relative.split('/')) {
      current = path.join(current, part);
      if ((await lstat(current)).isSymbolicLink()) return;
    }
    const info = await lstat(absolute);
    if ((await realpath(absolute)) === absolute && (directory ? info.isDirectory() : info.isFile())) return absolute;
  } catch {
    // Missing or inaccessible files remain visible as unavailable references.
  }
}

// Only actual source rows may use an explicit local override. Prompt and design paths stay in the review project.
export async function localSourcePaths(
  repo: MemoryRepository,
  id: string | null,
  req: IncomingMessage,
  bindHost?: string,
) {
  const paths: Record<string, string> = Object.create(null);
  if (!repo.sourcePath || !canUseLocalPaths(repo, req, bindHost)) return paths;
  const files = new Set(await repo.allFiles());
  const layout = manifestFromPromptRepoFiles(repo.name, [...files]);
  if (!layout.ok) return paths;
  const document = layout.documents.find((item) => item.id === id);
  if (!document) return paths;
  const definitions = await repo.definitions();
  const roots = new Map<string, string | undefined>();
  for (const [index, file] of documentPaths({ definitions }, document).entries()) {
    const prefix = index >= 2 ? sourcePrefix(file) : undefined;
    let absolute;
    if (repo.startupSource) {
      if (index >= 2 && repo.startupSource.files.some((item) => item.path === document.path && item.source === file)) {
        const root = await checkout(repo.sourcePath);
        if (root) absolute = await verifiedFile(root, file);
      }
    } else if (prefix && Object.hasOwn(repo.localSourceRoots, prefix)) {
      if (!roots.has(prefix)) roots.set(prefix, await checkout(repo.localSourceRoots[prefix]));
      const mapped = roots.get(prefix);
      if (mapped) absolute = await verifiedFile(mapped, file.slice(prefix.length + 1));
    } else if (files.has(file)) {
      absolute = await verifiedFile(repo.sourcePath, file);
    }
    if (absolute) paths[file] = absolute;
  }
  return paths;
}
