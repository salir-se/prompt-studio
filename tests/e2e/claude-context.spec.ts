import { expect, test } from './helpers/mcp-studio-fixture';

test('review a proposed Claude Code graph and persist only accepted branches', async ({ page, agent }) => {
  const origin = new URL(page.url()).origin;
  const token = await page.locator('meta[name="studio-token"]').getAttribute('content');
  const files = {
    'prompts/main.md': 'Main',
    'CLAUDE.md': 'Project',
    'AGENTS.md': 'Other',
    '.claude/skills/review/SKILL.md': 'Review changes',
    '.claude/agents/editor.md': 'Improve wording',
    '.claude/rules/checks.md': '---\npaths: ["src/**/*.ts"]\n---\nCheck these files.',
    '.claude/rules/style.md': 'Follow project style.',
    'docs/README.md': 'Other files',
  };
  const imported = await page.request.post(origin + '/__studio/prompt-repo/import', {
    headers: { origin, 'x-studio-token': token! },
    data: {
      format: 'prompt-studio-project-files@1',
      name: 'Review assistant',
      files: Object.entries(files).map(([path, text]) => ({ path, base64: Buffer.from(text).toString('base64') })),
    },
  });
  expect(imported.ok(), await imported.text()).toBe(true);
  await page.goto(origin);
  await expect(page.getByTestId('prompt-root-main')).toBeVisible();
  expect(await agent.call('read_document', { rootId: 'main' })).toBe('Main');
  await page.getByRole('button', { name: 'Design loading sequence' }).click();
  const dialog = page.getByRole('dialog', { name: 'Context graph' });
  const helper = dialog.getByRole('button', { name: 'Suggest from Claude Code files' });
  await expect(dialog).toContainText('Studio doesn’t record Claude Code sessions');
  const help = dialog.locator('summary').filter({ hasText: 'Studio’s working copy only' });
  await help.click();
  await expect(dialog.getByText(/uses file paths and rule settings/)).toBeVisible();
  await expect(dialog.getByText(/Your original files and Claude Code/)).toBeVisible();
  await help.click();
  await helper.click();
  const sequence = dialog.getByRole('region', { name: 'Sequence from CLAUDE.md' });
  await expect(sequence).toContainText('style.md');
  await expect(sequence).toContainText('When a file matches src/**/*.ts');
  await expect(sequence).toContainText('Load the skill body when invoked');
  await expect(sequence).toContainText('New session');
  await expect(sequence.locator('ol')).not.toContainText('AGENTS.md');
  await expect(dialog.getByRole('button', { name: 'Save sequence' })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Undo suggestions' }).click();
  await expect(sequence).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Save sequence' })).toBeDisabled();
  await helper.click();
  await dialog.getByRole('button', { name: 'Remove editor.md branch' }).click();
  await dialog.getByRole('button', { name: 'Save sequence' }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: 'Context graph' }).click();
  await expect(help).toBeVisible();
  await expect(sequence).toContainText('review/SKILL.md');
  await expect(sequence.locator('ol')).not.toContainText('editor.md');
  await sequence.getByRole('button', { name: 'CLAUDE.md CLAUDE.md', exact: true }).click();
  const startup = page.getByRole('dialog', { name: 'Claude Code startup' });
  await expect(startup.locator('pre')).toHaveText('Project');
  await page.goBack();
  await expect(sequence).toBeVisible();
});
