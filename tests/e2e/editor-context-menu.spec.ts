import { expect, ORDER_STATUS_SOURCE, test } from './helpers/mcp-studio-fixture';

test('right-click clipboard and review actions preserve the editor selection', async ({ page, agent, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await agent.call('open_document', { rootId: 'order-status' });
  const field = page.getByRole('textbox', { name: 'Prompt markdown' });
  await expect(field).toHaveValue(ORDER_STATUS_SOURCE);
  const item = (name: string) => page.getByRole('menuitem', { name, exact: true });
  async function open() {
    await field.click({ button: 'right', position: { x: 70, y: 20 } });
    await expect(item('Copy')).toBeVisible();
  }
  await open();
  await expect(item('Cut')).toBeDisabled();
  await expect(item('Add comment')).toBeDisabled();
  await item('Select all').click();
  await open();
  await item('Copy').click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(ORDER_STATUS_SOURCE);
  await open();
  await item('Cut').click();
  await expect(field).toHaveValue('');
  await open();
  await item('Paste').click();
  await expect(field).toHaveValue(ORDER_STATUS_SOURCE);
  await open();
  await item('Select all').click();
  await open();
  await item('Add comment').click();
  const comment = page.getByRole('textbox', { name: 'Review comment' });
  await comment.fill('Check these instructions.');
  await page.getByRole('button', { name: 'Save comment' }).click();
  await expect(page.getByRole('button', { name: 'Notes 1' })).toBeVisible();
  await expect(field).toHaveValue(ORDER_STATUS_SOURCE);
});

test('section context menu annotates the selection in the dialog', async ({ page, agent }) => {
  await agent.call('open_document', { rootId: 'order-status' });
  await page.getByRole('button', { name: 'Graph', exact: true }).click();
  await page.locator('.react-flow__node[data-id="section:output"]').click({ position: { x: 8, y: 8 } });
  await page.getByTestId('prompt-studio-inspector').getByRole('button', { name: 'Edit section' }).click();
  const dialog = page.getByTestId('fragment-edit-dialog');
  const field = dialog.getByRole('textbox', { name: /output markdown/i });
  await field.focus();
  await field.press('Control+a');
  await field.click({ button: 'right', position: { x: 45, y: 20 } });
  await page.getByRole('menuitem', { name: 'Annotate' }).click();
  const note = page.getByRole('dialog', { name: 'Add reasoning' });
  await expect(note).toContainText('Reply with JSON.');
});

test('denied cuts and late clipboard reads leave the prompt intact', async ({ page, agent }) => {
  await agent.call('open_document', { rootId: 'order-status' });
  const field = page.getByRole('textbox', { name: 'Prompt markdown' });
  await expect(field).toHaveValue(ORDER_STATUS_SOURCE);
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw new Error('Denied');
    };
    navigator.clipboard.readText = () =>
      new Promise<string>((resolve) => {
        window.addEventListener('release-paste', () => resolve('late text'), { once: true });
      });
  });
  await field.press('Control+a');
  await field.click({ button: 'right', position: { x: 70, y: 20 } });
  await page.getByRole('menuitem', { name: 'Cut' }).click();
  await expect(page.getByText(/Clipboard access failed/)).toBeVisible();
  await expect(field).toHaveValue(ORDER_STATUS_SOURCE);
  await field.click({ button: 'right', position: { x: 70, y: 20 } });
  await page.getByRole('menuitem', { name: 'Paste' }).click();
  await field.press('ArrowRight');
  await page.evaluate(() => window.dispatchEvent(new Event('release-paste')));
  await expect(page.getByText(/The selection changed/)).toBeVisible();
  await expect(field).toHaveValue(ORDER_STATUS_SOURCE);
});
