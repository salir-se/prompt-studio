import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from './helpers/mcp-studio-fixture';

test('Claude project startup is automatic even without a prompts directory', async ({ page, agent }) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'studio-groups-'));
  try {
    await expect(page.getByRole('button', { name: 'Design loading sequence' })).toBeVisible();
    expect(await agent.cli('call', 'listDocuments')).toHaveLength(1);
    const files = {
      'CLAUDE.md': 'Instructions @docs/check.md',
      'docs/check.md': 'Follow these steps.',
      '.claude/rules/common.md': 'General instructions',
      '.claude/skills/demo/SKILL.md': 'On demand',
      '.claude/rules/client.md': '---\npaths: [src/**]\n---\nConditional',
      'ui/.claude/agents/reviewer.md': '---\nname: reviewer\ndescription: Check the UI\n---\nReview on delegation',
      'other/.claude/agents/unused.md': 'Sibling',
      'ui/CLAUDE.md': 'Nested',
    };
    for (const [file, text] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
      await writeFile(path.join(dir, file), text);
    }
    const git = (...args: string[]) => execFileSync('git', args, { cwd: dir });
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=Tester', '-c', 'user.email=test@example.com', 'commit', '-qm', 'Initial order');
    const origin = new URL(page.url()).origin;
    async function openProject(i: number) {
      const token = await page.locator('meta[name="studio-token"]').getAttribute('content');
      const opened = await page.request.post(origin + '/__studio/prompt-repo/open', {
        headers: { origin, 'x-studio-token': token! },
        data: { path: dir },
      });
      expect(opened.ok(), await opened.text()).toBe(true);
      await page.goto(origin + '/?open=' + i);
    }

    await writeFile(path.join(dir, 'CLAUDE.local.md'), 'Local instructions');
    await openProject(1);

    // Given the same checkout served at a browser address outside the configured origins
    const alternate = origin.replace('127.0.0.1', 'localhost');
    await page.goto(alternate);
    await page.getByRole('button', { name: 'View startup sequence' }).click();
    const rejected = page.getByRole('dialog', { name: 'Claude Code startup' });
    await rejected.getByLabel('Launch folder').selectOption('ui/');
    await expect(rejected).toContainText('ui/CLAUDE.md');

    // When the preview succeeds but the import is refused
    await rejected.getByRole('button', { name: 'Import as project' }).click();
    const alert = rejected.getByRole('alert');
    await expect(alert).toContainText('STUDIO_ALLOWED_ORIGINS');
    await expect(alert).toContainText(alternate);
    await expect(rejected.getByLabel('Launch folder')).toHaveValue('ui/');
    await expect(rejected).toContainText(dir);
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: alternate });
    const copy = rejected.getByRole('button', { name: 'Copy error details' });
    await copy.click();
    const report = await page.evaluate(() => navigator.clipboard.readText());
    expect(report).toContain('HTTP 403');
    expect(report).toContain('POST /__studio/prompt-repo/import-startup');
    expect(report).toContain(alternate);
    expect(report).not.toContain(dir);
    expect(report).not.toContain('Local instructions');
    expect(report).not.toContain((await page.locator('meta[name="studio-token"]').getAttribute('content'))!);
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await copy.click();
    await expect(rejected.getByRole('textbox', { name: 'Error details' })).toHaveValue(report);

    // Then reopening the permitted address shows the same root and allows the import
    await page.goto(origin);
    await expect(page.locator('.studio-save-status')).toContainText(dir);
    const sidebar = page.getByTestId('prompt-studio-sidebar');
    const startup = sidebar.getByRole('region', { name: 'Claude Code startup' });
    await expect(startup).toContainText('docs/check.md');
    await expect(startup).not.toContainText('SKILL.md');
    await page.getByRole('button', { name: 'View startup sequence' }).click();
    const modal = page.getByRole('dialog', { name: 'Claude Code startup' });
    const initial = modal.getByRole('region', { name: 'Startup instructions' });
    await expect(initial.getByRole('listitem')).toHaveCount(4);
    await expect(initial).toContainText('Local only');
    await expect(modal.getByRole('region', { name: 'Discovered at startup' })).toContainText('demo/SKILL.md');
    await expect(modal.getByRole('region', { name: 'On demand' })).toContainText('src/**');
    await modal.getByLabel('Launch folder').selectOption('ui/');
    await expect(initial).toContainText('ui/CLAUDE.md');
    await expect(initial).not.toContainText('reviewer.md');
    await expect(modal.getByRole('region', { name: 'Discovered at startup' })).toContainText(
      'ui/.claude/agents/reviewer.md',
    );
    await expect(modal).not.toContainText('unused.md');
    await initial.getByRole('button', { name: /docs\/check.md/ }).click();
    await expect(modal).toContainText('Follow these steps.');
    await expect(page).toHaveURL(/instruction=2/);
    expect(page.url()).not.toContain('check.md');
    await page.goBack();
    await expect(initial).toContainText('ui/CLAUDE.md');
    await page.goForward();
    await expect(modal).toContainText('Follow these steps.');
    await modal.getByRole('button', { name: 'Back to sequence' }).click();
    await modal.getByRole('button', { name: 'Close', exact: true }).click();
    await startup.getByRole('button', { name: 'CLAUDE.local.md' }).click();
    await expect(modal.locator('pre')).toHaveText('Local instructions');
    await modal.getByRole('button', { name: 'Back to sequence' }).click();
    await modal.getByLabel('Launch folder').selectOption('ui/');
    await expect(initial).toContainText('ui/CLAUDE.md');
    await expect(modal).toContainText('7 editable files');
    await modal.getByRole('button', { name: 'Import as project' }).click();
    const graph = page.getByRole('dialog', { name: 'Context graph' });
    await expect(graph).toContainText('ui/CLAUDE.md');
    await expect(graph).toContainText('Full instructions when invoked');
    await expect(graph).toContainText('Full instructions when delegated');
    await expect(graph).not.toContainText('CLAUDE.local.md');
    await expect(graph.getByRole('button', { name: 'Save sequence' })).toBeDisabled();
    await page.reload();
    await graph.getByRole('button', { name: /skills\/demo\/SKILL.md/ }).click();
    const editor = page.getByRole('textbox', { name: 'Prompt markdown' });
    await expect(editor).toHaveValue('On demand');
    await expect(sidebar.getByTestId('prompt-root-count')).toHaveText('(7)');
    await editor.fill('Revised skill');
    const apply = page.getByRole('button', { name: 'Apply changes' });
    await apply.click();
    await expect(apply).toBeDisabled();
    await page.reload();
    await expect(editor).toHaveValue(/Revised skill/);
    expect(await readFile(path.join(dir, '.claude/skills/demo/SKILL.md'), 'utf8')).toBe('On demand');
    expect(git('status', '--porcelain').toString().trim()).toBe('?? CLAUDE.local.md');

    // Another developer updates the checkout between Studio visits.
    await writeFile(path.join(dir, 'CLAUDE.md'), 'Committed instructions');
    git('-c', 'user.name=Tester', '-c', 'user.email=test@example.com', 'commit', '-qam', 'Update instructions');
    await writeFile(path.join(dir, 'CLAUDE.md'), 'Work in progress');
    await writeFile(path.join(dir, '.claude/skills/demo/SKILL.md'), 'New skill on disk');
    await page.reload();
    await page.getByRole('button', { name: 'Your prompts', exact: true }).click();
    await page.getByText('Refresh from Git and disk', { exact: true }).click();
    await page.getByRole('button', { name: 'Preview changes' }).click();
    await expect(page.getByText(/2 documents to review/)).toBeVisible();
    await expect(page.getByText(/Conflicting draft/)).toBeVisible();
    await page.getByLabel('Resolution for prompts/claude.md').selectOption('git');
    await page.getByLabel('Resolution for skills/demo/SKILL.md').selectOption('source');
    const refresh = page.getByRole('button', { name: 'Apply reviewed changes' });
    await refresh.click();
    await expect(refresh).toHaveCount(0);
    await sidebar.getByTestId('prompt-root-claude').click();
    await expect(editor).toHaveValue('Committed instructions');
    await sidebar.getByTestId('prompt-root-demo').click();
    await expect(editor).toHaveValue('New skill on disk');
    expect(await readFile(path.join(dir, 'CLAUDE.md'), 'utf8')).toBe('Work in progress');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
