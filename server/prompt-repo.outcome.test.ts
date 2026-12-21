// @vitest-environment node
// @module-tag pure
/**
 * Outcome test (testing-strategy.md "Outcome tests"): a person opens their own prompt
 * repository, edits more than one prompt, restores an earlier version of one of them,
 * and sends the result to a branch.
 *
 * Real entrypoint: the studio HTTP server (`createHttpServer`) and git on a local
 * checkout. The file URL stands in for GitHub. Nothing here asserts a skip or a no-op.
 */
import { createWorkspacePrompt, workspaceFileForDesign } from '../src/prompt-repo/workspace-document';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STUDIO_TOKEN_HEADER } from '../src/bridge/fs-bridge';
import { DEFAULT_MANIFEST } from '../src/manifest/default-manifest';
import type { ResolvedManifest } from '../src/manifest/resolve-manifest';
import { createHttpServer } from './app';
import type { StudioServerConfig } from './config';
import { loopbackFetch as fetch } from './loopback-fetch';

const execFileAsync = promisify(execFile);
const TOKEN = 'test-boot-token';
const GITHUB_TOKEN = 'ghp-should-never-appear-in-a-response';
const GIT = ['-c', 'user.name=Prompt Studio', '-c', 'user.email=studio@salir.local', '--no-pager'] as const;

let root: string;
let server: Server;
let baseUrl: string;

async function git(args: string[], cwd?: string): Promise<string> {
  const { stdout } = await execFileAsync('git', [...GIT, ...args], { cwd });
  return String(stdout);
}

async function startServer(): Promise<void> {
  const config: StudioServerConfig = {
    repoRoot: root,
    staticDir: root,
    host: '127.0.0.1',
    port: 0,
    allowedOrigins: ['http://127.0.0.1:5273'],
    verifyBudget: 20,
    promptRepoDir: path.join(root, 'workspace'),
  };
  const resolved: ResolvedManifest = { status: 'ok', manifest: DEFAULT_MANIFEST, source: 'app' };
  server = createHttpServer(config, TOKEN, resolved);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

async function studio(pathname: string, init: { method?: string; body?: string } = {}) {
  return fetch(`${baseUrl}${pathname}`, {
    method: init.method,
    body: init.body,
    headers: { [STUDIO_TOKEN_HEADER]: TOKEN },
  });
}

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'prompt-studio-outcome-'));
  await mkdir(path.join(root, 'static'), { recursive: true });
  await writeFile(path.join(root, 'static', 'index.html'), '<!doctype html><title>Studio</title>');
  await startServer();
});

afterEach(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await rm(root, { recursive: true, force: true });
});

