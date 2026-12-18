// @vitest-environment node
// @module-tag pure
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { MemoryRepository } from '../src/prompt-repo/memory-project';
import {
  createWorkspacePrompt,
  workspaceFileForDesign,
  readWorkspacePrompt,
} from '../src/prompt-repo/workspace-document';
import { blockCoverage } from '../src/verification/block-coverage';
import { createEvalStore } from './run/eval-store';
import { refreshProject } from './project-refresh';
import { importStartup } from './import-startup';

let dir: string;
let repo: MemoryRepository;
const source = 'prompts/policy.md';
const original = '# Access\n\nAllow public reading.\n\nLog requests.\n\n## Output\n\nReply with JSON.';
const incoming = '# Access\n\nLog requests.\n\nAllow public reading only after review.\n\n## Reply\n\nReply with JSON.';
async function save(file: string, text: string) {
  await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
  await writeFile(path.join(dir, file), text);
}
function git(...args: string[]) {
  return execFileSync('git', ['-c', 'user.name=Tester', '-c', 'user.email=test@example.com', ...args], { cwd: dir })
    .toString()
    .trim();
}
function commit() {
  git('add', '.');
  git('commit', '-qm', 'Source');
  return git('rev-parse', 'HEAD');
}
const preview = () => ({ projectId: repo.projectId, revision: repo.revision, action: 'preview' as const });
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'source-review-'));
  git('init', '-q');
  const { design } = createWorkspacePrompt({
    id: 'policy',
    title: 'Access',
    configuration: '',
    variable: '',
    tool: 'search',
  });
  const profile = design.verificationProfiles.find((p) => p.scope === 'consolidated')!;
  const profileId = profile.id;
  const file = workspaceFileForDesign(
    {
      ...design,
      annotations: ['Allow public', 'Log requests'].map((quote, i) => ({
        id: 'note' + i,
        start: original.indexOf(quote),
        quote,
        color: 'mint',
        reasoning: 'Review access.',
      })),
      verificationProfiles: design.verificationProfiles.map((p) =>
        p.id !== profileId
          ? p
          : {
              ...p,
              principles: [
                {
                  id: 'review',
                  statement: 'Review access.',
                  version: 1,
                  owner: 'configuration',
                  severity: 'warning',
                  allowedCustomization: 'Editable',
                  sectionIds: [],
                },
              ],
              deterministicRules: [
                {
                  id: 'literal',
                  kind: 'required-output-literal',
                  literal: 'public',
                  severity: 'error',
                  enforcement: 'edit',
                },
              ],
            },
      ),
      blockLinks: [
        {
          annotationId: 'note0',
          baseline: 'Allow public reading.',
          criterion: { profileId, id: 'review' },
          checks: [{ profileId, id: 'literal' }],
        },
      ],
    },
    original,
    'Default',
  );
  await save(source, original);
  await save('prompts/policy.design.json', file.designText!);
  await save('prompts/old.md', 'Old');
  await save(
    '.prompt-studio/project.json',
    JSON.stringify({
      name: 'Review',
      format: 'prompt-studio-project@1',
      variables: [],
      tools: [],
      documentSources: { policy: ['external/policy.md'] },
      contextGraph: {
        entryPoints: ['policy'],
        edges: [{ from: 'policy', to: 'old', kind: 'ordered', trigger: 'Startup' }],
      },
    }),
  );
  commit();
  repo = await MemoryRepository.local(dir);
  await repo.checkpoint();
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

