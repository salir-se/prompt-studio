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