describe('prompt repository outcome', () => {
  it('previews referenced checkout text and imports a separate project file without saving other drafts', async () => {
    // Given a startup import with a skill moved from its original directory
    const checkout = path.join(root, 'app');
    const skill = '.claude/skills/check/SKILL.md';
    const shared = '.agents/skills/check/SKILL.md';
    const doc = 'docs/guide.mdx';
    const blocked = [
      'untracked.md',
      'other.md',
      'docs/secrets.json',
      '.env',
      'CLAUDE.local.md',
      '.github/workflows/build.yml',
      '.claude/settings.json',
      'docs/link.md',
      'docs/binary.md',
      'docs/big.txt',
      '../outside.md',
      '.git/config',
    ];
    const files = {
      'CLAUDE.md': `[skill](@${skill})`,
      [skill]:
        `[Guide](../../../${doc}#intro) [Shared](../../../${shared}) ` +
        blocked
          .filter((file) => file !== 'other.md')
          .map((file) => '[Link](../../../' + file + ')')
          .join(' '),
      [shared]: 'Shared instructions',
      [doc]: 'Original',
      'other.md': 'Not referenced',
      'docs/link.md': 'Changed later',
      'docs/secrets.json': '{}',
      '.env': 'Private',
      'CLAUDE.local.md': 'Private',
      '.github/workflows/build.yml': 'Workflow',
      '.claude/settings.json': '{}',
      'docs/binary.md': 'binary\0file',
      'docs/big.txt': 'x'.repeat(1024 * 1024 + 1),
    };
    for (const [file, text] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(checkout, file)), { recursive: true });
      await writeFile(path.join(checkout, file), text);
    }
    await git(['init', '-q'], checkout);
    await git(['add', '.'], checkout);
    await git(['commit', '-qm', 'Initial'], checkout);
    const request = (op: string, body?: unknown, extra = {}) =>
      fetch(baseUrl + '/__studio/prompt-repo/' + op, {
        headers: { [STUDIO_TOKEN_HEADER]: TOKEN, 'sec-fetch-site': 'same-origin', ...extra },
        ...(body !== undefined && { method: 'POST', body: JSON.stringify(body) }),
      });
    const opened = await (await request('open', { path: checkout })).json();
    const imported = await (
      await request('import-startup', {
        projectId: opened.projectId,
        revision: opened.revision,
        folder: '',
        paths: ['CLAUDE.md', skill],
      })
    ).json();
    expect(imported.refresh).toMatchObject({ startup: true });
    const { projectId } = imported;
    await writeFile(path.join(checkout, 'untracked.md'), 'Local only');
    await rm(path.join(checkout, 'docs/link.md'));
    await symlink(path.join(checkout, 'other.md'), path.join(checkout, 'docs/link.md'));
    const guides = [
      '.claude/agents/check.md',
      '.claude/rules/team.md',
      '.github/ISSUE_TEMPLATE/bug.yaml',
      '.github/PULL_REQUEST_TEMPLATE.md',
      'docs/local-development.md',
    ];
    for (const guide of guides) {
      await mkdir(path.dirname(path.join(checkout, guide)), { recursive: true });
      await writeFile(path.join(checkout, guide), 'Guide');
    }
    await git(['add', ...guides], checkout);
    await git(['commit', '-qm', 'Guides'], checkout);
    const draft = await (
      await request('draft', {
        projectId,
        revision: imported.revision,
        documents: [
          {
            path: 'prompts/claude.md',
            text: files['CLAUDE.md'] + '\nDraft ' + guides.map((guide) => `[Guide](${guide})`).join(' '),
          },
          { path: 'prompts/later.md', text: 'Added in Studio' },
        ],
      })
    ).json();
    const identity = { projectId, revision: draft.revision, id: 'check' };
    const query = new URLSearchParams({ ...identity, revision: String(identity.revision) });
    const preview = (file: string) => request('source-file?' + query + '&path=' + encodeURIComponent(file));
    // When the graph looks up the saved skill's links, only safe, tracked and referenced files are available.
    expect((await request('source-references?' + query, undefined, { forwarded: 'for=localhost' })).status).toBe(403);
    expect(await (await request('source-references?' + query)).json()).toEqual({
      ok: true,
      source: skill,
      files: [shared, doc],
    });
    const forDocument = async (id: string) => {
      const params = new URLSearchParams(query);
      params.set('id', id);
      return (await request('source-references?' + params)).json();
    };
    expect(await forDocument('claude')).toEqual({ ok: true, source: 'CLAUDE.md', files: [skill, ...guides].sort() });
    expect(await forDocument('later')).toEqual({ ok: true, source: 'prompts/later.md', files: [] });
    for (const file of blocked) expect((await preview(file)).status, file).toBe(400);
    await writeFile(path.join(checkout, doc), 'Updated');
    const file = await (await preview(doc)).json();
    expect(file).toMatchObject({ path: doc, text: 'Updated', hash: expect.any(String) });
    const copy = { ...identity, path: doc, expectedHash: file.hash };
    await writeFile(path.join(checkout, doc), 'Changed after preview');
    expect((await request('import-reference', copy)).status).toBe(409);
    await writeFile(path.join(checkout, doc), 'Updated');
    expect((await request('import-reference', copy, { 'x-forwarded-host': 'localhost' })).status).toBe(403);
    // Then the copy survives source removal, revision conflicts and export, without an implicit Git commit.
    const result = await (await request('import-reference', copy)).json();
    expect(result.revision).toBe(identity.revision + 1);
    expect(result.files).toContain(doc);
    expect((await request('import-reference', copy)).status).toBe(409);
    expect((await request('import-reference', { ...copy, revision: result.revision })).status).toBe(409);
    await rm(path.join(checkout, doc));
    query.set('revision', String(result.revision));
    const history = await (await request('history?' + query)).json();
    expect(history.versions[0].message).toBe('Import Claude Code startup');
    const sharedPreview = await (await preview(shared)).json();
    const second = await (
      await request('import-reference', {
        ...identity,
        revision: result.revision,
        path: shared,
        expectedHash: sharedPreview.hash,
      })
    ).json();
    query.set('revision', String(second.revision));
    const exported = await (await request('export?' + query)).json();
    for (const [file, text] of [
      [doc, 'Updated'],
      [shared, files[shared]],
    ]) {
      expect(exported.files).toContainEqual(
        expect.objectContaining({ path: file, base64: Buffer.from(text).toString('base64') }),
      );
    }
    expect((await git(['log', '-1', '--format=%s'], checkout)).trim()).toBe('Guides');
    await rm(path.join(checkout, '.git'), { recursive: true });
    expect((await request('source-references?' + query)).status).toBe(400);
    expect(await forDocument('later')).toEqual({ ok: true, source: 'prompts/later.md', files: [] });
  });

  it('explains why a preview can load but import from an unlisted origin fails', async () => {
    // Given a browser on a different local port
    const response = await fetch(baseUrl + '/__studio/prompt-repo/import-startup', {
      method: 'POST',
      headers: { origin: 'http://localhost:62001', [STUDIO_TOKEN_HEADER]: TOKEN },
      body: '{}',
    });
    // When the server checks the browser address before processing the request
    expect(response.status).toBe(403);
    // Then clients can distinguish this rejection from an expired session
    expect(await response.json()).toMatchObject({ ok: false, code: 'origin_denied' });
  });

  it('keeps source mappings in local project recovery only and never follows an escaped or missing target', async () => {
    const review = path.join(root, 'review');
    const runtime = path.join(await realpath(root), 'runtime');
    const source = 'runtime/shared.md';
    await mkdir(path.join(review, 'prompts'), { recursive: true });
    await mkdir(path.join(review, '.prompt-studio'));
    await mkdir(path.join(review, 'runtime'));
    await writeFile(path.join(review, 'prompts/task.md'), 'Review');
    await writeFile(path.join(review, source), 'Local control');
    await writeFile(
      path.join(review, '.prompt-studio/project.json'),
      JSON.stringify({
        format: 'prompt-studio-project@1',
        name: 'Review',
        variables: [],
        tools: [],
        documentSources: { task: [source, 'runtime/missing.md', 'runtime/link.md', 'runtime/folder/task.md'] },
      }),
    );
    await git(['init', '-q'], review);
    await git(['add', '.'], review);
    await git(['commit', '-qm', 'Initial'], review);
    await mkdir(runtime);
    await git(['init', '-q'], runtime);
    const target = path.join(runtime, 'shared.md');
    await writeFile(target, 'Sibling');
    await symlink(path.join(review, source), path.join(runtime, 'link.md'));
    await symlink(path.join(review, 'prompts'), path.join(runtime, 'folder'), 'junction');
    const post = (operation: string, body: unknown) =>
      studio('/__studio/prompt-repo/' + operation, { method: 'POST', body: JSON.stringify(body) });
    const project = await (await post('open', { path: review })).json();
    const identity = { projectId: project.projectId, revision: project.revision, id: 'task' };
    const query = new URLSearchParams({ ...identity, revision: String(identity.revision) });
    const headers = { [STUDIO_TOKEN_HEADER]: TOKEN, 'sec-fetch-site': 'same-origin' };
    // Given an open checkout, only a direct local browser can see its absolute root.
    const current = async (extra = {}) =>
      (await fetch(baseUrl + '/__studio/prompt-repo', { headers: { ...headers, ...extra } })).json();
    expect((await current()).projectRoot).toBe(review);
    expect(await current({ forwarded: 'for=localhost' })).not.toHaveProperty('projectRoot');
    expect(project).not.toHaveProperty('projectRoot');
    const read = async (extra = {}) =>
      (
        await fetch(baseUrl + '/__studio/prompt-repo/source-paths?' + query, { headers: { ...headers, ...extra } })
      ).json();
    const map = (override = {}, extra = {}) =>
      fetch(baseUrl + '/__studio/prompt-repo/source-root', {
        method: 'POST',
        headers: { ...headers, ...extra },
        body: JSON.stringify({ ...identity, prefix: 'runtime', root: runtime, ...override }),
      });

    expect((await read()).paths[source]).toBe(await realpath(path.join(review, source)));
    expect((await map({}, { 'x-forwarded-host': 'localhost' })).status).toBe(403);
    expect((await map({}, { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    expect((await map({ revision: identity.revision + 1 })).status).toBe(409);
    expect((await map({ prefix: 'other' })).status).toBe(400);
    expect((await map({ root: '../runtime' })).status).toBe(400);
    expect((await map({ root })).status).toBe(400);
    expect((await map()).status).toBe(200);
    expect(await read({ forwarded: 'for=localhost' })).toEqual({ ok: true, paths: {} });

    await new Promise<void>((resolve) => server.close(() => resolve()));
    await startServer();
    const result = await read();
    expect(result.roots).toEqual({ runtime });
    expect(result.paths).toEqual({
      'prompts/task.md': await realpath(path.join(review, 'prompts/task.md')),
      [source]: target,
    });
    expect(await (await studio('/__studio/prompt-repo')).json()).toEqual(project);

    await rm(runtime, { recursive: true });
    expect((await read()).paths[source]).toBeUndefined();
    await symlink(review, runtime, 'junction');
    expect((await read()).paths[source]).toBeUndefined();
    expect((await map()).status).toBe(400);
    expect((await map({ root: null })).status).toBe(200);
    expect((await read()).paths[source]).toBe(await realpath(path.join(review, source)));
    await post('new', { name: 'Another' });
    expect((await map()).status).toBe(409);
  });

  it('recovers local checkpoints after restart and restores only the chosen prompt at the current revision', async () => {
    const post = (operation: string, body: unknown) =>
      studio(`/__studio/prompt-repo/${operation}`, { method: 'POST', body: JSON.stringify(body) });
    const { document, design } = createWorkspacePrompt({
      id: 'summary',
      title: 'Summary',
      configuration: 'Team',
      tool: '',
      variable: '',
    });
    const { projectId, revision } = await (await post('new', { name: 'Local history' })).json();
    const history = async (revision: number, checkpoints = true) => {
      const query = new URLSearchParams({
        projectId,
        revision: String(revision),
        path: document.path,
        checkpoints: checkpoints ? '1' : '0',
      });
      const response = await studio(`/__studio/prompt-repo/history?${query}`);
      expect(response.status).toBe(200);
      return (await response.json()).versions as { commit: string; message: string }[];
    };
    const first = await (await post('draft', { projectId, revision, documents: [document] })).json();
    const [checkpoint] = await history(first.revision);
    expect(await history(first.revision, false)).toEqual([]);
    const second = await (
      await post('draft', {
        projectId,
        revision: first.revision,
        documents: [workspaceFileForDesign(design, document.text, 'Team B')],
      })
    ).json();
    const saved = await (await post('save', { projectId, revision: second.revision, message: 'Reviewed' })).json();
    const sibling = { path: 'prompts/other.md', text: 'Keep this change' };
    const latest = await (
      await post('draft', {
        projectId,
        revision: saved.revision,
        documents: [sibling, { path: document.path, text: 'Latest draft' }],
      })
    ).json();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await startServer();
    const versions = await history(latest.revision);
    expect(versions).toHaveLength(3);
    expect(versions[2]).toEqual(checkpoint);
    const restore = { path: document.path, commit: checkpoint.commit };
    expect((await post('restore', restore)).status).toBe(400);
    expect((await post('restore', { ...restore, projectId, revision: saved.revision })).status).toBe(409);
    const response = await post('restore', { ...restore, projectId, revision: latest.revision });
    expect(response.status).toBe(200);
    const restored = await response.json();
    expect(restored.documents).toEqual(
      expect.arrayContaining([expect.objectContaining(document), expect.objectContaining(sibling)]),
    );
    expect(await history(restored.revision)).toEqual([
      expect.objectContaining({ commit: restored.commit }),
      ...versions,
    ]);
    expect(await history(restored.revision, false)).toEqual([{ commit: saved.commit, message: 'Reviewed' }]);
  });

  it('opens, edits and recovers a graph-referenced project asset through authenticated HTTP', async () => {
    const imported = await studio('/__studio/prompt-repo/import', {
      method: 'POST',
      body: JSON.stringify({
        format: 'prompt-studio-project-files@1',
        name: 'References',
        files: [
          { path: 'prompts/task.md', base64: Buffer.from('# Task\nRead @docs/rules.md').toString('base64') },
          { path: 'docs/rules.md', base64: Buffer.from('Original rules').toString('base64') },
          { path: 'image.bin', base64: Buffer.from([0, 255, 7]).toString('base64') },
        ],
      }),
    });
    expect(imported.status).toBe(200);
    const project = (await imported.json()) as { projectId: string; revision: number; files: string[] };
    expect(project.files).toContain('docs/rules.md');
    const query = new URLSearchParams({
      projectId: project.projectId,
      revision: String(project.revision),
      path: 'docs/rules.md',
    });
    const opened = await studio(`/__studio/prompt-repo/file?${query}`);
    expect(opened.status).toBe(200);
    const file = (await opened.json()) as { hash: string };
    const saved = await studio('/__studio/prompt-repo/draft', {
      method: 'POST',
      body: JSON.stringify({
        projectId: project.projectId,
        revision: project.revision,
        files: [{ path: 'docs/rules.md', text: 'Revised rules', expectedHash: file.hash }],
      }),
    });
    expect(saved.status).toBe(200);
    const latest = (await saved.json()) as { projectId: string; revision: number };
    const stale = await studio('/__studio/prompt-repo/draft', {
      method: 'POST',
      body: JSON.stringify({
        projectId: latest.projectId,
        revision: latest.revision,
        files: [{ path: 'docs/rules.md', text: 'Stale overwrite', expectedHash: file.hash }],
      }),
    });
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ error: expect.stringContaining('changed since') });
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await startServer();
    query.set('revision', String(latest.revision));
    expect(await (await studio(`/__studio/prompt-repo/file?${query}`)).json()).toMatchObject({ text: 'Revised rules' });
    query.set('path', '../outside');
    expect((await studio(`/__studio/prompt-repo/file?${query}`)).status).toBe(400);
    query.delete('path');
    const archive = (await (await studio(`/__studio/prompt-repo/export?${query}`)).json()) as {
      files: { path: string; base64: string }[];
    };
    expect(archive.files.find((entry) => entry.path === 'image.bin')?.base64).toBe(
      Buffer.from([0, 255, 7]).toString('base64'),
    );
  });
  it('rejects invalid or duplicate design-file writes without changing the saved project', async () => {
    const created = createWorkspacePrompt({
      id: 'clean',
      title: 'Clean',
      configuration: 'Default',
      tool: '',
      variable: '',
    });
    const initial = await studio('/__studio/prompt-repo/new', {
      method: 'POST',
      body: JSON.stringify({ name: 'Clean prompts' }),
    });
    const identity = await initial.json();
    const saved = await studio('/__studio/prompt-repo/draft', {
      method: 'POST',
      body: JSON.stringify({
        projectId: identity.projectId,
        revision: identity.revision,
        documents: [created.document],
      }),
    });
    expect(saved.status).toBe(200);
    const project = await saved.json();
    const query = new URLSearchParams({
      projectId: project.projectId,
      revision: String(project.revision),
      path: 'prompts/clean.design.json',
    });
    const metadata = await (await studio(`/__studio/prompt-repo/file?${query}`)).json();
    const file = { path: 'prompts/clean.design.json', text: '{}', expectedHash: metadata.hash };
    for (const documents of [undefined, [created.document]]) {
      const rejected = await studio('/__studio/prompt-repo/draft', {
        method: 'POST',
        body: JSON.stringify({ projectId: project.projectId, revision: project.revision, files: [file], documents }),
      });
      expect(rejected.status).toBe(400);
    }
    const unchanged = await (await studio('/__studio/prompt-repo')).json();
    expect(unchanged.revision).toBe(project.revision);
    expect(unchanged.documents[0]).toMatchObject(created.document);
    const archive = await (
      await studio(
        `/__studio/prompt-repo/export?${new URLSearchParams({ projectId: project.projectId, revision: String(project.revision) })}`,
      )
    ).json();
    expect(
      Buffer.from(
        archive.files.find((entry: { path: string }) => entry.path === created.document.path).base64,
        'base64',
      ).toString('utf8'),
    ).toBe(created.text);
  });

  it('recovers an accepted draft receipt and never acknowledges a rejected stale no-op draft', async () => {
    const created = await studio('/__studio/prompt-repo/new', {
      method: 'POST',
      body: JSON.stringify({ name: 'Receipts' }),
    });
    const initial = (await created.json()) as {
      projectId: string;
      revision: number;
      definitions: Record<string, unknown>;
    };
    const accepted = await studio('/__studio/prompt-repo/draft', {
      method: 'POST',
      body: JSON.stringify({
        projectId: initial.projectId,
        revision: initial.revision,
        mutationId: 'tab-b-definitions',
        definitions: {
          ...initial.definitions,
          tools: [{ name: 'search', description: 'Find facts', inputSchema: {} }],
        },
      }),
    });
    expect(accepted.status).toBe(200);
    const receipt = { mutationId: 'tab-b-definitions', revision: initial.revision + 1 };
    expect(await accepted.json()).toMatchObject({ lastDraft: receipt, revision: receipt.revision });
    const rejected = await studio('/__studio/prompt-repo/draft', {
      method: 'POST',
      body: JSON.stringify({
        projectId: initial.projectId,
        revision: initial.revision,
        mutationId: 'tab-a-no-op',
        documents: [],
      }),
    });
    expect(rejected.status).toBe(409);
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await startServer();
    expect(await (await studio('/__studio/prompt-repo')).json()).toMatchObject({
      lastDraft: receipt,
      revision: receipt.revision,
      definitions: { tools: [{ name: 'search' }] },
    });
  });
  it('creates and recovers durable drafts, rejects stale writes, and preserves binary project files', async () => {
    const created = await studio('/__studio/prompt-repo/new', {
      method: 'POST',
      body: JSON.stringify({ name: 'Fresh' }),
    });
    expect(created.status).toBe(200);
    const initial = (await created.json()) as { projectId: string; revision: number };
    const project = { projectId: initial.projectId, revision: initial.revision };
    const draft = await studio('/__studio/prompt-repo/draft', {
      method: 'POST',
      body: JSON.stringify({ ...project, documents: [{ path: 'prompts/hello.md', text: 'Hello' }] }),
    });
    expect(draft.status).toBe(200);
    const stale = await studio('/__studio/prompt-repo/draft', {
      method: 'POST',
      body: JSON.stringify({ ...project, documents: [{ path: 'prompts/hello.md', text: 'Lost update' }] }),
    });
    expect(stale.status).toBe(409);
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await startServer();
    const recovered = await studio('/__studio/prompt-repo');
    const state = (await recovered.json()) as { projectId: string; documents: { text: string }[] };
    expect(state.projectId).toBe(project.projectId);
    expect(state.documents[0]?.text).toBe('Hello');
  });
  it('edits and restores an isolated local copy without modifying the source repository', async () => {
    // Given: the person's repository already has two prompts on a local stand-in for GitHub
    const source = path.join(root, 'source');
    const bare = path.join(root, 'bare.git');
    await mkdir(path.join(source, 'prompts'), { recursive: true });
    await git(['init', '-b', 'main'], source);
    await writeFile(path.join(source, 'prompts', 'scout.md'), 'Hello from scout\n');
    await writeFile(path.join(source, 'prompts', 'closer.md'), 'Hello from closer\n');
    await git(['add', 'prompts'], source);
    await git(['commit', '-m', 'start'], source);
    await git(['clone', '--bare', source, bare]);

    // When: they open it, change both prompts, restore the earlier scout text, and send it
    const opened = await studio('/__studio/prompt-repo/open', {
      method: 'POST',
      body: JSON.stringify({ url: `file://${bare}`, token: GITHUB_TOKEN }),
    });
    const openedBody = (await opened.json()) as {
      ok: boolean;
      open: boolean;
      projectId: string;
      revision: number;
      error?: string;
      documents: { path: string; text: string }[];
    };
    const historyQuery = new URLSearchParams({
      projectId: openedBody.projectId,
      revision: String(openedBody.revision),
      path: 'prompts/scout.md',
    });
    const history = await studio(`/__studio/prompt-repo/history?${historyQuery}`);
    const versions = ((await history.json()) as { versions: { commit: string }[] }).versions;
    const earliest = versions[versions.length - 1]?.commit ?? '';
    const saved = await studio('/__studio/prompt-repo/save', {
      method: 'POST',
      body: JSON.stringify({
        message: 'Tighten both prompts',
        documents: [
          { path: 'prompts/scout.md', text: 'Scout, revised\n' },
          { path: 'prompts/closer.md', text: 'Closer, revised\n' },
        ],
      }),
    });
    const restored = await studio('/__studio/prompt-repo/restore', {
      method: 'POST',
      body: JSON.stringify({ path: 'prompts/scout.md', commit: earliest }),
    });
    const restoredBody = (await restored.json()) as { text: string };
    const pushed = await studio('/__studio/prompt-repo/push', { method: 'POST' });
    const pushedBody = await pushed.json();
    const served = await studio('/__studio/file?path=prompts/scout.md');
    const servedBody = (await served.json()) as { text: string };

    // Then: the branch has the restored scout prompt and the revised closer prompt
    expect(opened.status).toBe(200);
    expect(openedBody.open).toBe(true);
    expect(openedBody.documents.map((document) => document.text).sort()).toEqual([
      'Hello from closer\n',
      'Hello from scout\n',
    ]);
    expect(saved.status).toBe(200);
    expect(restored.status).toBe(200);
    expect(restoredBody.text).toBe('Hello from scout\n');
    expect(pushed.status).toBe(400);
    expect(pushedBody).toEqual({ ok: false, error: 'Use Publish to create a new branch and open a pull request.' });
    expect(await git(['--git-dir', bare, 'show', 'main:prompts/scout.md'])).toBe('Hello from scout\n');
    expect(await git(['--git-dir', bare, 'show', 'main:prompts/closer.md'])).toBe('Hello from closer\n');
    const latest = (await (await studio('/__studio/prompt-repo')).json()) as { projectId: string; revision: number };
    const identity = new URLSearchParams({ projectId: latest.projectId, revision: String(latest.revision) });
    const exported = (await (await studio(`/__studio/prompt-repo/export?${identity}`)).json()) as {
      files: { path: string; base64: string }[];
    };
    expect(
      Buffer.from(exported.files.find((file) => file.path === 'prompts/closer.md')?.base64 ?? '', 'base64').toString(),
    ).toBe('Closer, revised\n');
    expect(servedBody.text).toBe('Hello from scout\n');
    // And: the GitHub access code never comes back in a response
    expect(JSON.stringify({ openedBody, restoredBody, pushedBody, servedBody })).not.toContain(GITHUB_TOKEN);
  });
});

