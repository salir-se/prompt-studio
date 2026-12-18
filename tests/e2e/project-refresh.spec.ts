import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { RefreshReport } from '../../src/prompt-repo/refresh-types';
import { expect, test } from './helpers/mcp-studio-fixture';

test('review committed changes in the editor and CLI without losing a private draft', async ({ page, agent }) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'studio-refresh-'));
  try {
    const file = path.join(dir, 'prompts/permissions.md');
    const original = '# Access\n\nAllow reading public data.';
    const changed = '# Access\n\nAllow reading public data only after approval.';
    await mkdir(path.dirname(file));
    const git = (...args: string[]) =>
      execFileSync('git', ['-c', 'user.name=Tester', '-c', 'user.email=test@example.com', ...args], { cwd: dir });
    git('init', '-q');
    await writeFile(file, original);
    git('add', '.');
    git('commit', '-qm', 'Initial');
    const origin = new URL(page.url()).origin;
    const token = await page.locator('meta[name="studio-token"]').getAttribute('content');
    const opened = await page.request.post(origin + '/__studio/prompt-repo/open', {
      headers: { origin, 'x-studio-token': token! },
      data: { path: dir },
    });
    expect(opened.ok()).toBe(true);
    await page.goto(origin + '/?refresh');
    await page.getByTestId('prompt-root-permissions').click();
    await writeFile(file, changed);
    git('commit', '-qam', 'Restrict');
    const cli = (input: unknown) =>
      agent.cli<RefreshReport>('call', 'refreshProject', '--params', JSON.stringify(input));
    const editor = page.getByRole('textbox', { name: 'Prompt markdown', exact: true });
    const local = original + '\n\nAsk first.';
    await editor.fill(local);
    const preview = await cli({ action: 'preview' });
    expect(preview).toMatchObject({
      unsaved: true,
      documents: [{ previous: original, incoming: changed, draft: local, conflict: true }],
    });
    const decisions = [{ source: 'prompts/permissions.md', choice: 'source' }];
    await expect(cli({ action: 'apply', token: preview.token, decisions })).rejects.toThrow();
    await expect(editor).toHaveValue(local);
    await page.getByRole('button', { name: 'Discard draft' }).click();
    await expect(editor).toHaveValue(original);
    const open = async () => {
      await page.getByRole('button', { name: 'Your prompts', exact: true }).click();
      await page.getByText('Refresh from Git', { exact: true }).click();
    };
    await open();
    await page.getByRole('button', { name: 'Preview changes' }).click();
    await page.getByText('Compare text and SHA-256 digests').click();
    await expect(page.locator('ins').filter({ hasText: 'only after approval' }).first()).toBeVisible();
    const apply = page.getByRole('button', { name: 'Apply reviewed changes' });
    await expect(apply).toBeDisabled();
    await page.getByLabel('Resolution for prompts/permissions.md').selectOption('source');
    await apply.click();
    await expect(apply).toHaveCount(0);
    await page.getByTestId('prompt-root-permissions').click();
    await expect(editor).toHaveValue(changed);
    await open();
    await page.getByText('Refresh history', { exact: true }).click();
    await page.getByRole('button', { name: 'Roll back last refresh' }).click();
    await page.getByTestId('prompt-root-permissions').click();
    await expect(editor).toHaveValue(original);
    const ready = await cli({ action: 'preview' });
    await cli({ action: 'apply', token: ready.token, decisions });
    await page.getByTestId('prompt-root-permissions').click();
    await expect(editor).toHaveValue(changed);
    expect(await readFile(file, 'utf8')).toBe(changed);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
