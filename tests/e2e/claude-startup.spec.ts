import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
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
    expect(git('status', '--porcelain').toString().trim()).toBe('?? CLAUDE.local.md');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
