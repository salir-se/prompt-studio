// @vitest-environment node
// @module-tag pure
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { MemoryRepository } from '../src/prompt-repo/memory-repository';
import { claudeStartup } from './claude-startup';
import { importStartup } from './import-startup';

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

it('imports only eligible documents into a separate project, preserving order, triggers and source paths', async () => {
  const paths = [
    'CLAUDE.md',
    'docs/build.md',
    'api/CLAUDE.md',
    '.claude/agents/editor.md',
    '.claude/skills/build/SKILL.md',
  ];
  const source = await project({
    'CLAUDE.md': 'Read @docs/build.md',
    'docs/build.md': 'Build first',
    'CLAUDE.local.md': 'Private',
    'api/CLAUDE.md': 'API',
    '.claude/agents/editor.md': 'Review',
    '.claude/skills/build/SKILL.md': '---\ncontext: fork\n---\nBuild',
    '.claude/settings.json': 'Settings',
    'unrelated.md': 'Other',
    'prompts/main.md': 'Original',
    '.prompt-studio/project.json': JSON.stringify({
      format: 'prompt-studio-project@1',
      name: 'Original',
      variables: [],
      tools: [],
      contextGraph: { entryPoints: ['main'], edges: [] },
    }),
  });
  const original = await source.describe();
  const copy = await importStartup(source, false, 'api/', paths);
  const { documentSources, documentGroups, contextGraph } = await copy.definitions();
  expect(copy.projectId).not.toBe(source.projectId);
  expect(await source.describe()).toEqual(original);
  expect(documentSources).toEqual({
    claude: [paths[0]],
    build: [paths[1]],
    'claude-2': [paths[2]],
    editor: [paths[3]],
    'build-2': [paths[4]],
  });
  expect(documentGroups?.map((group) => group.documentIds)).toEqual([
    ['claude', 'build', 'claude-2'],
    ['editor', 'build-2'],
  ]);
  expect(contextGraph?.entryPoints).toEqual(['claude']);
  expect(contextGraph?.edges).toMatchObject([
    { from: 'claude', to: 'build', kind: 'ordered' },
    { from: 'build', to: 'claude-2', kind: 'ordered' },
    { from: 'claude-2', to: 'editor', kind: 'delegated' },
    { from: 'claude-2', to: 'build-2', kind: 'conditional', session: 'fresh' },
  ]);
  expect(await copy.read('skills/build-2/SKILL.md')).toBe('---\ncontext: fork\n---\nBuild');
  const files = (await copy.archive()).files.map((file) => file.path);
  expect(files).toHaveLength(11);
  expect(files).not.toContain('CLAUDE.local.md');
  expect(files).not.toContain('.claude/settings.json');
  expect(files).not.toContain('unrelated.md');
  expect(files).not.toContain('prompts/main.md');
});

it('discovers agents along the launch path and imports their full source paths as delegated branches', async () => {
  const root = '.claude/agents/reviewer.md';
  const nested = 'service/' + root;
  const other = 'service-next/' + root;
  const text = '---\nname: reviewer\ndescription: Check work\n---\nReview on delegation';
  const source = await project({
    'CLAUDE.md': 'Root instructions',
    'service/CLAUDE.md': 'Service instructions',
    'service/api/CLAUDE.md': 'API instructions',
    [root]: text,
    [nested]: text,
    [other]: text,
  });
  const fromRoot = await claudeStartup(source, false, '', nested);
  expect(fromRoot.later.filter((row) => row.metadata).map((row) => row.path)).toEqual([root]);
  expect(fromRoot.preview).toBeUndefined();

  for (const folder of ['service/', 'service/api/']) {
    const plan = await claudeStartup(source, false, folder, nested);
    expect(plan.startup.every((row) => !row.path.includes('/agents/'))).toBe(true);
    expect(plan.later.filter((row) => row.metadata).map((row) => row.path)).toEqual([root, nested]);
    expect(plan.preview).toEqual({ path: nested, text });
    const paths = [...plan.startup, ...plan.later].map((row) => row.path);
    expect(paths).not.toContain(other);
    const copy = await importStartup(source, false, folder, paths);
    const { documentSources, contextGraph } = await copy.definitions();
    const delegated = contextGraph?.edges.filter((edge) => edge.kind === 'delegated') ?? [];
    expect(delegated.map((edge) => documentSources?.[edge.to])).toEqual([[root], [nested]]);
    expect(await copy.read('prompts/reviewer-2.md')).toBe(text);
  }
});

it('rejects stale or forged previews and keeps a skills-only import out of startup', async () => {
  const skill = '.claude/skills/demo/SKILL.md';
  const source = await project({ [skill]: 'Demo', 'other.md': 'Unrelated' });
  await expect(importStartup(source, false, 'gone/', [skill])).rejects.toThrow('changed');
  await expect(importStartup(source, false, '', [skill, 'other.md'])).rejects.toThrow('changed');
  const copy = await importStartup(source, false, '', [skill]);
  expect((await copy.definitions()).contextGraph).toBeUndefined();
  expect(await copy.read('skills/demo/SKILL.md')).toBe('Demo');
});

it('includes explicit Markdown destinations in startup order and leaves ordinary links on demand', async () => {
  const repo = await project({
    'CLAUDE.md':
      '[PS vocabulary, feature names](@docs/ps-vocabulary.md#names) [Other](docs/other.md)\n\n`[example](@docs/other.md)` <!-- @docs/other.md -->\n@package.json',
    'docs/ps-vocabulary.md': '@glossary.md',
    'docs/glossary.md': '@../CLAUDE.md',
    'docs/other.md': 'Only a link',
    'package.json': '{}',
  });
  const result = await claudeStartup(repo, false, '', null);
  const paths = ['CLAUDE.md', 'docs/ps-vocabulary.md', 'docs/glossary.md'];
  expect(result.startup.map((row) => row.path)).toEqual(paths);
  expect(result.warnings).toEqual([]);
  const imported = await importStartup(repo, false, '', paths);
  expect((await imported.definitions()).documentSources?.['ps-vocabulary']).toEqual(['docs/ps-vocabulary.md']);
  expect(await imported.read('package.json')).toBe('{}');
  expect(await imported.allFiles()).not.toContain('docs/other.md');
  expect(await imported.allFiles()).not.toContain('docs/ps-vocabulary.md');
});

it('skips unreadable @ targets without blocking eligible imports or copying code examples', async () => {
  const repo = await project({
    'CLAUDE.md':
      'Read @bad.md and @Design\\ Docs/guide.md\n\n`@example.md`\n\n<!-- @other.md -->\n\n@docs/credentials.md',
    'bad.md': 'Binary\0',
    'Design Docs/guide.md': 'Guide',
    'example.md': 'Example',
    'other.md': 'Comment',
    'docs/credentials.md': 'Private',
  });
  const result = await claudeStartup(repo, false, '', null);
  const paths = ['CLAUDE.md', 'Design Docs/guide.md'];
  expect(result.startup.map((row) => row.path)).toEqual(paths);
  expect(result.warnings.join(' ')).toContain('bad.md');
  const imported = await importStartup(repo, false, '', paths);
  expect(await imported.read('prompts/guide.md')).toBe('Guide');
  expect(await imported.allFiles()).not.toContain('bad.md');
});
