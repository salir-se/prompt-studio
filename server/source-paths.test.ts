// @vitest-environment node
// @module-tag pure
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import type { IncomingMessage } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { MemoryRepository } from '../src/prompt-repo/memory-repository';
import { emptyProjectDefinitions } from '../src/prompt-repo/project-definitions';
import { localSourcePaths } from './source-paths';

it('only exposes existing project files from the original checkout to direct local requests', async () => {
  const repo = new MemoryRepository('Local');
  await repo.initialize();
  await repo.patch(
    [
      { path: 'prompts/test.md', text: 'Hello' },
      { path: 'prompts/link.md', text: 'Linked' },
      { path: 'prompts/missing.md', text: 'Missing' },
    ],
    {
      ...emptyProjectDefinitions('Local'),
      documentSources: { test: ['untracked.txt', 'prompts/link.md', 'prompts/missing.md'] },
    },
  );
  const request = (headers = {}, remoteAddress = '127.0.0.1') =>
    ({
      headers: { host: 'localhost:3000', 'sec-fetch-site': 'same-origin', ...headers },
      socket: { remoteAddress },
    }) as IncomingMessage;
  const read = (req = request(), host = '127.0.0.1') => localSourcePaths(repo, 'test', req, host);
  expect(await read()).toEqual({});
  const dir = await realpath(await mkdtemp(path.join(tmpdir(), 'studio-source-')));
  try {
    repo.sourcePath = dir;
    await mkdir(path.join(dir, 'prompts'));
    const file = path.join(dir, 'prompts/test.md');
    await writeFile(file, 'Hello');
    await writeFile(path.join(dir, 'untracked.txt'), 'Private');
    await symlink(file, path.join(dir, 'prompts/link.md'));
    expect(await read()).toEqual({ 'prompts/test.md': file });
    expect(await read(request(), '0.0.0.0')).toEqual({});
    expect(await read(request({}, '192.0.2.1'))).toEqual({});
    for (const headers of [
      { host: 'example.org' },
      { 'sec-fetch-site': 'cross-site' },
      { forwarded: 'for=192.0.2.1' },
      { 'x-forwarded-host': 'example.org' },
    ]) {
      expect(await read(request(headers))).toEqual({});
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
