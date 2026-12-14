import { writeFile } from 'node:fs/promises';
import { expect, ORDER_STATUS_SOURCE, test } from './helpers/mcp-studio-fixture';

test('Write, Graph and MCP format JSON on apply and undo restores the exact source', async ({ page, agent }) => {
  const rootId = 'order-status';
  const read = () => agent.call('read_document', { rootId });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const compact = (status: string) => 'Reply with JSON.\n\n```json\n{"id":1042,"status":"' + status + '"}\n```';
  const expected = (status: string) =>
    ORDER_STATUS_SOURCE.replace(
      'Reply with JSON.',
      'Reply with JSON.\n\n```json\n{\n  "id": 1042,\n  "status": "' + status + '"\n}\n```',
    );

  await agent.call('open_document', { rootId });
  const editor = page.getByRole('textbox', { name: 'Prompt markdown' });
  const draft = ORDER_STATUS_SOURCE.replace('Reply with JSON.', compact('pending'));
  await editor.fill(draft);
  await expect(editor).toHaveValue(draft);
  await button('Apply changes').click();
  await expect(editor).toHaveValue(expected('pending'));
  await button('Undo').click();
  await expect(editor).toHaveValue(ORDER_STATUS_SOURCE);

  await button('Graph').click();
  await page.locator('.react-flow__node[data-id="section:output"]').click({ position: { x: 8, y: 8 } });
  await page.getByTestId('prompt-studio-inspector').getByRole('button', { name: 'Edit section' }).click();
  const dialog = page.getByTestId('fragment-edit-dialog');
  await dialog.getByRole('textbox', { name: /output markdown/i }).fill(compact('shipped'));
  await dialog.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(read).toBe(expected('shipped'));

  await agent.call('edit_section', { rootId, sectionId: 'output', body: compact('delivered') });
  await expect.poll(read).toBe(expected('delivered'));
  await button('Undo').click();
  await expect.poll(read).toBe(expected('shipped'));
  await button('Undo').click();
  await expect.poll(read).toBe(ORDER_STATUS_SOURCE);
});

test('CLI formatting preserves invalid examples and warns the reviewer', async ({ page, agent }) => {
  const rootId = 'order-status';
  await agent.call('open_document', { rootId });
  const file = test.info().outputPath('examples.md');
  const body = [
    '~~~yaml',
    'items: [one, two]',
    '~~~',
    '~~~js',
    'function f(x){return x+1;}',
    '~~~',
    '~~~json',
    '{"invalid":}',
    '~~~',
  ].join('\n');
  await writeFile(file, body);
  await agent.cli('edit-section', rootId, 'output', '--file', file);
  const applied = await agent.call('read_document', { rootId });
  expect(applied).toContain('items:\n  - one\n  - two');
  expect(applied).toContain('function f(x) {\n  return x + 1;\n}');
  expect(applied).toContain('~~~json\n{"invalid":}\n~~~');
  await expect(page.getByText(/Could not format json/i)).toBeVisible();
});