it('automatically imports eligible @ dependencies when applying edits and never overwrites a project copy', async () => {
  const dir = path.join(root, 'checkout');
  await mkdir(path.join(dir, 'docs'), { recursive: true });
  for (const [file, text] of Object.entries({
    'CLAUDE.md': '[Guide](docs/a.md)',
    'docs/a.md': '@b.md\n[Other](other.md)\n@../CLAUDE.md',
    'docs/b.md': '@a.md @c.md',
    'docs/c.md': '@d.md',
    'docs/d.md': '@e.md',
    'docs/e.md': 'Too deep',
    'docs/other.md': 'Only a link',
    'docs/secrets.json': 'Private',
    'b.md': 'Wrong file',
    'docs/new.md': 'Recovered dependency',
  }))
    await writeFile(path.join(dir, file), text);
  await git(['init', '-q'], dir);
  await git(['add', '.'], dir);
  await git(['commit', '-qm', 'Initial'], dir);
  await writeFile(path.join(dir, 'docs/untracked.md'), 'private');
  const post = async (op: string, body: unknown, extra = {}) => {
    const response = await fetch(baseUrl + '/__studio/prompt-repo/' + op, {
      method: 'POST',
      headers: { [STUDIO_TOKEN_HEADER]: TOKEN, 'sec-fetch-site': 'same-origin', ...extra },
      body: JSON.stringify(body),
    });
    expect(response.status, op).toBe(200);
    return response.json();
  };
  const opened = await post('open', { path: dir });
  const startup = await post('import-startup', {
    projectId: opened.projectId,
    revision: opened.revision,
    folder: '',
    paths: ['CLAUDE.md'],
  });
  const { projectId } = startup;
  expect(startup.files).not.toContain('docs/a.md');
  const draft = await post('draft', {
    projectId,
    revision: startup.revision,
    documents: [
      {
        path: 'prompts/claude.md',
        text: '[Guide](@docs/a.md#one) @docs/secrets.json @docs/untracked.md `@docs/other.md`',
      },
    ],
  });
  expect(draft.revision).toBe(startup.revision + 1);
  expect(draft.files.filter((p: string) => !p.startsWith('prompts/'))).toEqual([
    'docs/a.md',
    'docs/b.md',
    'docs/c.md',
    'docs/d.md',
  ]);
  await writeFile(path.join(dir, 'docs/a.md'), 'Changed source');
  const saved = await post('save', { projectId, revision: draft.revision });
  const exported = await (
    await studio('/__studio/prompt-repo/export?' + new URLSearchParams({ projectId, revision: String(saved.revision) }))
  ).json();
  expect(
    Buffer.from(exported.files.find((f: { path: string }) => f.path === 'docs/a.md').base64, 'base64').toString(),
  ).toContain('@b.md');
  const legacy = await post(
    'draft',
    { projectId, revision: saved.revision, documents: [{ path: 'prompts/claude.md', text: '@docs/new.md' }] },
    { forwarded: 'for=localhost' },
  );
  expect(legacy.files).not.toContain('docs/new.md');
  const reopened = await post('import-dependencies', { projectId, revision: legacy.revision });
  expect(reopened.files).toContain('docs/new.md');
  expect(reopened.revision).toBe(legacy.revision + 1);
  expect((await post('import-dependencies', { projectId, revision: reopened.revision })).revision).toBe(
    reopened.revision,
  );
});

