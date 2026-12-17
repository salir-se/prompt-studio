// @vitest-environment node
// @module-tag pure
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';

it('forwards --manifest relative to the caller, preserving the packaged fallback and environment override', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'studio-launcher-'));
  try {
    const launcher = path.join(root, 'bin/prompt-studio.mjs');
    const cwd = path.join(root, 'caller');
    for (const dir of ['bin', 'server', 'caller']) await mkdir(path.join(root, dir));
    await copyFile('bin/prompt-studio.mjs', launcher);
    await writeFile(
      path.join(root, 'server/main.js'),
      `
      export function runStandaloneServer(env, options) {
        console.log(env.STUDIO_MANIFEST_PATH ?? options.defaultManifestPath);
      }
    `,
    );
    function selected(args: string[], override?: string) {
      return execFileSync(process.execPath, [launcher, ...args], {
        cwd,
        encoding: 'utf8',
        env: { STUDIO_MANIFEST_PATH: override },
      })
        .trim()
        .split('\n')
        .at(-1);
    }
    const absolute = path.join(root, 'custom.json');
    expect(selected([])).toBe(path.join(root, 'studio-manifest/manifest.json'));
    expect(selected(['--manifest', absolute])).toBe(absolute);
    expect(selected(['--manifest', 'missing.json'])).toBe(path.join(cwd, 'missing.json'));
    expect(selected(['--manifest', 'ignored.json'], absolute)).toBe(absolute);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
