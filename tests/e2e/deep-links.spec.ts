import { expect, test } from './helpers/mcp-studio-fixture';

test('a fresh tab opens a graph section and comment selection without sharing draft text', async ({ page, agent }) => {
  await agent.call('open_document', { rootId: 'order-status' });
  await page.getByRole('button', { name: 'Graph', exact: true }).click();
  await page.locator('.react-flow__node[data-id="section:output"]').click({ position: { x: 8, y: 8 } });
  await page.getByTestId('prompt-studio-inspector').getByRole('button', { name: 'Edit section' }).click();
  const dialog = page.getByTestId('fragment-edit-dialog');
  await expect(page).toHaveURL(/\/edit\/output/);
  const field = dialog.getByRole('textbox', { name: /output markdown/i });
  await field.evaluate((input: HTMLTextAreaElement) => input.setSelectionRange(0, 5));
  await dialog.getByRole('button', { name: 'Add comment' }).click();
  await page.getByRole('textbox', { name: 'Review comment' }).fill('private-feedback');
  await expect(page).toHaveURL(/compose=comment/);
  expect(page.url()).not.toContain('private-feedback');
  const fresh = await page.context().newPage();
  await fresh.goto(page.url());
  await expect(fresh.getByTestId('fragment-edit-dialog')).toBeVisible();
  await expect(fresh.getByRole('textbox', { name: 'Review comment' })).toHaveValue('');
  await fresh.close();
});

test('Copy link opens the same view and browser history restores panel navigation', async ({ page, agent }) => {
  await agent.call('open_document', { rootId: 'order-status' });
  await page.context().grantPermissions(['clipboard-write', 'clipboard-read']);
  await page.getByRole('button', { name: 'Graph', exact: true }).click();
  await expect(page).toHaveURL(/\/graph/);
  const graph = page.url();
  await page.getByRole('button', { name: 'Tools', exact: true }).click();
  await expect(page).toHaveURL(/\/tools/);
  const tools = page.url();
  await page.goBack();
  await expect(page).toHaveURL(graph);
  await expect(page.locator('.react-flow__node[data-id="section:output"]')).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(tools);
  await expect(page.getByRole('heading', { level: 2, name: /^Tools/ })).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: 'Copy link', exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(graph);
});

test('a link cannot silently change the active project', async ({ page, agent }) => {
  await agent.call('open_document', { rootId: 'order-status' });
  const link = new URL(page.url());
  link.hash = 'studio?project=unknown&doc=order-status&dialog=new';
  await page.goto(link.href);
  await expect(page.getByRole('heading', { name: 'Open the linked project?' })).toBeVisible();
  await page.getByRole('button', { name: 'Stay here' }).click();
  await expect(page).not.toHaveURL(/project=unknown/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('typed links open the section and verification controls without submitting edits', async ({ page, agent }) => {
  await agent.call('open_document', { rootId: 'order-status' });
  const origin = new URL(page.url()).origin;
  await page.goto(origin + '/#/doc/order-status/write/output?outline=child');
  const dialog = page.getByRole('dialog', { name: 'Add sub-section' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await page.goto(origin + '/#/doc/order-status/verify/checks');
  await expect(page.getByRole('tab', { name: /Checks/i }).first()).toHaveAttribute('aria-selected', 'true');
  await page.goto(origin + '/#/graph');
  await expect(page.locator('.react-flow__node[data-id="section:output"]')).toBeVisible();
  await page.goto(origin + '/#/checks');
  await expect(page.getByRole('tab', { name: /Checks/i }).first()).toHaveAttribute('aria-selected', 'true');
  await page.goto(origin + '/#/new?inputs=open');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page).toHaveURL(/inputs=open/);
});