it('follows only the validated Markdown links from an imported document, using saved copies along the way', async () => {
  // Given a document that only links to README through its development guide
  const dir = path.join(root, 'checkout');
  const guide = 'docs/development.md';
  const readme = 'README.md';
  const leaf = 'docs/details.md';
  const hidden = 'docs/secret.md';
  const blocked = [hidden, 'docs/other.md', 'docs/untracked.md', 'docs/link.md', 'docs/binary.md', 'docs/large.md'];
  await mkdir(path.join(dir, 'docs'), { recursive: true });
  for (const [file, text] of Object.entries({
    'CLAUDE.md': '[Guide](docs/development.md#setup)',
    [guide]:
      '[Readme](../README.md) ' +
      blocked
        .filter((p) => p !== 'docs/other.md')
        .map((p) => '[Link](../' + p + ')')
        .join(' '),
    [readme]: '[Details](docs/details.md)',
    [leaf]: 'Details',
    [hidden]: '[Details](details.md)',
    'docs/other.md': '[Details](details.md)',
    'docs/link.md': '[Details](details.md)',
    'docs/binary.md': '[Details](details.md)\0',
    'docs/large.md': '[Details](details.md)' + 'x'.repeat(1024 * 1024),
  }))
    await writeFile(path.join(dir, file), text);
  await git(['init', '-q'], dir);
  await git(['add', '.'], dir);
  await git(['commit', '-qm', 'Initial'], dir);
  const request = (op: string, body?: unknown) =>
    fetch(baseUrl + '/__studio/prompt-repo/' + op, {
      headers: { [STUDIO_TOKEN_HEADER]: TOKEN, 'sec-fetch-site': 'same-origin' },
      ...(body !== undefined && { method: 'POST', body: JSON.stringify(body) }),
    });
  const opened = await (await request('open', { path: dir })).json();
  const startup = await (
    await request('import-startup', {
      projectId: opened.projectId,
      revision: opened.revision,
      folder: '',
      paths: ['CLAUDE.md'],
    })
  ).json();
  await writeFile(path.join(dir, 'docs/untracked.md'), '[Details](details.md)');
  await rm(path.join(dir, 'docs/link.md'));
  await symlink(path.join(dir, 'docs/other.md'), path.join(dir, 'docs/link.md'));
  const identity = { projectId: startup.projectId, revision: startup.revision, id: 'claude' };
  const get = (via: string[], path?: string) => {
    const query = new URLSearchParams({ ...identity, revision: String(identity.revision) });
    for (const step of via) query.append('via', step);
    if (path) query.set('path', path);
    return request((path ? 'source-file?' : 'source-references?') + query);
  };
  // When the user follows ../README.md and another relative link, the last file supplies the base.
  expect(await (await get([guide])).json()).toEqual({ ok: true, source: guide, files: [readme] });
  const preview = await (await get([guide], readme)).json();
  expect(preview).toMatchObject({ path: readme, text: '[Details](docs/details.md)' });
  expect(await (await get([guide, readme], leaf)).json()).toMatchObject({ path: leaf, text: 'Details' });
  // Then an arbitrary base, skipped step, private or unavailable file cannot authorize any read or import.
  for (const step of blocked) expect((await get([guide, step], leaf)).status, step).toBe(400);
  expect((await get([readme], leaf)).status).toBe(400);
  expect((await get([guide], leaf)).status).toBe(400);
  expect((await get([guide, 'docs/../README.md'], leaf)).status).toBe(400);
  const copy = { ...identity, path: readme, expectedHash: preview.hash };
  expect((await request('import-reference', { ...copy, via: ['docs/other.md'] })).status).toBe(400);
  const imported = await (await request('import-reference', { ...copy, via: [guide] })).json();
  expect(imported.files).toContain(readme);
  identity.revision = imported.revision;
  // A changed source cannot override a copied intermediate or an already validated link on a later request.
  await writeFile(path.join(dir, readme), 'Different on disk');
  expect(await (await get([guide, readme])).json()).toEqual({ ok: true, source: readme, files: [leaf] });
  await writeFile(path.join(dir, guide), 'Link removed');
  expect((await get([guide, readme], leaf)).status).toBe(400);
  await writeFile(path.join(dir, guide), '[Loop](development.md)');
  expect((await get(Array(9).fill(guide))).status).toBe(400);
});

