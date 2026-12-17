import { ResourceUpdatedNotificationSchema } from '@modelcontextprotocol/sdk/types.js';
import { expect, ORDER_STATUS_SOURCE, test } from './helpers/mcp-studio-fixture';

const rootId = 'order-status';
const quote = 'Reply with JSON.';
const reasoning = 'The order widget parses a JSON response.';
type NoteResult = {
  annotation: { id: string; quote: string; reasoning: string; start: number | null; attached: boolean; color: string };
};

test('CLI and MCP manage the same project reasoning and keep the Markdown intact', async ({ page, agent }) => {
  await agent.call('open_document', { rootId });
  const editor = page.getByRole('textbox', { name: 'Prompt markdown' });
  await expect(editor).toHaveValue(ORDER_STATUS_SOURCE);
  const created = await agent.json<NoteResult>('create_annotation', { rootId, quote, reasoning, color: 'mint' });
  const annotationId = created.annotation.id;
  expect(created.annotation).toMatchObject({
    quote,
    reasoning,
    start: ORDER_STATUS_SOURCE.indexOf(quote),
    attached: true,
    color: 'mint',
  });
  expect(await agent.cli('annotation', rootId, annotationId)).toEqual(created);
  await page.getByRole('button', { name: 'Notes 1' }).click();
  const notes = page.getByRole('complementary', { name: 'Reasoning notes' });
  await expect(notes).toContainText(reasoning);
  const revised = 'Keep the widget compatible with the response schema.';
  await agent.cli('update-annotation', rootId, annotationId, '--color', 'sky', '--reasoning', revised);
  await expect(notes).toContainText(revised);
  await expect(page.locator('[data-highlight][data-highlight-color="sky"]')).toHaveText(quote);
  expect(await agent.json('read_annotation', { rootId, annotationId })).toMatchObject({
    annotation: { id: annotationId, reasoning: revised, quote, color: 'sky' },
  });
  const other = await agent.cli<NoteResult>(
    'create-annotation',
    rootId,
    '--quote',
    'lookup_order',
    '--reasoning',
    'Use the current record.',
  );
  expect(await agent.json('list_annotations', { rootId })).toMatchObject({
    annotations: [{ id: annotationId }, other.annotation],
  });
  await agent.call('update_annotation', {
    rootId,
    annotationId: other.annotation.id,
    quote: '{{customer_message}}',
    reasoning: 'Use the supplied text.',
  });
  await expect(editor).toHaveValue(ORDER_STATUS_SOURCE);
  await page.reload();
  await page.getByTestId('prompt-root-order-status').click();
  await expect(page.getByRole('button', { name: 'Notes 2' })).toBeVisible();
  expect(await agent.cli('annotations', rootId)).toMatchObject({
    annotations: [
      { id: annotationId, reasoning: revised },
      { id: other.annotation.id, quote: '{{customer_message}}', reasoning: 'Use the supplied text.' },
    ],
  });
  await agent.call('delete_annotation', { rootId, annotationId: other.annotation.id });
  expect(await agent.cli('delete-annotation', rootId, annotationId)).toMatchObject({ deleted: annotationId });
  expect(await agent.json('list_annotations', { rootId })).toMatchObject({ annotations: [] });
  await expect(page.locator('[data-highlight]')).toHaveCount(0);
  expect(await agent.call('read_document', { rootId })).toBe(ORDER_STATUS_SOURCE);
});

test('annotation commands reject ambiguous quotes and preserve local drafts', async ({ page, agent }) => {
  await agent.call('open_document', { rootId });
  const editor = page.getByRole('textbox', { name: 'Prompt markdown' });
  await expect(editor).toHaveValue(ORDER_STATUS_SOURCE);
  await expect(agent.call('create_annotation', { rootId, quote: 'one', reasoning })).rejects.toThrow(
    /more than once.*invalid_input/,
  );
  const start = ORDER_STATUS_SOURCE.lastIndexOf('one');
  const { annotation } = await agent.json<NoteResult>('create_annotation', { rootId, quote: 'one', reasoning, start });
  expect(annotation.start).toBe(start);
  await editor.fill('Local work');
  await expect(agent.call('delete_annotation', { rootId, annotationId: annotation.id })).rejects.toThrow(
    /draft.*command_failed/,
  );
  await expect(editor).toHaveValue('Local work');
  await page.getByRole('button', { name: 'Apply changes' }).click();
  const read = await agent.json<NoteResult>('read_annotation', { rootId, annotationId: annotation.id });
  expect(read.annotation).toMatchObject({ attached: false, reasoning });
  const restored = await agent.cli<NoteResult>('update-annotation', rootId, annotation.id, '--quote', 'Local work');
  expect(restored.annotation).toMatchObject({ attached: true, start: 0, reasoning });
});

