import { expect, ORDER_STATUS_SOURCE, test } from './helpers/mcp-studio-fixture';

const rootId = 'order-status';

test('refresh resumes the selected graph section and the same agent can keep editing', async ({ page, agent }) => {
  const [{ browserId }] = await agent.json<{ browserId: string }[]>('list_targets');
  await agent.call('open_document', { browserId, rootId });
  await page.getByRole('button', { name: 'Graph', exact: true }).click();
  const output = page.locator('.react-flow__node[data-id="section:output"]');
  await output.click({ position: { x: 8, y: 8 } });
  const inspector = page.getByTestId('prompt-studio-inspector');
  await expect(inspector).toContainText('Reply with JSON.');

  const first = 'Report the current order status.';
  await agent.call('edit_section', { browserId, rootId, sectionId: 'output', body: first });
  await expect(inspector).toContainText(first);
  await expect(page.getByText('Saved on this computer', { exact: true })).toBeVisible();

  await page.reload();
  await expect(inspector).toContainText(first);
  await expect(output).toHaveClass(/selected/);
  await expect
    .poll(() => agent.json('list_targets'))
    .toMatchObject([{ browserId, ready: true, documentId: rootId, view: 'graph' }]);

  const next = 'Report the status and the order id.';
  await agent.call('edit_section', { browserId, rootId, sectionId: 'output', body: next });
  await expect(inspector).toContainText(next);
  await agent.call('run_checks', { browserId, rootId });
  const verify = page.getByRole('complementary', { name: 'Verify', exact: true });
  await expect(verify).toBeVisible();
  await page.reload();
  await expect(verify).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(inspector).toContainText(next);
});

test('a private draft survives refresh without hiding newer saved work in another tab', async ({ page, agent }) => {
  await agent.call('open_document', { rootId });
  const editor = page.getByRole('textbox', { name: 'Prompt markdown' });
  await expect(editor).toHaveValue(ORDER_STATUS_SOURCE);
  const local = ORDER_STATUS_SOURCE.replace('Reply with JSON.', 'My local draft.');
  await editor.fill(local);
  await editor.evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(11, 18));
  const apply = page.getByRole('button', { name: 'Apply changes' });
  await expect(apply).toBeEnabled();

  await page.reload();
  await expect(editor).toHaveValue(local);
  await expect
    .poll(() => editor.evaluate((field: HTMLTextAreaElement) => [field.selectionStart, field.selectionEnd]))
    .toEqual([11, 18]);
  await expect(apply).toBeEnabled();

  const other = await page.context().newPage();
  await other.goto(page.url());
  await other.getByTestId('prompt-root-order-status').click();
  const otherEditor = other.getByRole('textbox', { name: 'Prompt markdown' });
  await expect(otherEditor).toHaveValue(ORDER_STATUS_SOURCE);
  const saved = ORDER_STATUS_SOURCE.replace('Reply with JSON.', 'A newer saved version.');
  await otherEditor.fill(saved);
  await other.getByRole('button', { name: 'Apply changes' }).click();
  await expect(other.getByText('Saved on this computer', { exact: true })).toBeVisible();
  await other.close();

  const conflict = page.waitForResponse(
    (response) => response.status() === 409 && response.url().includes('prompt-repo'),
  );
  await apply.click();
  await conflict;

  await page.reload();
  await expect(editor).toHaveValue(local);
  await expect(page.getByText(/The saved prompt changed/)).toBeVisible();
  await expect(apply).toBeDisabled();
  await page.getByRole('button', { name: 'Discard draft' }).click();
  await expect(editor).toHaveValue(saved);
  await page.reload();
  await expect(editor).toHaveValue(saved);
  await expect(apply).toBeDisabled();
});

test('graph zoom and collapsed sections survive a refresh', async ({ page, agent }) => {
  await agent.call('open_document', { rootId });
  await page.getByRole('button', { name: 'Graph', exact: true }).click();
  await page.getByRole('button', { name: 'Collapse all sections', exact: true }).click();
  const collapsed = page.locator('[data-testid="fragment-node"][data-collapsed="true"]');
  await expect(collapsed).toHaveCount(3);
  const viewport = page.locator('.react-flow__viewport');
  const transform = () => viewport.evaluate((el) => el.style.transform);
  const initial = await transform();
  await page.locator('.react-flow__controls-zoomin').click();
  await expect.poll(transform).not.toEqual(initial);
  const zoomed = await transform();

  await page.reload();
  await expect(collapsed).toHaveCount(3);
  await expect.poll(transform).toEqual(zoomed);
});

