// @vitest-environment node
// @module-tag pure
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { MemoryRepository } from '../src/prompt-repo/memory-repository';
import { claudeStartup } from './claude-startup';

async function project(files: Record<string, string>) {
  return MemoryRepository.importArchive({
    format: 'prompt-studio-project-files@1',
    name: 'Test',
    files: Object.entries(files).map(([path, text]) => ({ path, base64: Buffer.from(text).toString('base64') })),
  });
}

it('follows project ancestors, imports and rule triggers without mutating an authored graph', async () => {
  const graph = { entryPoints: ['existing'], edges: [] };
  const repo = await project({
    'prompts/existing.md': 'Written by the team',
    '.prompt-studio/project.json': JSON.stringify({
      format: 'prompt-studio-project@1',
      name: 'Test',
      variables: [],
      tools: [],
      contextGraph: graph,
    }),
    'AGENTS.md': 'Alternate',
    'CLAUDE.md': 'Read @docs/style.md and @docs/style.md. See `@README.md`.\n\n```\n@README.md\n```',
    'README.md': 'Keep out',
    'docs/style.md': '@../CLAUDE.md @other.md',
    'docs/other.md': 'Nested imports',
    'packages/CLAUDE.md': 'Package',
    'packages/api/.claude/CLAUDE.md': 'API',
    'packages/api/CLAUDE.local.md': 'Local',
    '.claude/rules/a/base.md': 'Always',
    '.claude/rules/api.md': '---\npaths: [src/**]\n---\nAPI',
    '.claude/skills/check/SKILL.md': '---\ndisable-model-invocation: true\n---\nCheck',
    '.claude/skills/check/references/review.md': 'Never automatically loaded',
    '.claude/agents/editor.md': 'Editor',
    'packages/api/.claude/skills/build/SKILL.md': '---\ncontext: fork\n---\nBuild',
    '.claude/settings.json': 'PRIVATE_SETTING',
  });
  const startup = await claudeStartup(repo, false, 'packages/api/', 'docs/other.md');
  expect(startup.startup.map((x) => x.path)).toEqual([
    'CLAUDE.md',
    'docs/style.md',
    'docs/other.md',
    '.claude/rules/a/base.md',
    'packages/CLAUDE.md',
    'packages/api/.claude/CLAUDE.md',
    'packages/api/CLAUDE.local.md',
  ]);
  expect(startup.warnings).toEqual([]);
  expect(startup.later).toHaveLength(4);
  expect(startup.later).toContainEqual(
    expect.objectContaining({ reason: 'Explicit invocation only', metadata: false }),
  );
  expect(startup.later).toContainEqual(
    expect.objectContaining({ reason: 'Full instructions when invoked · Isolated session', metadata: true }),
  );
  expect(startup.later).toContainEqual(expect.objectContaining({ reason: 'When a file matches src/**' }));
  expect(startup.preview?.text).toBe('Nested imports');
  expect(JSON.stringify(startup)).not.toContain('PRIVATE_SETTING');
  expect((await repo.definitions()).contextGraph).toEqual(graph);
  expect(repo.revision).toBe(0);
});

it('uses AGENTS defaults only when the launch path has no Claude instructions', async () => {
  const repo = await project({
    'AGENTS.md': 'Shared',
    '.claude/AGENTS.md': 'Agent',
    '.agents/AGENTS.md': 'Not a startup file',
    'app/CLAUDE.md': 'Package',
    'app/AGENTS.md': 'Other',
    'lib/AGENTS.md': 'Library',
    'docs/README.md': 'Plain text',
    'docs/.claude/skills/check/SKILL.md': 'Nested skill',
  });
  const root = await claudeStartup(repo, false, '', null);
  expect(root.startup.map((row) => row.path)).toEqual(['AGENTS.md', '.claude/AGENTS.md']);
  expect(root.later.map((row) => row.path)).toEqual([
    'app/CLAUDE.md',
    'docs/.claude/skills/check/SKILL.md',
    'lib/AGENTS.md',
  ]);
  const nested = await claudeStartup(repo, false, 'app/', null);
  expect(nested.startup.map((row) => row.path)).toEqual(['app/CLAUDE.md']);
  expect(nested.later).toEqual([]);
});

it('bounds relative imports, warns about unavailable sources and never previews arbitrary paths', async () => {
  const repo = await project({
    'CLAUDE.md': '@1.md @../outside.md @/abs.md @.prompt-studio/hidden.md',
    '1.md': '@2.md',
    '2.md': '@3.md',
    '3.md': '@4.md',
    '4.md': '@5.md',
    '5.md': 'Too deep',
    '.claude/rules/bad.md': '---\npaths: [\n---\nMalformed',
    'private.md': 'Ordinary file',
  });
  const result = await claudeStartup(repo, false, '../', 'private.md');
  expect(result.folder).toBe('');
  expect(result.preview).toBeUndefined();
  expect(result.startup.map((x) => x.path)).toEqual(['CLAUDE.md', '1.md', '2.md', '3.md', '4.md']);
  for (const message of ['external', 'four import levels', 'bad.md'])
    expect(result.warnings.join(' ')).toContain(message);
});

it('keeps local-only instructions outside the archive and ignores symlinks and untracked import targets', async () => {
  const repo = await project({ 'AGENTS.md': 'Shared' });
  const dir = await mkdtemp(path.join(tmpdir(), 'studio-instructions-'));
  try {
    repo.sourcePath = dir;
    await mkdir(path.join(dir, '.git'));
    await writeFile(path.join(dir, 'CLAUDE.local.md'), 'Local @other.md');
    await writeFile(path.join(dir, 'other.md'), 'Do not read');
    await symlink('other.md', path.join(dir, 'CLAUDE.md'));
    const remote = await claudeStartup(repo, false, null, 'CLAUDE.local.md');
    expect(remote.startup.map((x) => x.path)).toEqual(['AGENTS.md']);
    expect(remote.preview).toBeUndefined();
    expect((await claudeStartup(repo, true, null, 'CLAUDE.local.md')).preview).toBeUndefined();
    repo.openedWorktree = true;
    const local = await claudeStartup(repo.copy(), true, null, 'CLAUDE.local.md');
    expect(local.startup).toEqual([{ path: 'CLAUDE.local.md', local: true, reason: 'Local instructions' }]);
    expect(local.preview?.text).toBe('Local @other.md');
    expect((await repo.archive()).files.map((x) => x.path)).not.toContain('CLAUDE.local.md');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