test('remote clients respect an unfinished note and can read it once applied', async ({ page, agent }) => {
  await agent.call('open_document', { rootId });
  const editor = page.getByRole('textbox', { name: 'Prompt markdown' });
  await expect(editor).toHaveValue(ORDER_STATUS_SOURCE);
  await editor.focus();
  await editor.evaluate((field: HTMLTextAreaElement, quote) => {
    const start = field.value.indexOf(quote);
    field.setSelectionRange(start, start + quote.length);
  }, quote);
  await page.getByRole('button', { name: 'Annotate', exact: true }).click();
  const field = page.getByRole('textbox', { name: 'Reasoning' });
  await field.fill(reasoning);
  await expect(agent.call('create_annotation', { rootId, quote, reasoning: 'Concurrent edit' })).rejects.toThrow(
    /open edit/,
  );
  await expect(field).toHaveValue(reasoning);
  await page.getByRole('button', { name: 'Add note' }).click();
  expect(await agent.json('list_annotations', { rootId })).toMatchObject({ annotations: [] });
  await page.getByRole('button', { name: 'Apply changes' }).click();
  expect(await agent.cli('annotations', rootId)).toMatchObject({ annotations: [{ quote, reasoning, attached: true }] });
});

test('applied review comments notify subscribed agents and CLI callers until resolved', async ({ page, agent }) => {
  await agent.call('open_document', { rootId });
  const editor = page.getByRole('textbox', { name: 'Prompt markdown' });
  await expect(editor).toHaveValue(ORDER_STATUS_SOURCE);
  const { resources } = await agent.client.listResources();
  const uri = resources.find((r) => r.name === 'reviews')!.uri;
  let notices = 0;
  agent.client.setNotificationHandler(ResourceUpdatedNotificationSchema, ({ params }) => {
    if (params.uri === uri) notices++;
  });
  await agent.client.subscribeResource({ uri });
  const read = async () => {
    const item = (await agent.client.readResource({ uri })).contents[0];
    return JSON.parse(item && 'text' in item ? String(item.text) : 'null');
  };
  await editor.focus();
  await editor.evaluate((field: HTMLTextAreaElement, quote) => {
    const start = field.value.indexOf(quote);
    field.setSelectionRange(start, start + quote.length);
  }, quote);
  await page.getByRole('button', { name: 'Add comment', exact: true }).click();
  const feedback = 'Specify the required fields in the response.';
  await page.getByRole('textbox', { name: 'Review comment' }).fill(feedback);
  await page.getByRole('button', { name: 'Save comment' }).click();
  expect(await read()).toEqual({ comments: [] });
  const apply = page.getByRole('button', { name: 'Apply changes' });
  await apply.click();
  await expect.poll(() => notices).toBeGreaterThan(0);
  const queue = await read();
  expect(queue.comments).toMatchObject([
    { rootId, quote, review: 'open', reasoning: feedback, attached: true, sectionId: expect.stringMatching(/output/) },
  ]);
  const { id: annotationId } = queue.comments[0];
  expect(await agent.cli('reviews')).toEqual(queue);
  const report = await agent.cliOutput('sections', rootId);
  expect(JSON.parse(report.stdout)).toBeTruthy();
  expect(report.stderr).toMatch(/1 unresolved review comment.*order-status.*output/);
  expect(report.stderr).not.toContain(feedback);
  expect(await agent.json('list_targets')).toMatchObject([{ unresolvedComments: 1 }]);
  expect(await agent.json('list_documents')).toEqual(
    expect.arrayContaining([expect.objectContaining({ id: rootId, unresolvedComments: 1 })]),
  );
  const before = notices;
  await agent.call('update_annotation', { rootId, annotationId, review: 'resolved' });
  await expect.poll(() => notices).toBeGreaterThan(before);
  expect(await read()).toEqual({ comments: [] });
  expect((await agent.cliOutput('sections', rootId)).stderr).not.toMatch(/unresolved/);
  await agent.cli('update-annotation', rootId, annotationId, '--review', 'open');
  await expect.poll(read).toEqual(queue);
  await page.reload();
  await expect(editor).toHaveValue(ORDER_STATUS_SOURCE);
  expect(await agent.cli('reviews')).toEqual(queue);
  await expect(page.getByRole('article')).toContainText(feedback);
  await page.getByRole('article').getByRole('button', { name: 'Close', exact: true }).click();
  await apply.click();
  await expect.poll(read).toEqual({ comments: [] });
  expect(await agent.call('read_document', { rootId })).toBe(ORDER_STATUS_SOURCE);
});

