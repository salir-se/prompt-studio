import { expect, ORDER_STATUS_SOURCE, test } from './helpers/mcp-studio-fixture';

const rootId = 'order-status';

test('a graph edit survives refresh with an unfinished comment, then with the staged comment, through Apply', async ({
  page,
  agent,
}) => {
  await agent.call('open_document', { rootId });
  await page.getByRole('button', { name: 'Graph', exact: true }).click();
  await page.locator('.react-flow__node[data-id="section:output"]').click({ position: { x: 8, y: 8 } });
  await page.getByTestId('prompt-studio-inspector').getByRole('button', { name: 'Edit section' }).click();
  const dialog = page.getByTestId('fragment-edit-dialog');
  const field = dialog.getByRole('textbox', { name: /output markdown/i });
  const body = 'Reply with the invoice number and status.\n';
  await field.fill(body);
  await field.evaluate((input: HTMLTextAreaElement) => input.setSelectionRange(15, 29));
  await dialog.getByRole('button', { name: 'Add comment' }).click();
  const comment = page.getByRole('textbox', { name: 'Review comment' });
  const feedback = 'Do we need this identifier?';
  await comment.fill(feedback);
  await page.reload();
  await expect(comment).toHaveValue(feedback);
  await page.getByRole('button', { name: 'Save comment' }).click();
  await page.reload();
  await expect(field).toHaveValue(body);
  await expect(page).toHaveURL(/notes=1/);
  await expect(dialog.getByText(feedback)).toBeVisible();
  expect(await agent.call('read_document', { rootId })).toBe(ORDER_STATUS_SOURCE);
  expect(await agent.cli('reviews')).toEqual({ comments: [] });
  await dialog.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByTestId('prompt-studio-inspector')).toContainText('invoice number');
  await expect(dialog).toHaveCount(0);
  expect(await agent.cli('reviews')).toMatchObject({
    comments: [{ quote: 'invoice number', reasoning: feedback, attached: true }],
  });
});

test('a newer revision in another tab cannot erase a recovered graph draft or be overwritten by it', async ({
  page,
  agent,
}) => {
  await agent.call('open_document', { rootId });
  await page.getByRole('button', { name: 'Graph', exact: true }).click();
  await page.locator('.react-flow__node[data-id="section:output"]').click({ position: { x: 8, y: 8 } });
  const inspector = page.getByTestId('prompt-studio-inspector');
  await inspector.getByRole('button', { name: 'Edit section' }).click();
  const dialog = page.getByTestId('fragment-edit-dialog');
  const field = dialog.getByRole('textbox', { name: /output markdown/i });
  const body = 'My local revision.';
  await field.fill(body);
  const other = await page.context().newPage();
  await other.goto(page.url());
  await other.getByTestId('fragment-edit-dialog').getByRole('button', { name: 'Cancel', exact: true }).click();
  await other.getByRole('button', { name: 'Write', exact: true }).click();
  const otherEditor = other.getByRole('textbox', { name: 'Prompt markdown' });
  await expect(otherEditor).toHaveValue(ORDER_STATUS_SOURCE);
  await otherEditor.fill(ORDER_STATUS_SOURCE.replace('Reply with JSON.', 'Saved elsewhere.'));
  await other.getByRole('button', { name: 'Apply changes' }).click();
  await expect(other.getByText('Saved on this computer', { exact: true })).toBeVisible();
  await other.close();
  await page.reload();
  await expect(field).toHaveValue(body);
  await expect(dialog.getByRole('alert')).toContainText('The prompt changed');
  await expect(dialog.getByRole('button', { name: 'Apply', exact: true })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(inspector).toContainText('Saved elsewhere.');
  await page.reload();
  await expect(inspector).toContainText('Saved elsewhere.');
  await expect(dialog).toHaveCount(0);
});