it('previews the entire change, preserves checks and rolls back additions, deletions and metadata after recovery', async () => {
  const draft = original + '\n\nLocal instructions.';
  await repo.patch([{ path: source, text: draft }]);
  const metadata = await repo.read('prompts/policy.design.json');
  await save(source, incoming);
  await save('prompts/added.md', 'New');
  await save('other/old.md', 'Unrelated');
  await rm(path.join(dir, 'prompts/old.md'));
  const head = commit();
  const store = createEvalStore(path.join(dir, 'run-data'));
  const suite = { id: 'review', promptPath: source, cases: [], name: 'Example' };
  await store.write(repo.projectId, 'suites', 'review', { suite, versions: [suite] });
  await store.write(repo.projectId, 'evaluations', 'run', { evaluation: { id: 'run', suite } });
  const report = await refreshProject(repo, preview(), dir);
  expect(report).toMatchObject({
    previous: repo.baseCommit,
    incoming: head,
    unmatched: [{ path: 'other/old.md', previous: null }],
  });
  expect(report!.documents.find((d) => d.path === source)).toMatchObject({
    previous: original,
    draft,
    incoming,
    conflict: true,
    hashes: { draft: expect.stringMatching(/^[a-f0-9]{64}$/) },
    review: {
      detached: ['note0'],
      tools: ['search'],
      graph: ['policy', 'policy → old'],
      suites: ['review'],
      evaluations: ['run'],
      checks: expect.arrayContaining([expect.stringContaining('/literal')]),
    },
  });
  expect(await repo.read(source)).toBe(draft);
  const token = report!.token;
  const apply = {
    ...preview(),
    action: 'apply' as const,
    token,
    decisions: [
      { source, choice: 'manual' as const, text: incoming + '\n\nLocal instructions.' },
      { source: 'prompts/old.md', choice: 'remove' as const },
      { source: 'prompts/added.md', choice: 'source' as const },
    ],
  };
  await refreshProject(repo, apply, dir);
  expect(await repo.read('prompts/added.md')).toBe('New');
  expect(await repo.allFiles()).not.toContain('prompts/old.md');
  const saved = readWorkspacePrompt(await repo.read(source), await repo.read('prompts/policy.design.json'))!;
  expect(saved.text).toContain('Local instructions.');
  expect(saved.design.annotations).toMatchObject([{ start: null }, { start: incoming.indexOf('Log requests') }]);
  expect(saved.design.blockLinks).toHaveLength(1);
  expect(blockCoverage(saved.design, saved.text).detached).toMatchObject([{ annotationId: 'note0' }]);
  expect(await readFile(path.join(dir, source), 'utf8')).toBe(incoming);
  await repo.checkpoint();
  repo = MemoryRepository.fromSnapshot(repo.snapshot());
  await refreshProject(repo, { ...preview(), action: 'rollback', token }, dir);
  expect(await repo.read(source)).toBe(draft);
  expect(await repo.read('prompts/policy.design.json')).toBe(metadata);
  expect(await repo.read('prompts/old.md')).toBe('Old');
  expect(await repo.allFiles()).not.toContain('prompts/added.md');
  expect(repo.refreshHistory[0].rolledBack).toBe(true);
});

it('rejects stale reviews, incomplete decisions, and rollback over later work', async () => {
  await save(source, incoming);
  commit();
  const apply = async () => {
    const report = await refreshProject(repo, preview(), dir);
    return {
      ...preview(),
      action: 'apply' as const,
      token: report!.token,
      decisions: [{ source, choice: 'source' as const }],
    };
  };
  const first = await apply();
  await expect(refreshProject(repo, { ...first, decisions: [] }, dir)).rejects.toThrow(/every document/);
  await save(source, incoming + '!');
  commit();
  await expect(refreshProject(repo, first, dir)).rejects.toThrow(/changed/);
  const second = await apply();
  await repo.patch([{ path: source, text: original + 'Local' }]);
  await expect(refreshProject(repo, second, dir)).rejects.toThrow(/changed/);
  const third = await apply();
  const store = createEvalStore(path.join(dir, 'run-data'));
  await store.write(repo.projectId, 'suites', 'review', { suite: { id: 'review', promptPath: source } });
  await expect(refreshProject(repo, third, dir)).rejects.toThrow(/changed/);
  const fresh = await apply();
  await refreshProject(repo, fresh, dir);
  await repo.patch([{ path: source, text: 'Later draft' }]);
  await expect(refreshProject(repo, { ...preview(), action: 'rollback', token: fresh.token }, dir)).rejects.toThrow(
    /changed/,
  );
  expect(await repo.read(source)).toBe('Later draft');
});

it('reads only the mapped Markdown and requires the first external baseline', async () => {
  await save('policy.md', original);
  const previous = commit();
  await save('policy.md', incoming);
  await save('private.txt', 'Do not import');
  commit();
  repo.localSourceRoots.external = dir;
  const request = { ...preview(), prefix: 'external' };
  await expect(refreshProject(repo, request, dir)).rejects.toThrow(/previous/);
  const report = await refreshProject(repo, { ...request, previous }, dir);
  expect(report?.documents).toMatchObject([{ source: 'policy.md', path: source, previous: original, incoming }]);
  expect(JSON.stringify(report)).not.toContain('Do not import');
  await refreshProject(
    repo,
    {
      ...request,
      previous,
      action: 'apply',
      token: report!.token,
      decisions: [{ source: 'policy.md', choice: 'source' }],
    },
    dir,
  );
  expect(await repo.read(source)).toBe(incoming);
  expect((await refreshProject(repo, request, dir))?.documents).toEqual([]);
});