test('graph section notes and review comments use document offsets and commit only on Apply', async ({
  page,
  agent,
}) => {
  await agent.call('open_document', { rootId });
  const unrelated = await agent.json<NoteResult>('create_annotation', {
    rootId,
    quote: 'lookup_order',
    reasoning: 'Use the current record.',
  });
  await page.getByRole('button', { name: 'Graph', exact: true }).click();
  const output = page.locator('.react-flow__node[data-id="section:output"]');
  const card = output.getByTestId('fragment-node');
  const count = output.getByTestId('fragment-node-comment-count');
  await output.click({ position: { x: 8, y: 8 } });
  await expect(page.getByTestId('fragment-node-comment-count')).toHaveCount(0);
  const previews = page.getByRole('region', { name: 'Section notes' });
  await expect(previews).toHaveCount(0);
  const edit = page.getByTestId('prompt-studio-inspector').getByRole('button', { name: 'Edit section' });
  await edit.click();
  const dialog = page.getByTestId('fragment-edit-dialog');
  const field = dialog.getByRole('textbox', { name: /output markdown/i });
  const button = (name: string) => dialog.getByRole('button', { name, exact: true });
  const toolbar = dialog.getByRole('group', { name: 'Composing tools' });
  await expect(toolbar.getByRole('button')).toHaveText(
    ['Line numbers', 'Annotate', 'Add comment', 'Notes', 'Raw', 'Rendered'],
    { useInnerText: false },
  );
  for (const shortcut of ['Alt+j', 'Alt+n', 'Alt+w']) {
    await field.press(shortcut);
    await expect(field).toBeFocused();
  }
  async function select(passage: string) {
    await field.focus();
    await field.evaluate((input: HTMLTextAreaElement, value) => {
      const start = input.value.indexOf(value);
      input.setSelectionRange(start, start + value.length);
    }, passage);
  }
  await select(quote);
  await button('Annotate').click();
  await page.getByRole('textbox', { name: 'Reasoning', exact: true }).fill(reasoning);
  await page.getByRole('button', { name: 'Add note', exact: true }).click();
  await expect(button('Notes 1')).toBeVisible();

  const feedback = 'Specify the required fields.';
  await select('JSON');
  await button('Add comment').click();
  await page.getByRole('textbox', { name: 'Review comment' }).fill(feedback);
  await page.getByRole('button', { name: 'Save comment' }).click();
  await expect(button('Notes 2')).toBeVisible();
  await button('Rendered').click();
  await expect(dialog.getByTestId('fragment-edit-dialog-rendered')).toContainText(quote);
  await button('Raw').click();
  await expect(button('Notes 2')).toBeVisible();
  await expect(dialog.locator('[data-highlight]').first()).toBeVisible();
  const list = () => agent.json<{ annotations: NoteResult['annotation'][] }>('list_annotations', { rootId });
  expect((await list()).annotations).toEqual([unrelated.annotation]);
  await button('Apply').click();
  await expect(dialog).toBeHidden();
  const applied = (await list()).annotations;
  expect(applied).toHaveLength(3);
  expect(applied).toEqual(
    expect.arrayContaining([
      unrelated.annotation,
      expect.objectContaining({ quote, reasoning, start: ORDER_STATUS_SOURCE.indexOf(quote), attached: true }),
      expect.objectContaining({
        quote: 'JSON',
        reasoning: feedback,
        review: 'open',
        start: ORDER_STATUS_SOURCE.indexOf('JSON'),
        attached: true,
      }),
    ]),
  );

  await expect(previews.getByRole('listitem')).toHaveCount(2);
  await expect(previews.getByText(quote)).toBeVisible();
  await expect(previews.getByText(reasoning)).toBeVisible();
  await expect(previews.getByText('Open comment')).toBeVisible();
  await expect(previews.getByText(feedback)).toBeVisible();
  await expect(previews).not.toContainText(unrelated.annotation.reasoning);

  // Two notes on Output and one on Tools, but only one open review comment.
  await expect(page.getByTestId('fragment-node-comment-count')).toHaveCount(1);
  await expect(count).toBeVisible();
  await expect(count).toHaveText(/\b1\b/);
  await page.getByRole('button', { name: 'Collapse all sections', exact: true }).click();
  await expect(card).toHaveAttribute('data-collapsed', 'true');
  await expect(count).toBeVisible();
  await expect(count).toHaveText(/\b1\b/);
  await page.getByRole('button', { name: 'Expand all sections', exact: true }).click();
  await expect(card).toHaveAttribute('data-collapsed', 'false');
  await expect(count).toBeVisible();
  await expect(count).toHaveText(/\b1\b/);

  await edit.click();
  await button('Notes 2').click();
  await expect(dialog.getByText(reasoning)).toBeVisible();
  await expect(dialog.getByText(feedback)).toBeVisible();
  await expect(dialog.getByText(unrelated.annotation.reasoning)).toHaveCount(0);
  await dialog.getByRole('article').getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog.getByText(feedback)).toHaveCount(0);
  await button('Cancel').click();
  await expect(dialog).toBeHidden();
  await expect(count).toBeVisible();
  await expect(count).toHaveText(/\b1\b/);
  expect((await list()).annotations).toEqual(applied);
  expect(await agent.call('read_document', { rootId })).toBe(ORDER_STATUS_SOURCE);

  await edit.click();
  const prefix = 'For every order, ';
  await field.fill(prefix + (await field.inputValue()));
  await button('Apply').click();
  await expect(dialog).toBeHidden();
  expect((await list()).annotations).toEqual([
    unrelated.annotation,
    ...applied.slice(1).map((note) => ({ ...note, start: note.start! + prefix.length })),
  ]);
  await expect(count).toHaveText(/\b1\b/);

  await edit.click();
  await button('Notes 2').click();
  await dialog.getByRole('article').getByRole('button', { name: 'Close', exact: true }).click();
  await button('Apply').click();
  await expect(dialog).toBeHidden();
  await expect(card).toBeVisible();
  await expect(count).toHaveCount(0);
  await expect(previews.getByRole('listitem')).toHaveCount(1);
  await expect(previews).not.toContainText(feedback);
  await page.getByRole('button', { name: 'Back to graph' }).click();
  await page.locator('.react-flow__node[data-id="section:tools"]').click({ position: { x: 8, y: 8 } });
  await expect(previews).toContainText(unrelated.annotation.reasoning);
  await expect(previews).not.toContainText(reasoning);
  expect((await list()).annotations).toEqual([
    unrelated.annotation,
    expect.objectContaining({ reasoning, quote, attached: true }),
  ]);
});