it('offers a different launch folder from the original checkout without switching the imported project', async () => {
  // Given a saved startup import and an instruction added to its checkout afterwards
  const dir = path.join(root, 'checkout');
  await mkdir(dir);
  await writeFile(path.join(dir, 'CLAUDE.md'), 'Original');
  await git(['init', '-q'], dir);
  await git(['add', '.'], dir);
  await git(['commit', '-qm', 'Initial'], dir);
  const api = baseUrl + '/__studio/prompt-repo';
  const headers = { [STUDIO_TOKEN_HEADER]: TOKEN, 'sec-fetch-site': 'same-origin' };
  const post = async (op: string, body: unknown) =>
    (await fetch(api + op, { headers, method: 'POST', body: JSON.stringify(body) })).json();
  const project = await post('/open', { path: dir });
  const imported = await post('/import-startup', {
    projectId: project.projectId,
    revision: project.revision,
    folder: '',
    paths: ['CLAUDE.md'],
  });
  const query = new URLSearchParams({
    projectId: imported.projectId,
    revision: String(imported.revision),
    source: 'checkout',
    folder: 'app/',
  });
  const get = (preview: string, extra = {}) =>
    fetch(api + '/claude-startup?' + query + '&preview=' + encodeURIComponent(preview), {
      headers: { ...headers, ...extra },
    });
  await mkdir(path.join(dir, 'app'));
  await writeFile(path.join(dir, 'app/CLAUDE.md'), 'App rules');
  await writeFile(path.join(dir, 'app/CLAUDE.local.md'), 'Private');
  await writeFile(path.join(dir, 'app/unrelated.md'), 'Unrelated');
  await writeFile(path.join(dir, 'app/guide.md'), 'Explicit dependency');
  await git(['add', '.'], dir);
  await git(['commit', '-qm', 'New instructions'], dir);
  await writeFile(path.join(dir, 'app/CLAUDE.md'), 'Working tree rules [Guide](./guide.md)');
  // When the person chooses a new launch folder, discovery is read-only and limited to tracked, shareable instructions.
  const result = await (await get('app/CLAUDE.md')).json();
  expect(result.folder).toBe('app/');
  expect(result.startup.map((row: { path: string }) => row.path)).toEqual(['CLAUDE.md', 'app/CLAUDE.md']);
  expect(result.preview).toEqual({
    path: 'app/CLAUDE.md',
    text: 'Working tree rules [Guide](./guide.md)',
    references: ['app/guide.md'],
  });
  expect(await (await get('app/CLAUDE.local.md')).json()).not.toHaveProperty('preview');
  expect(await (await get('app/unrelated.md')).json()).not.toHaveProperty('preview');
  expect((await get('app/CLAUDE.md', { forwarded: 'for=localhost' })).status).toBe(403);
  // Then the same Studio project and revision remain active.
  expect(await (await fetch(api, { headers })).json()).toEqual(imported);
  // A new document resolves links relative to the selected instruction while its loading plan stays unchanged.
  const draft = await post('/draft', {
    projectId: imported.projectId,
    revision: imported.revision,
    documents: [{ path: 'prompts/rules.md', text: '[Read](./unrelated.md) @guide.md' }],
    definitions: {
      ...imported.definitions,
      documentSources: { ...imported.definitions.documentSources, rules: ['app/CLAUDE.md'], claude: ['app/CLAUDE.md'] },
    },
  });
  expect(draft.files).toContain('app/guide.md');
  const lookup = async (id: string) => {
    const identity = new URLSearchParams({ projectId: draft.projectId, revision: String(draft.revision), id });
    return (await fetch(api + '/source-references?' + identity, { headers })).json();
  };
  expect(await lookup('rules')).toMatchObject({ source: 'app/CLAUDE.md', files: ['app/guide.md', 'app/unrelated.md'] });
  expect(await lookup('claude')).toMatchObject({ source: 'CLAUDE.md' });
});
