import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createWorkspacePrompt } from '../../src/prompt-repo/workspace-document';
import { expect, test } from './helpers/mcp-studio-fixture';

test('search and copy paths in a local project with duplicate titles and source scripts', async ({ page, agent }) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'studio-paths-'));
  try {
    const source = 'scripts/' + 'long-source-name-'.repeat(7) + 'build.py';
    const files: Record<string, string> = {
      [source]: 'private source body',
      '.prompt-studio/project.json': JSON.stringify({
        format: 'prompt-studio-project@1',
        name: 'Paths',
        variables: [],
        tools: [],
        documentSources: { router: [source, 'templates/base.txt'] },
      }),
    };
    for (const [id, file] of [
      ['triage', 'prompts/triage.md'],
      ['router', 'skills/router/SKILL.md'],
    ]) {
      const { document } = createWorkspacePrompt({ id, title: 'Dispatch', configuration: '', variable: '', tool: '' });
      files[file] = document.text;
      files[file.replace('.md', '.design.json')] = document.designText!;
    }
    for (const [file, text] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
      await writeFile(path.join(dir, file), text);
    }
    const git = (...args: string[]) => execFileSync('git', args, { cwd: dir });
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=Tester', '-c', 'user.email=test@example.com', 'commit', '-qm', 'Initial paths');
    const origin = new URL(page.url()).origin;
    await page.context().grantPermissions(['clipboard-write', 'clipboard-read'], { origin });
    const token = await page.locator('meta[name="studio-token"]').getAttribute('content');
    const opened = await page.request.post(origin + '/__studio/prompt-repo/open', {
      headers: { origin, 'x-studio-token': token! },
      data: { path: dir },
    });
    expect(opened.ok(), await opened.text()).toBe(true);
    expect(await opened.text()).not.toContain(dir);
    await page.goto(origin + '/?paths');
    const side = page.getByTestId('prompt-studio-sidebar');
    const search = side.getByRole('searchbox');
    await expect(side.getByText('Dispatch', { exact: true })).toHaveCount(2);
    await search.fill('prompts\\triage.md');
    await expect(side.getByText('prompts/triage.md')).toBeVisible();
    await expect(side.getByText('skills/router/SKILL.md')).toHaveCount(0);
    for (const query of ['SKILL.md', 'SKILL.design.json', 'build.py']) {
      await search.fill(query);
      await expect(side.getByText('skills/router/SKILL.md')).toBeVisible();
      await expect(side.getByText('prompts/triage.md')).toHaveCount(0);
    }
    await side.getByTestId('prompt-root-router').click();
    const paths = page.getByRole('button', { name: 'Files on disk' });
    const format = page.getByRole('combobox', { name: 'Path format' });
    await expect(format).toHaveCount(0);
    const more = page.getByRole('button', { name: 'More writing tools' });
    await expect(paths).toHaveCount(0);
    await more.click();
    await expect(page.getByRole('menuitemcheckbox', { name: 'Line numbers' })).toBeVisible();
    await page.getByRole('menuitem', { name: 'Files on disk' }).click();
    await expect(format).toBeFocused();
    async function checkCopy(name: string, value: string) {
      await page.getByRole('button', { name: 'Copy ' + name + ' path', exact: true }).click();
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(value);
    }
    await checkCopy('Skill', 'skills/router/SKILL.md');
    await checkCopy('Design', 'skills/router/SKILL.design.json');
    await checkCopy('Source 1', source);
    await format.selectOption('windows');
    await checkCopy('Skill', 'skills\\router\\SKILL.md');
    await format.selectOption('local');
    await checkCopy('Skill', path.join(dir, 'skills/router/SKILL.md'));
    await expect(page.getByRole('button', { name: 'Copy Source 2 path' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(format).toHaveCount(0);
    await expect(more).toBeFocused();
    await more.press('Enter');
    await page.getByRole('menuitem', { name: 'Workflow steps' }).press('Enter');
    await expect(page.getByText('Workflow instructions', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Workflow instructions', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: 'Prompt markdown' })).toBeFocused();
    await page.getByRole('button', { name: 'Graph', exact: true }).click();
    await expect(paths).toBeVisible();
    await page.getByRole('button', { name: 'Design', exact: true }).click();
    const design = page
      .getByRole('complementary', { name: 'Prompt design' })
      .getByRole('button', { name: 'Files on disk' });
    await expect(design).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await design.click();
    await checkCopy('Source 1', source);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect(await agent.call('read_document', { rootId: 'router' })).toBe(files['skills/router/SKILL.md']);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('map source prefixes only for a local project, copy paths, and remove mappings', async ({ page, agent }) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'studio-mapped-'));
  try {
    const review = path.join(dir, 'review');
    const runtime = path.join(dir, 'runtime');
    const docs = path.join(dir, 'guides');
    const { document } = createWorkspacePrompt({
      id: 'system',
      title: 'System',
      configuration: '',
      variable: '',
      tool: '',
    });
    const files = {
      'review/prompts/system.md': document.text,
      'review/prompts/system.design.json': document.designText!,
      'review/.prompt-studio/project.json': JSON.stringify({
        format: 'prompt-studio-project@1',
        name: 'Review',
        variables: [],
        tools: [],
        contextGraph: {
          entryPoints: ['effect:hook'],
          edges: [],
          effects: {
            'effect:hook': {
              kind: 'execution',
              path: 'runtime/bin/start.sh',
              trigger: 'SessionStart',
              profile: 'Local',
            },
          },
        },
        documentSources: {
          system: ['runtime/policies/base.md', 'runtime/bin/start.sh', 'guides/start.md', 'runtime/missing.md'],
        },
      }),
      'runtime/policies/base.md': 'Private policy',
      'runtime/bin/start.sh': 'Private script',
      'guides/start.md': 'Private guide',
    };
    for (const [file, text] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
      await writeFile(path.join(dir, file), text);
    }
    for (const cwd of [review, runtime, docs]) {
      execFileSync('git', ['init', '-q'], { cwd });
      execFileSync('git', ['add', '.'], { cwd });
      execFileSync(
        'git',
        ['-c', 'user.name=Tester', '-c', 'user.email=test@example.com', 'commit', '-qm', 'Initial sources'],
        { cwd },
      );
    }
    const origin = new URL(page.url()).origin;
    await page.context().grantPermissions(['clipboard-write', 'clipboard-read'], { origin });
    const token = await page.locator('meta[name="studio-token"]').getAttribute('content');
    const headers = { origin, 'x-studio-token': token! };
    const opened = await page.request.post(origin + '/__studio/prompt-repo/open', { headers, data: { path: review } });
    expect(opened.ok(), await opened.text()).toBe(true);
    const { projectId, revision } = await opened.json();
    await page.goto(origin + '/?mapped');
    await page.getByTestId('prompt-root-system').click();
    await page.getByRole('button', { name: 'Graph', exact: true }).click();
    async function open() {
      await page.getByRole('button', { name: 'Files on disk' }).click();
      await page.getByRole('combobox', { name: 'Path format' }).selectOption('local');
    }
    await open();
    await expect(page.getByText('Not mapped', { exact: false })).toHaveCount(4);
    await page.getByText('Source folders', { exact: true }).click();
    const input = page.getByRole('textbox', { name: 'Checkout for runtime' });
    const map = page.getByRole('button', { name: 'Map runtime folder' });
    await input.fill(path.join(dir, 'missing'));
    await map.click();
    await expect(page.getByRole('alert').filter({ hasText: 'existing local Git checkout' })).toBeVisible();
    await input.fill(runtime);
    await map.click();
    await expect(page.getByRole('button', { name: 'Remove mapping for runtime' })).toBeVisible();
    await page.getByRole('textbox', { name: 'Checkout for guides' }).fill(docs);
    await page.getByRole('button', { name: 'Map guides folder' }).click();
    await expect(page.getByRole('button', { name: 'Copy Source 3 path' })).toBeVisible();
    await page.getByText('Source folders', { exact: true }).click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Context graph' }).click();
    const modal = page.getByRole('dialog', { name: 'Context graph' });
    await expect(modal).toContainText('Verified in checkout');
    await expect(modal).not.toContainText(runtime);
    await page.reload();
    await expect(modal).toContainText('Verified in checkout');
    await expect(modal).not.toContainText(runtime);
    await modal.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(modal).toHaveCount(0);
    await open();
    for (const [index, source] of ['runtime/policies/base.md', 'runtime/bin/start.sh', 'guides/start.md'].entries()) {
      await page.getByRole('button', { name: 'Copy Source ' + (index + 1) + ' path' }).click();
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(path.join(dir, source));
    }
    await expect(page.getByText('runtime/missing.md', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy Source 4 path' })).toHaveCount(0);
    await expect(page.getByText('Unavailable', { exact: false })).toBeVisible();
    expect(await agent.call('read_document', { rootId: 'system' })).toBe(document.text);
    const description = await page.request.get(origin + '/__studio/prompt-repo', { headers });
    expect(await description.text()).not.toContain(dir);
    const query = new URLSearchParams({ projectId, revision: String(revision) });
    const archive = await page.request.get(origin + '/__studio/prompt-repo/export?' + query, { headers });
    expect(archive.ok()).toBe(true);
    for (const item of (await archive.json()).files) {
      expect(Buffer.from(item.base64, 'base64').toString('utf8')).not.toContain(dir);
    }
    await page.getByText('Source folders', { exact: true }).click();
    await page.getByRole('button', { name: 'Remove mapping for runtime' }).click();
    await expect(page.getByRole('button', { name: 'Copy Source 1 path' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Context graph' }).click();
    await expect(page.getByRole('dialog', { name: 'Context graph' })).toContainText('Declared only');
    await page.keyboard.press('Escape');
    await open();
    await expect(page.getByRole('button', { name: 'Copy Source 3 path' })).toBeVisible();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
