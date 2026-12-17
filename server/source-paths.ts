import { realpath, stat } from 'node:fs/promises';
import type { IncomingMessage } from 'node:http';
import path from 'node:path';
import { documentPaths } from '../src/prompt-repo/document-paths';
import { manifestFromPromptRepoFiles } from '../src/prompt-repo/layout';
import type { MemoryRepository } from '../src/prompt-repo/memory-repository';

const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

// Do not include host paths in project descriptions, exports, control commands or shared servers.
export async function localSourcePaths(
  repo: MemoryRepository,
  id: string | null,
  req: IncomingMessage,
  bindHost?: string,
) {
  const paths: Record<string, string> = Object.create(null);
  const root = repo.sourcePath;
  if (
    !root ||
    !loopback.has(bindHost ?? '') ||
    !loopback.has(req.socket.remoteAddress ?? '') ||
    req.headers['sec-fetch-site'] !== 'same-origin' ||
    !/^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(req.headers.host ?? '') ||
    Object.keys(req.headers).some((key) => key === 'forwarded' || key.startsWith('x-forwarded-'))
  )
    return paths;
  const files = new Set(await repo.allFiles());
  const layout = manifestFromPromptRepoFiles(repo.name, [...files]);
  if (!layout.ok) return paths;
  const document = layout.documents.find((item) => item.id === id);
  if (!document) return paths;
  const definitions = await repo.definitions();
  for (const file of documentPaths({ definitions }, document)) {
    if (!files.has(file)) continue;
    const absolute = path.resolve(root, file);
    const relative = path.relative(root, absolute);
    if (path.isAbsolute(relative) || relative === '..' || relative.startsWith('..' + path.sep)) continue;
    try {
      if ((await realpath(absolute)) === absolute && (await stat(absolute)).isFile()) paths[file] = absolute;
    } catch {
      // A file in the isolated copy may not exist in the source checkout.
    }
  }
  return paths;
}
