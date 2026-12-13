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
