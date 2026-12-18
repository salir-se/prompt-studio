import { createHash } from 'node:crypto';
import { realpath, lstat } from 'node:fs/promises';
import path from 'node:path';
import * as git from 'isomorphic-git';
import { MemoryRepository } from '../src/prompt-repo/memory-project';
import { DIR, MAX_BYTES, MAX_FILES, safePath } from '../src/prompt-repo/repository-policy';

export function contentHash(text: string | null) {
  return text === null ? null : createHash('sha256').update(text).digest('hex');
}

// Read committed blobs only. No checkout, filters, hooks, index or working-tree files.
export async function refreshSource(repo: MemoryRepository, prefix: string, from?: string) {
  const root = prefix ? Object.hasOwn(repo.localSourceRoots, prefix) && repo.localSourceRoots[prefix] : repo.sourcePath;
  if (!root || (await realpath(root)) !== root || !(await lstat(path.join(root, '.git'))).isDirectory())
    throw new Error('Choose a local Git checkout without symbolic links.');
  const { repo: source } = await MemoryRepository.localGitObjects(root);
  const options = { fs: source.fs, dir: DIR };
  const previous =
    from ??
    [...repo.refreshHistory].reverse().find((entry) => entry.prefix === prefix && !entry.rolledBack)?.incoming ??
    (prefix ? undefined : repo.baseCommit);
  if (!previous || !/^[a-f0-9]{40}$/.test(previous))
    throw new Error('Enter the previous 40-character source commit for this checkout.');
  const incoming = await git.resolveRef({ ...options, ref: 'HEAD' });
  let bytes = 0;
  async function snapshot(ref: string) {
    await git.readCommit({ ...options, oid: ref });
    const files = new Map<string, string>();
    await git.walk({
      ...options,
      trees: [git.TREE({ ref })],
      map: async (file, [entry]) => {
        if (!entry || (await entry.type()) !== 'blob') return;
        if (!safePath(file) || (await entry.mode()) === 0o120000)
          throw new Error('Source revisions must contain safe paths without symbolic links.');
        files.set(file, await entry.oid());
        if (files.size > MAX_FILES) throw new Error('Too many files to review in one source revision.');
      },
    });
    return {
      files,
      async read(file: string) {
        const oid = files.get(file);
        if (!oid) return null;
        const { blob } = await git.readBlob({ ...options, oid });
        bytes += blob.length;
        if (bytes > MAX_BYTES || blob.length > 1024 * 1024)
          throw new Error('Source comparison exceeds the project or document size limit.');
        const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(blob);
        if (text.includes('\0')) throw new Error('Choose UTF-8 prompt documents.');
        return text;
      },
    };
  }
  return { previous, incoming, base: await snapshot(previous), head: await snapshot(incoming) };
}
