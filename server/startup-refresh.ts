import { lstat, readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { startupImportFiles } from '../src/prompt-repo/claude-startup';
import type { MemoryRepository } from '../src/prompt-repo/memory-project';
import { isContextMarkdown } from '../src/prompt-repo/project-definitions';
import { MAX_BYTES } from '../src/prompt-repo/repository-policy';
import { claudeStartup } from './claude-startup';
import { startupTarget } from './import-startup';
import type { refreshSource } from './refresh-source';

// Only imported paths and tracked Markdown selected by discovery are eligible.
// An inaccessible path is an error, never a suggestion to delete a Studio copy.
async function diskText(root: string, file: string) {
  if (!isContextMarkdown(file)) throw new Error('Invalid startup source.');
  let current = root;
  try {
    for (const segment of file.split('/')) {
      current = path.join(current, segment);
      if ((await lstat(current)).isSymbolicLink()) throw new Error('Symbolic links are unsupported.');
    }
    const stat = await lstat(current);
    if (!stat.isFile() || stat.size > 1024 * 1024 || (await realpath(current)) !== current)
      throw new Error('Invalid file.');
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await readFile(current));
    if (text.includes('\0')) throw new Error('Binary content.');
    return text;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw new Error('Cannot read ' + file + '. Check its location, size and UTF-8 encoding.', { cause: error });
  }
}

export async function startupChanges(
  repo: MemoryRepository,
  git: Awaited<ReturnType<typeof refreshSource>>,
  used: Set<string>,
) {
  const baseline = repo.startupSource!;
  const mapped = new Map(baseline.files.map((file) => [file.source, file]));
  const cache = new Map<string, string | null>();
  let bytes = 0;
  async function disk(file: string) {
    if (cache.has(file)) return cache.get(file)!;
    const text = await diskText(repo.sourcePath!, file);
    bytes += Buffer.byteLength(text ?? '');
    if (bytes > MAX_BYTES) throw new Error('Working tree comparison exceeds 32 MiB.');
    cache.set(file, text);
    return text;
  }
  const plan = await claudeStartup(repo, false, baseline.folder, null, {
    files: [...git.head.files.keys()].sort(),
    read: async (file) => {
      const text = await disk(file);
      if (text === null) throw new Error('Missing file.');
      return text;
    },
  });
  const { startup, later } = startupImportFiles(plan);
  const changes = new Map<
    string,
    {
      path: string;
      previous: string | null;
      incoming: string | null;
      committed: string | null;
      gitChanged: boolean;
      addition: boolean;
    }
  >();
  const sources = new Set([
    ...mapped.keys(),
    ...(plan.folder === baseline.folder ? [...startup, ...later].map((row) => row.path) : []),
  ]);
  for (const file of mapped.values()) used.add(file.path.split('/')[1].replace(/\.md$/, ''));
  for (const source of sources) {
    const file = mapped.get(source);
    const previous = file?.text ?? null;
    const incoming = await disk(source);
    const gitChanged = git.base.files.get(source) !== git.head.files.get(source);
    if (previous === incoming && !gitChanged) continue;
    const committed = await git.head.read(source);
    if (incoming === null && previous === null && committed === null) continue;
    changes.set(source, {
      path: file?.path ?? startupTarget(source, used).path,
      previous,
      incoming,
      committed,
      gitChanged,
      addition: !file,
    });
  }
  return changes;
}