test('recent projects retain one-click access to the five latest visits after refresh', async ({ page, agent }) => {
  await agent.call('open_document', { rootId });
  const showProjects = page.getByRole('button', { name: 'Your prompts', exact: true });
  const recent = page.getByRole('region', { name: 'Recent projects' });
  for (const name of ['First', 'Second', 'Third', 'Fourth', 'Fifth']) {
    await showProjects.click();
    await page.getByLabel('Project name', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Create project', exact: true }).click();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  }
  await showProjects.click();
  await expect(recent.getByRole('button')).toHaveCount(5);
  await page.getByText('Other saved projects (1)').click();
  await page.getByRole('button', { name: /Order assistant/ }).click();
  await expect(page.getByRole('textbox', { name: 'Prompt markdown' })).toHaveValue(ORDER_STATUS_SOURCE);
  await showProjects.click();
  await recent.getByText('Second').click();
  // Wait for the switch to finish. The recent-project button itself also says Second.
  await expect(recent).toBeHidden();
  await expect(page.getByText('Second', { exact: true })).toBeVisible();
  await page.reload();
  await showProjects.click();
  await expect(recent.getByRole('button')).toHaveText([/^Second/, /^Order assistant/, /^Fifth/, /^Fourth/, /^Third/]);
});

test('automatic checkpoints restore the prompt and its review comments after refresh', async ({ page, agent }) => {
  await agent.call('open_document', { rootId });
  const quote = 'Reply with JSON.';
  const reasoning = 'Specify the fields.';
  await agent.call('create_annotation', { rootId, quote, reasoning, review: 'open' });
  await agent.call('edit_section', { rootId, sectionId: 'output', body: 'Return a compact answer.' });
  await expect(page.getByText('Saved on this computer', { exact: true })).toBeVisible();
  await page.reload();
  const editor = page.getByRole('textbox', { name: 'Prompt markdown' });
  await expect(editor).toHaveValue(/Return a compact answer/);
  await page.getByRole('button', { name: 'Notes 1' }).click();
  const report = page.getByText('Changes report', { exact: true });
  await expect(report).toBeVisible();
  await page.getByRole('article').getByRole('button', { name: 'Close', exact: true }).click();
  await expect(report).toHaveCount(0);
  await page.getByRole('button', { name: 'Apply changes' }).click();
  await expect(page.getByText('Saved on this computer', { exact: true })).toBeVisible();
  await page.reload();
  await expect(editor).toHaveValue(/Return a compact answer/);
  const annotations = () => agent.json('list_annotations', { rootId });
  await expect.poll(annotations).toMatchObject({ annotations: [] });
  async function history() {
    await page.getByRole('button', { name: 'Versions', exact: true }).click();
    await page.getByText('Saved versions', { exact: true }).click();
    await page.getByRole('radio', { name: 'Automatic checkpoints' }).click();
    await page.getByRole('combobox', { name: 'Prompt' }).selectOption({ index: 1 });
    return page.getByRole('button', { name: 'Restore checkpoint' });
  }
  const restores = await history();
  await expect(restores).toHaveCount(4);
  page.once('dialog', (dialog) => dialog.accept());
  await restores.nth(1).click();
  await expect.poll(annotations).toMatchObject({
    annotations: [{ reasoning, review: 'resolved', replies: [{ before: quote, after: 'Return a compact answer.' }] }],
  });
  await page.reload();
  await expect(editor).toHaveValue(/Return a compact answer/);
  await expect(page.getByRole('radio', { name: 'Automatic checkpoints' })).toBeChecked();
  const previous = page.getByRole('button', { name: 'Restore checkpoint' });
  await expect(previous).toHaveCount(5);
  page.once('dialog', (dialog) => dialog.accept());
  await previous.nth(3).click();
  await expect(editor).toHaveValue(ORDER_STATUS_SOURCE);
  await page.reload();
  await expect(editor).toHaveValue(ORDER_STATUS_SOURCE);
  await expect.poll(() => agent.cli('reviews')).toMatchObject({ comments: [{ quote, reasoning, attached: true }] });
});