test('agent checks preserve staged feedback and section edits wait for the person to apply it', async ({
  page,
  agent,
}) => {
  await agent.call('open_document', { rootId });
  const editor = page.getByRole('textbox', { name: 'Prompt markdown' });
  await expect(editor).toHaveValue(ORDER_STATUS_SOURCE);
  await editor.focus();
  await editor.evaluate((field: HTMLTextAreaElement, passage) => {
    const start = field.value.indexOf(passage);
    field.setSelectionRange(start, start + passage.length);
  }, quote);
  await page.getByRole('button', { name: 'Add comment', exact: true }).click();
  const feedback = 'Please document the output fields.';
  const comment = page.getByRole('textbox', { name: 'Review comment' });
  await comment.fill(feedback);
  await page.reload();
  await expect(comment).toHaveValue(feedback);
  await expect.poll(() => agent.json('list_targets')).toMatchObject([{ ready: true, documentId: rootId }]);

  const prompts: string[] = [];
  page.on('dialog', async (dialog) => {
    if (dialog.type() === 'beforeunload') return dialog.accept();
    prompts.push(dialog.message());
    await dialog.dismiss();
  });
  const edit = () => agent.call('edit_section', { rootId, sectionId: 'output', body: 'Return the status only.' });
  await expect(edit()).rejects.toThrow(/finish|apply|draft|edit/i);
  await expect(comment).toHaveValue(feedback);
  await page.getByRole('button', { name: 'Save comment' }).click();

  const apply = page.getByRole('button', { name: 'Apply changes' });
  await expect(apply).toBeEnabled();
  await page.reload();
  await expect(apply).toBeEnabled();
  await expect.poll(() => agent.json('list_targets')).toMatchObject([{ ready: true, documentId: rootId }]);
  expect(await agent.json('run_checks', { rootId })).toMatchObject({ rootId, findings: expect.any(Array) });
  await expect(edit()).rejects.toThrow(/finish|apply|draft|edit/i);
  expect(prompts).toEqual([]);
  await expect(editor).toHaveValue(ORDER_STATUS_SOURCE);
  await expect(apply).toBeEnabled();
  expect(await agent.json('list_annotations', { rootId })).toMatchObject({ annotations: [] });

  await apply.click();
  expect(await agent.json('list_annotations', { rootId })).toMatchObject({
    annotations: [{ quote, reasoning: feedback, review: 'open', attached: true }],
  });
  expect(await agent.call('read_document', { rootId })).toBe(ORDER_STATUS_SOURCE);
});