it('reviews committed, dirty and newly discovered instructions across restarts without changing the saved plan', async () => {
  const skill = '.claude/skills/demo/SKILL.md';
  const extra = '.claude/skills/review/SKILL.md';
  await save('CLAUDE.md', 'From Git');
  await save(skill, 'Demo');
  commit();
  await save('CLAUDE.md', 'At import');
  const copy = await importStartup(await MemoryRepository.local(dir), true, '', ['CLAUDE.md', skill]);
  const { contextGraph } = await copy.definitions();
  await copy.patch([
    { path: 'prompts/claude.md', text: 'Studio change' },
    { path: 'prompts/review.md', text: 'Standalone' },
  ]);
  repo = copy.copy();
  expect((await refreshProject(repo, preview(), dir))?.documents).toEqual([]);
  await save('CLAUDE.md', 'Committed');
  await save(extra, 'New skill');
  commit();
  await save('CLAUDE.md', 'Working copy');
  await save(skill, 'Edited on disk');
  await save('CLAUDE.local.md', 'Local only');
  const report = (await refreshProject(repo, preview(), dir))!;
  expect(report.documents).toHaveLength(3);
  expect(report.documents).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        source: 'CLAUDE.md',
        previous: 'At import',
        draft: 'Studio change',
        committed: 'Committed',
        incoming: 'Working copy',
        gitChanged: true,
        conflict: true,
      }),
      expect.objectContaining({ source: skill, committed: 'Demo', incoming: 'Edited on disk', gitChanged: false }),
      expect.objectContaining({ source: extra, path: 'skills/review-2/SKILL.md', addition: true }),
    ]),
  );
  expect(JSON.stringify(report)).not.toContain('Local only');
  const decisions = report.documents.map((item) => ({
    source: item.source,
    choice: item.source === 'CLAUDE.md' ? ('git' as const) : ('source' as const),
  }));
  const apply = { ...preview(), action: 'apply' as const, token: report.token, decisions };
  await save(skill, 'Changed again');
  await expect(refreshProject(repo, apply, dir)).rejects.toThrow('Preview again');
  await save(skill, 'Edited on disk');
  await refreshProject(repo, apply, dir);
  repo = repo.copy();
  expect((await repo.definitions()).contextGraph).toEqual(contextGraph);
  expect(await repo.read('prompts/claude.md')).toBe('Committed');
  expect(await repo.read('skills/demo/SKILL.md')).toBe('Edited on disk');
  expect(await repo.read('prompts/review.md')).toBe('Standalone');
  expect(await repo.read('skills/review-2/SKILL.md')).toBe('New skill');
  expect(await readFile(path.join(dir, 'CLAUDE.md'), 'utf8')).toBe('Working copy');
  expect((await refreshProject(repo, preview(), dir))?.documents).toEqual([]);
  expect(JSON.stringify(await repo.describe())).not.toContain(dir);
  const archive = await repo.archive();
  const exported = archive.files.map((file) => Buffer.from(file.base64, 'base64').toString('utf8')).join('\n');
  expect(exported).not.toContain('At import');
  expect(exported).not.toContain(dir);
  await refreshProject(repo, { ...preview(), action: 'rollback', token: report.token }, dir);
  expect(await repo.read('prompts/claude.md')).toBe('Studio change');
  expect((await repo.definitions()).documentSources).not.toHaveProperty('review-2');
  expect((await refreshProject(repo, preview(), dir))?.documents).toEqual(report.documents);
});

it('protects linked steps from deletion and stops tracking a removed document after unlinking it', async () => {
  await save('CLAUDE.md', 'From Git');
  commit();
  repo = await importStartup(await MemoryRepository.local(dir), true, '', ['CLAUDE.md']);
  await rm(path.join(dir, 'CLAUDE.md'));
  const remove = async () => {
    const report = (await refreshProject(repo, preview(), dir))!;
    return refreshProject(
      repo,
      { ...preview(), action: 'apply', token: report.token, decisions: [{ source: 'CLAUDE.md', choice: 'remove' }] },
      dir,
    );
  };
  await expect(remove()).rejects.toThrow('graph links');
  const { contextGraph, ...definitions } = await repo.definitions();
  expect(contextGraph).toBeDefined();
  await repo.patch([], definitions);
  await remove();
  expect((await repo.definitions()).documentSources).toEqual({});
  expect((await repo.definitions()).documentGroups).toEqual([]);
  await repo.patch([{ path: 'prompts/claude.md', text: 'Standalone' }]);
  await save('CLAUDE.md', 'Returned');
  const report = await refreshProject(repo, preview(), dir);
  expect(report?.documents).toMatchObject([{ addition: true, path: 'prompts/claude-2.md' }]);
});

it('refuses symlinks substituted for an imported instruction', async () => {
  await save('CLAUDE.md', 'Original');
  commit();
  repo = await importStartup(await MemoryRepository.local(dir), true, '', ['CLAUDE.md']);
  await rm(path.join(dir, 'CLAUDE.md'));
  await symlink(source, path.join(dir, 'CLAUDE.md'));
  await expect(refreshProject(repo, preview(), dir)).rejects.toThrow('Cannot read CLAUDE.md');
});
