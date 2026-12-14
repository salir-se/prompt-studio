import { test as developer } from '@playwright/test';
import { expect, test } from './helpers/ui-contract-fixture';

test('settings links restore MCP forms without including drafts or credentials', async ({ page }) => {
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await expect(page).toHaveURL(/menu=help/);
  await page.getByRole('menuitem', { name: 'App settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'App settings' });
  await expect(page).toHaveURL(/settings\/appearance/);
  await settings.getByRole('tab', { name: 'MCP servers' }).click();
  await expect(page).toHaveURL(/settings\/mcp/);
  const name = settings.getByLabel('Server name', { exact: true });
  const token = settings.getByLabel(/^Bearer token/);
  await name.fill('Research');
  await settings.getByLabel(/^MCP endpoint URL/).fill('https://example.test/mcp');
  await token.fill('private-test-only');
  await expect(page).toHaveURL(/server=new/);
  expect(page.url()).not.toMatch(/Research|example.test|private-test-only/);
  await settings.getByRole('button', { name: 'Save server' }).click();
  await settings.getByRole('button', { name: 'Edit Research' }).click();
  await expect(page).toHaveURL(/server=(?!new)[^&]+/);
  await page.reload();
  await expect(name).toHaveValue('Research');
  await expect(token).toHaveValue('');
  await settings.getByRole('tab', { name: 'Models & skills' }).click();
  await expect(page).toHaveURL(/settings\/execution/);
  expect(page.url()).not.toContain('server=');
  await page.goBack();
  await expect(name).toHaveValue('Research');
});

test('Help links open a menu, shortcut guide or assistant without running a command', async ({ page }) => {
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await expect(page).toHaveURL(/menu=help/);
  await page.reload();
  await page.getByRole('menuitem', { name: 'Keyboard shortcuts' }).click();
  await expect(page).toHaveURL(/shortcuts/);
  await page.reload();
  const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Ask the help assistant' }).click();
  const guide = page.getByText('Quick guide · no connection needed');
  await guide.click();
  await expect(page).toHaveURL(/helpGuide=(open|closed)/);
  const expanded = page.url().includes('helpGuide=open');
  await page.reload();
  await expect(guide).toBeVisible();
  expect(await guide.evaluate((el) => el.closest('details')?.open)).toBe(expanded);
});

developer('configuration links prefill the saved configuration and never submit changes', async ({ page }) => {
  await page.goto('/#studio?config=list');
  const picker = page.getByTestId('project-picker-menu');
  await picker
    .getByRole('button', { name: /^Rename / })
    .first()
    .click();
  await expect(page).toHaveURL(/config=rename/);
  const input = picker.getByLabel('Configuration name');
  const original = await input.inputValue();
  await page.reload();
  await expect(input).toHaveValue(original);
  await input.fill('unsaved draft');
  expect(page.url()).not.toContain('unsaved');
  await page.goBack();
  await expect(page).toHaveURL(/config=rename/);
  await expect(input).toHaveValue('unsaved draft');
});
