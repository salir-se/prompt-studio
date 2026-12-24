import { readFile } from 'node:fs/promises';
import orderStatus from '../../examples/order-status/prompts/order-status.design.json' with { type: 'json' };
import { expect, test } from './helpers/mcp-studio-fixture';

const ORDER_REPLY = {
  kind: 'json',
  description: 'The order status reply.',
  jsonSchema: {
    type: 'object',
    required: ['order_id', 'status'],
    properties: { order_id: { type: 'string' }, status: { type: 'string', enum: ['shipped', 'pending', 'unknown'] } },
    additionalProperties: false,
  },
  examples: [{ order_id: '1042', status: 'shipped' }],
};

test('edits a nested shipment field on the schema canvas and saves the same contract through Design', async ({
  page,
  agent,
}) => {
  // Given a reply with an array of shipments and a field-specific extension.
  const doc = { rootId: 'order-status' };
  const output = {
    kind: 'json',
    description: 'Shipments for this order.',
    jsonSchema: {
      type: 'object',
      required: ['shipments'],
      properties: {
        shipments: {
          type: 'array',
          items: {
            type: 'object',
            properties: { tracking: { type: 'string', minLength: 1, 'x-source': 'carrier' } },
          },
        },
      },
    },
    examples: [{ shipments: [{ tracking: 'T42' }] }],
  };
  await agent.call('open_document', doc);
  await agent.call('set_design', { ...doc, output });
  const panel = page.getByRole('complementary', { name: 'Prompt design', exact: true });
  const editor = panel.getByRole('region', { name: 'Output schema editor' });
  await editor.getByRole('button', { name: 'Canvas', exact: true }).click();
  const canvas = editor.getByRole('region', { name: 'Schema canvas' });
  const root = canvas.getByRole('button', { name: 'Select Root', exact: true });
  const tracking = canvas.getByRole('button', { name: 'Edit tracking', exact: true });
  await expect(root).toBeVisible();
  await editor.getByRole('button', { name: 'Expand canvas' }).click();
  await editor.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await editor.getByRole('button', { name: 'Fit schema', exact: true }).click();
  await root.dragTo(root, { sourcePosition: { x: 20, y: 10 }, targetPosition: { x: 40, y: 30 } });
  await canvas.getByRole('button', { name: 'Auto arrange', exact: true }).click();

  // When the author follows the array into its items, the inspector edits the nested field.
  await canvas.getByRole('button', { name: 'Edit shipments', exact: true }).click();
  const type = editor.getByRole('combobox', { name: 'Type', exact: true });
  await expect(type).toHaveValue('array');
  await canvas.getByRole('button', { name: 'Edit array items', exact: true }).click();
  await expect(type).toHaveValue('object');
  await tracking.click();
  await expect(editor.getByLabel('Field name', { exact: true })).toHaveValue('tracking');
  await editor.getByLabel('Min length').fill('4');
  await expect(editor).toContainText('0 of 1 pass');
  await editor.getByLabel('Min length').fill('3');
  await expect(editor).toContainText('1 of 1 pass');
  await editor.getByRole('button', { name: 'Restore canvas' }).click();

  // On a phone, Fit brings the entire branch into view and Escape restores the edited draft.
  const desktop = page.viewportSize()!;
  await editor.getByRole('button', { name: 'Expand canvas' }).click();
  await page.setViewportSize({ width: 375, height: 800 });
  await editor.getByRole('button', { name: 'Fit schema', exact: true }).click();
  // Scaled card edges have fractional pixel positions in Chromium.
  await expect(root).toBeInViewport({ ratio: 0.99 });
  await expect(tracking).toBeInViewport({ ratio: 0.99 });
  await expect(editor.getByRole('button', { name: 'Restore canvas' })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(editor.getByRole('button', { name: 'Expand canvas' })).toBeVisible();
  await expect(editor.getByLabel('Min length')).toHaveValue('3');
  await page.setViewportSize(desktop);

  // Then JSON and the saved MCP contract show just that change, with no layout or zoom metadata.
  const expected = structuredClone(output);
  expected.jsonSchema.properties.shipments.items.properties.tracking.minLength = 3;
  await editor.getByRole('button', { name: 'JSON', exact: true }).click();
  expect(JSON.parse(await editor.getByLabel('Output JSON schema').inputValue())).toEqual(expected.jsonSchema);
  await panel.getByRole('button', { name: 'Save prompt design' }).click();
  await expect(panel.getByText('Prompt design saved and ready.')).toBeVisible();
  const saved = await agent.json<{ output: typeof output }>('get_design', doc);
  expect(saved.output).toEqual(expected);
});

test('infers and exports a draft schema without replacing the contract examples', async ({ page, agent }) => {
  // Given a saved output contract whose status enum is too restrictive for a new example.
  const doc = { rootId: 'order-status' };
  await agent.call('open_document', doc);
  await agent.call('set_design', { ...doc, output: ORDER_REPLY });
  const panel = page.getByRole('complementary', { name: 'Prompt design', exact: true });
  const editor = panel.getByRole('region', { name: 'Output schema editor' });
  const save = panel.getByRole('button', { name: 'Save prompt design' });
  const sample = JSON.stringify({ order_id: 'sample-2081', status: 'delayed' });

  // When the author previews the inferred schema, the design cannot be saved mid-review.
  await editor.getByRole('button', { name: 'Infer from sample', exact: true }).click();
  await editor.getByRole('textbox', { name: 'JSON sample', exact: true }).fill(sample);
  await editor.getByRole('button', { name: 'Preview schema', exact: true }).click();
  await expect(save).toBeDisabled();
  await editor.getByRole('button', { name: 'Apply schema', exact: true }).click();
  await expect(editor).toContainText('1 of 1 pass');

  // Then the download contains the draft schema alone, without any values from the sample.
  const pending = page.waitForEvent('download');
  await editor.getByRole('button', { name: 'Export schema', exact: true }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/\.json$/);
  const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(exported).toEqual({
    type: 'object',
    properties: { order_id: { type: 'string' }, status: { type: 'string' } },
    required: ['order_id', 'status'],
  });
  await save.click();
  await expect(panel.getByText('Prompt design saved and ready.')).toBeVisible();
  const saved = await agent.json<{ output: typeof ORDER_REPLY }>('get_design', doc);
  expect(saved.output).toEqual({ ...ORDER_REPLY, jsonSchema: exported });
  expect(await agent.json('verify_sample', { ...doc, sample })).toMatchObject({ valid: true });
});

/**
 * Outcome test (roadmap #7): an AI agent records the order-status prompt's design through MCP — a JSON output
 * contract, a sample check, and a workflow pattern for one section — and the person sees each change in the Design
 * panel of the open tab. An invalid contract is refused with the validator's messages and nothing is saved.
 */
test('an agent sets the JSON reply contract and a section workflow; the Design panel shows both', async ({
  page,
  agent,
}) => {
  // Given: the agent opens the order-status prompt and reads its design
  await agent.call('open_document', { rootId: 'order-status' });
  const initial = await agent.json<{ output: { kind: string }; readiness: string[] }>('get_design', {
    rootId: 'order-status',
  });
  expect(initial.output.kind).toBe('freeform');

  // When: the agent sets the prompt's output to the JSON reply contract
  const saved = await agent.json<{ version: number }>('set_design', { rootId: 'order-status', output: ORDER_REPLY });

  // Then: the Design panel opens on the whole prompt with the structured JSON output and its schema
  const panel = page.getByRole('complementary', { name: 'Prompt design', exact: true });
  await expect(panel.getByRole('heading', { name: 'Prompt design', exact: true })).toBeVisible();
  await expect(panel.getByLabel('Output', { exact: true })).toHaveValue('json');
  await panel
    .getByRole('region', { name: 'Output schema editor' })
    .getByRole('button', { name: 'JSON', exact: true })
    .click();
  await expect(panel.getByLabel('Output JSON schema', { exact: true })).toHaveValue(/"order_id"/);
  expect(saved.version).toBeGreaterThan(0);

  // When: the agent checks a model reply that matches and one that does not
  const good = await agent.json<{ valid: boolean }>('verify_sample', {
    rootId: 'order-status',
    sample: '{"order_id": "1042", "status": "shipped"}',
  });
  const bad = await agent.json<{ valid: boolean; errors: string[] }>('verify_sample', {
    rootId: 'order-status',
    sample: '{"order_id": "1042", "status": "lost"}',
  });

  // Then: the first matches the contract and the second names the schema error
  expect(good.valid).toBe(true);
  expect(bad.valid).toBe(false);
  expect(bad.errors.join(' ')).toMatch(/status/);

  // When: the agent tries a contract whose example breaks its own schema
  await expect(
    agent.call('set_design', { rootId: 'order-status', output: { ...ORDER_REPLY, examples: [{ order_id: 7 }] } }),
  ).rejects.toThrow(/Output example 1:[\s\S]*\(invalid_input\)/);

  // Then: nothing was saved — the stored contract still has the valid example
  const after = await agent.json<{ output: { examples: unknown[] } }>('get_design', { rootId: 'order-status' });
  expect(after.output.examples).toEqual(ORDER_REPLY.examples);

  // When: the agent applies the "Agent with tools" pattern to the tools section
  const patterns = await agent.json<{ id: string; name: string }[]>('list_workflow_patterns');
  expect(patterns.map((pattern) => pattern.id)).toContain('tools');
  await agent.call('apply_workflow_pattern', { rootId: 'order-status', sectionId: 'tools', patternId: 'tools' });

  // Then: the Design panel shows that section's sub-prompt design with the pattern's Mermaid workflow
  await expect(panel.getByRole('heading', { name: 'Sub-prompt design', exact: true })).toBeVisible();
  await expect(panel.getByText('order-status.tools', { exact: true })).toBeVisible();
  await expect(panel.getByLabel('Sub-prompt workflow Mermaid', { exact: true })).toHaveValue(/Tool needed\?/);
  const section = await agent.json<{ workflow: string }>('get_design', { rootId: 'order-status', sectionId: 'tools' });
  expect(section.workflow).toContain('Decision{Tool needed?}');
});

test('editing both schemas in Design checks examples and preserves unrelated rules on save', async ({
  page,
  agent,
}) => {
  // Given the published contracts, including the reply example with a null order ID.
  const doc = { rootId: 'order-status' };
  const { input, output } = orderStatus.design;
  await agent.call('open_document', doc);
  await agent.call('set_design', { ...doc, input, output });
  const panel = page.getByRole('complementary', { name: 'Prompt design', exact: true });
  const request = panel.getByRole('region', { name: 'Input schema editor' });
  const reply = panel.getByRole('region', { name: 'Output schema editor' });
  await expect(request).toContainText('1 of 1 pass');
  await expect(reply).toContainText('3 of 3 pass');

  // When the input limit is shorter than the company name, only the request fails.
  await request.getByRole('button', { name: 'Edit company_name' }).click();
  await request.getByLabel('Max length').fill('5');
  await expect(request).toContainText('0 of 1 pass');
  await expect(reply).toContainText('3 of 3 pass');

  // When the author fixes the input and disallows null on the output.
  await request.getByLabel('Max length').fill('80');
  await reply.getByRole('button', { name: 'Edit order_id' }).click();
  await reply.getByLabel('Allow null').uncheck();

  // Then only the missing-ID example fails, even if the key becomes optional.
  await expect(request).toContainText('1 of 1 pass');
  await expect(reply).toContainText('2 of 3 pass');
  await expect(panel.getByLabel('Readiness')).toContainText('Output example 2');
  await reply.getByLabel('Required', { exact: true }).uncheck();
  await expect(reply).toContainText('2 of 3 pass');

  // When null is allowed again, the draft is ready to save.
  await reply.getByLabel('Allow null').check();
  await expect(reply).toContainText('3 of 3 pass');
  await panel.getByRole('button', { name: 'Save prompt design' }).click();
  await expect(panel.getByText('Prompt design saved and ready.')).toBeVisible();

  // Then an agent sees exactly the two edits and every original example in the saved design.
  const saved = await agent.json<Pick<typeof orderStatus.design, 'input' | 'output'>>('get_design', doc);
  const expected = structuredClone({ input, output });
  expected.input.jsonSchema.properties.company_name.maxLength = 80;
  expected.output.jsonSchema.required = ['reply', 'next_action'];
  expect({ input: saved.input, output: saved.output }).toEqual(expected);
});