test('agent edits resolve highlighted reviews with a durable thread visible through MCP, CLI and Notes', async ({
  page,
  agent,
}) => {
  await agent.call('open_document', { rootId });
  const {
    annotation: { id: annotationId },
  } = await agent.json<NoteResult>('create_annotation', { rootId, quote, review: 'open', reasoning });
  const updated = 'Return the order status as JSON.';
  await agent.call('edit_section', { rootId, sectionId: 'output', body: updated });
  const reply = { before: quote, after: updated, createdAt: expect.any(String) };
  expect(await agent.cli('annotation', rootId, annotationId)).toMatchObject({
    annotation: { review: 'resolved', reasoning, attached: true, quote: updated, replies: [reply] },
  });
  expect(await agent.cli('reviews')).toEqual({ comments: [] });
  await page.reload();
  await page.getByRole('button', { name: 'Notes 1' }).click();
  await expect(page.getByText('Resolved comment', { exact: true })).toBeVisible();
  const thread = page.getByRole('list', { name: 'Agent replies' });
  await expect(thread).toContainText(quote);
  await expect(thread).toContainText(updated);
  await agent.cli('update-annotation', rootId, annotationId, '--review', 'open');
  const next = 'Report the order status as JSON.';
  await agent.call('edit_document', { rootId, text: ORDER_STATUS_SOURCE.replace(quote, next) });
  expect(await agent.json('read_annotation', { rootId, annotationId })).toMatchObject({
    annotation: { review: 'resolved', reasoning, quote: next, replies: [reply, { before: updated, after: next }] },
  });
  await expect(thread.getByText('Changes report')).toHaveCount(2);
});

test('highlight popovers show the changes report and stage closure in Write and the section editor', async ({
  page,
  agent,
}) => {
  await agent.call('open_document', { rootId });
  await agent.call('create_annotation', { rootId, quote, review: 'open', reasoning });
  const body = 'Return the status as JSON.';
  await agent.call('edit_section', { rootId, sectionId: 'output', body });
  const popup = page.getByRole('group', { name: 'Highlighted comments' });
  async function closeFromHighlight(selector: string) {
    const mark = page.locator(selector).first();
    await mark.scrollIntoViewIfNeeded();
    const box = (await mark.boundingBox())!;
    await page.mouse.move(box.x + 4, box.y + 6);
    await expect(popup).toBeInViewport({ ratio: 0.99 });
    await expect(popup).toContainText(reasoning);
    await expect(popup).toContainText('Changes report');
    await expect(popup).toContainText(quote);
    await expect(popup).toContainText(body);
    const close = popup.getByRole('button', { name: 'Close', exact: true });
    const rect = (await close.boundingBox())!;
    await page.mouse.move(rect.x + 10, rect.y + 10, { steps: 10 });
    await close.click();
    await expect(popup).toHaveCount(0);
    await expect(mark).toHaveCount(0);
  }
  await closeFromHighlight('[data-highlight]');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Discard draft' }).click();
  await page.getByRole('button', { name: 'Graph', exact: true }).click();
  await page.locator('.react-flow__node[data-id="section:output"]').click({ position: { x: 8, y: 8 } });
  await page.getByTestId('prompt-studio-inspector').getByRole('button', { name: 'Edit section' }).click();
  const dialog = page.getByTestId('fragment-edit-dialog');
  await expect(dialog.getByRole('textbox')).toBeVisible();
  await closeFromHighlight('[data-testid="fragment-edit-dialog"] [data-highlight]');
  await dialog.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => agent.json('list_annotations', { rootId })).toMatchObject({ annotations: [] });
  expect(await agent.call('read_document', { rootId })).toContain(body);
});
