import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { RefreshReport } from '../../src/prompt-repo/refresh-types';
import { expect, test } from './helpers/mcp-studio-fixture';

test.use({ emptyWorkspace: true });
test('CLI and MCP import from welcome, resume a plan, then review Git and disk together', async ({ agent, page }) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'studio-control-'));
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=Tester', '-c', 'user.email=test@example.com', ...args], { cwd: dir });
  const cli = <T = unknown>(command: string, params: unknown = {}) =>
    agent.cli<T>('call', command, '--params', JSON.stringify(params));
  const ready = async () =>
    expect.poll(async () => (await agent.json<{ ready: boolean }[]>('list_targets'))[0]?.ready ?? false).toBe(true);
  try {
    // Given a checkout with shared instructions, a skill and private guidance
    const file = path.join(dir, 'CLAUDE.md');
    const skill = path.join(dir, '.claude/skills/demo');
    await mkdir(skill, { recursive: true });
    await writeFile(path.join(skill, 'SKILL.md'), 'On demand');
    await writeFile(file, 'Base');
    await writeFile(path.join(dir, 'CLAUDE.local.md'), 'Private');
    git('init', '-q');
    git('add', '.');
    git('commit', '-qm', 'Initial');
    expect(await agent.json('list_projects')).toEqual([]);
    await expect(agent.call('open_local_project', { path: '.' })).rejects.toThrow(/absolute local/);
    const source = await cli<{ projectId: string }>('openLocalProject', { path: dir });
    await ready();
    const { importParams } = await agent.json<{ importParams: { paths: string[] } }>('preview_claude_startup');
    expect(await cli('previewClaudeStartup')).toMatchObject({ importParams });
    await expect(agent.call('preview_claude_startup', { folder: 'missing/' })).rejects.toThrow(/launch folder/);
    expect(importParams.paths).toEqual(['CLAUDE.md', '.claude/skills/demo/SKILL.md']);
    await expect(agent.call('import_claude_startup', { ...importParams, paths: ['CLAUDE.local.md'] })).rejects.toThrow(
      /sequence changed/,
    );
    // When the reviewed setup becomes a new project
    const imported = await cli<{ projectId: string }>('importClaudeStartup', importParams);
    expect(imported.projectId).not.toBe(source.projectId);
    await ready();
    expect(await cli('listProjects')).toContainEqual(
      expect.objectContaining({ projectId: imported.projectId, active: true }),
    );
    await agent.call('open_document', { rootId: 'demo' });
    await agent.call('edit_document', { rootId: 'demo', text: 'Studio skill' });
    // Then the saved skill edit survives a return visit and the source stays intact
    await agent.call('resume_project', { projectId: source.projectId });
    await ready();
    await cli('resumeProject', { projectId: imported.projectId });
    await ready();

    const graph = () =>
      agent.json<{ projectId: string; revision: number; sequences: { entryPoint: string; steps: string[] }[] }>(
        'get_context_graph',
      );
    const before = await graph();
    expect(before.projectId).toBe(imported.projectId);
    expect(await agent.call('read_document', { rootId: 'demo' })).toContain('Studio skill');
    expect(await readFile(path.join(skill, 'SKILL.md'), 'utf8')).toBe('On demand');

    // When the author extends one sequence and creates a separate entry point
    const prompt = { rootId: 'review', title: 'Review' };
    await agent.call('create_prompt', prompt);
    await expect(agent.call('create_prompt', prompt)).rejects.toThrow(/already exists/);
    await agent.call('edit_document', { rootId: 'review', text: 'Double-check the requirements.' });
    await expect
      .poll(() => agent.call('read_document', { rootId: 'review' }))
      .toContain('Double-check the requirements.');
    const step = { projectId: imported.projectId, rootId: prompt.rootId, entryPoint: before.sequences[0].entryPoint };
    await expect(agent.call('add_context_step', { ...step, revision: before.revision })).rejects.toThrow(/changed/);
    const standalone = await graph();
    expect(standalone.sequences).toEqual(before.sequences);
    await cli('addContextStep', { ...step, revision: standalone.revision });
    await expect.poll(graph).toMatchObject({
      sequences: [{ steps: ['claude', 'review'] }],
      graph: { edges: expect.arrayContaining([expect.objectContaining({ kind: 'conditional', to: 'demo' })]) },
    });
    await cli('createPrompt', { rootId: 'extra', title: 'Extra' });
    const editor = page.getByRole('textbox', { name: 'Prompt markdown', exact: true });
    await editor.fill('Unfinished');
    await expect(agent.call('resume_project', { projectId: source.projectId })).rejects.toThrow(/draft/);
    await expect(editor).toHaveValue('Unfinished');
    await page.getByRole('button', { name: 'Discard draft' }).click();
    await agent.call('add_context_step', {
      projectId: imported.projectId,
      revision: (await graph()).revision,
      rootId: 'extra',
    });
    await expect
      .poll(() => cli('getContextGraph'))
      .toMatchObject({ sequences: [{ steps: ['claude', 'review'] }, { steps: ['extra'] }] });

    // Then both paths and the edited prompt survive the next visit
    const plan = await graph();
    const checkSavedPlan = async () => {
      const current = await graph();
      expect(current.projectId).toBe(imported.projectId);
      expect(current.sequences).toEqual(plan.sequences);
      expect(await agent.call('read_document', { rootId: 'review' })).toContain('Double-check the requirements.');
    };
    await page.reload();
    await ready();
    await checkSavedPlan();

    // When the checkout has diverging committed and working versions
    await writeFile(file, 'Committed');
    git('commit', '-qam', 'Team change');
    await writeFile(file, 'Working copy');
    const report = await agent.json<RefreshReport>('refresh_project', { action: 'preview' });
    expect(report.documents).toMatchObject([{ previous: 'Base', committed: 'Committed', incoming: 'Working copy' }]);
    await agent.call('refresh_project', {
      action: 'apply',
      token: report.token,
      decisions: [{ source: 'CLAUDE.md', choice: 'git' }],
    });
    await ready();
    // Then the selected version persists without replacing the saved plan or either source
    await page.reload();
    await ready();
    await checkSavedPlan();
    expect(await agent.call('read_document', { rootId: 'claude' })).toContain('Committed');
    expect(git('show', 'HEAD:CLAUDE.md').toString()).toBe('Committed');
    expect(await readFile(file, 'utf8')).toBe('Working copy');
    await agent.call('refresh_project', { action: 'rollback', token: report.token });
    await ready();
    expect(await agent.call('read_document', { rootId: 'claude' })).toContain('Base');
    expect(await readFile(file, 'utf8')).toBe('Working copy');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
