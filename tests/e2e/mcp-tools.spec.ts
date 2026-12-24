import exampleProject from '../../examples/prompt-studio/.prompt-studio/project.json' with { type: 'json' };
import { readFile } from 'node:fs/promises';
import type { Locator } from '@playwright/test';
import { startMcpTestServer } from './helpers/startMcpTestServer';
import { expect, test } from './helpers/ui-contract-fixture';

async function discoverResearchTools(settings: Locator, url: string) {
  await settings.getByRole('tab', { name: 'MCP servers', exact: true }).click();
  await settings.getByLabel('Server name', { exact: true }).fill('Research MCP');
  await settings.getByLabel(/^MCP endpoint URL/).fill(url + '/mcp');
  await settings.getByLabel(/^Bearer token/).fill('local-mcp-only');
  await settings.getByRole('button', { name: 'Save server', exact: true }).click();
  await expect(settings.getByText('Research MCP', { exact: true })).toBeVisible();
  await settings.getByRole('button', { name: 'Discover tools', exact: true }).click();
  await expect(settings.getByText(/1 discovered tools/)).toBeVisible();
  await settings.getByRole('button', { name: 'Close', exact: true }).click();
}

test.use({ localModelRuns: true });

test('previews a schema file and saves an edited local copy of an MCP tool', async ({ page }) => {
  const fixture = await startMcpTestServer();
  try {
    // Given a tool copied from the server with a single required query field.
    await page.getByRole('button', { name: 'Help', exact: true }).click();
    await page.getByRole('menuitem', { name: 'App settings', exact: true }).click();
    await discoverResearchTools(page.getByRole('dialog', { name: 'App settings' }), fixture.url);
    await page.getByRole('button', { name: 'Tools', exact: true }).click();
    const tools = page.getByRole('complementary', { name: 'Project tools', exact: true });
    await tools.getByRole('button', { name: 'Browse MCP tools', exact: true }).click();
    await tools.getByRole('button', { name: 'Use lookup_company definition', exact: true }).click();
    const editor = tools.getByRole('region', { name: 'Input schema editor' });
    const save = tools.getByRole('button', { name: 'Save tool', exact: true });
    await expect(editor.getByRole('button', { name: 'Edit query', exact: true })).toBeVisible();
    const schema = {
      type: 'object',
      properties: { company: { type: 'string' } },
      required: ['company'],
      propertyNames: { minLength: 2 },
      additionalProperties: false,
    };
    const review = async () => {
      await editor.getByRole('button', { name: 'Import schema', exact: true }).click();
      await editor.getByLabel('Choose JSON file').setInputFiles({
        name: 'company.schema.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(schema)),
      });
      await expect(editor.getByRole('textbox', { name: 'Schema JSON', exact: true })).toHaveValue(/"company"/);
      await editor.getByRole('button', { name: 'Preview schema', exact: true }).click();
      await expect(save).toBeDisabled();
    };

    // When the author cancels a preview the original draft survives, and applying it enables further edits.
    await review();
    await editor.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(editor.getByRole('button', { name: 'Edit query', exact: true })).toBeVisible();
    await review();
    await editor.getByRole('button', { name: 'Apply schema', exact: true }).click();
    await editor.getByRole('button', { name: 'Canvas', exact: true }).click();
    const canvas = editor.getByRole('region', { name: 'Schema canvas' });
    await canvas.getByRole('button', { name: 'Edit company', exact: true }).click();
    await editor.getByLabel('Min length').fill('3');
    await save.click();
    await expect(tools.getByText('Saved to this project.', { exact: true })).toBeVisible();
    await expect(page.getByText('Saved on this computer', { exact: true })).toBeVisible();

    // Then the local definition persists with the unsupported keyword and the remote tool was never called.
    await page.reload();
    await tools.getByRole('button', { name: 'Edit lookup_company', exact: true }).click();
    await editor.getByRole('button', { name: 'JSON', exact: true }).click();
    const saved = await editor.getByRole('textbox', { name: 'Input JSON Schema', exact: true }).inputValue();
    expect(JSON.parse(saved)).toEqual({ ...schema, properties: { company: { type: 'string', minLength: 3 } } });
    expect(fixture.counts.toolCalls).toBe(0);
    expect(fixture.counts.modelCalls).toBe(0);
  } finally {
    await fixture.close();
  }
});

// Outcome: register/discover a real local MCP endpoint, import a schema, and consume mocked then real results through the built app.
test('authors and tests an MCP tool with explicit mock and real execution', async ({ page }) => {
  const fixture = await startMcpTestServer();
  try {
    await page.getByRole('button', { name: 'Help', exact: true }).click();
    await page.getByRole('menuitem', { name: 'App settings', exact: true }).click();
    const settings = page.getByRole('dialog', { name: 'App settings', exact: true });
    await settings.getByRole('tab', { name: 'Models & skills', exact: true }).click();
    await settings.getByRole('combobox', { name: 'Provider', exact: true }).selectOption('openai-compat');
    await settings.getByLabel('Model', { exact: true }).fill('local-tool-test');
    await settings.getByLabel(/^API base URL/).fill(fixture.url + '/v1');
    await settings.getByLabel(/^API key/).fill('local-fixture-only');
    await settings.getByRole('button', { name: 'Save settings & scan skills' }).click();
    await expect(settings.getByText('Settings saved. Skills were scanned from this folder.')).toBeVisible();
    await discoverResearchTools(settings, fixture.url);
    await page.getByRole('button', { name: 'Tools', exact: true }).click();
    const tools = page.getByRole('complementary', { name: 'Project tools', exact: true });
    await tools.getByRole('button', { name: 'Browse MCP tools', exact: true }).click();
    await tools.getByRole('button', { name: 'Use lookup_company definition', exact: true }).click();
    await expect(tools.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('lookup_company');
    await tools.getByRole('button', { name: 'Save tool', exact: true }).click();
    await expect(tools.getByText('Saved to this project.', { exact: true })).toBeVisible();
    await tools.getByRole('button', { name: 'Close', exact: true }).click();
    await page
      .getByRole('textbox', { name: 'Prompt markdown', exact: true })
      .fill('## Mission\nUse lookup_company to research Acme. Return the tool result.');
    await page.getByRole('button', { name: 'Apply changes', exact: true }).click();
    await expect(page.getByText('Saved on this computer', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    const run = page.getByRole('complementary', { name: 'Run and evaluate prompt', exact: true });
    await run.getByText('Tool responses · 0 selected', { exact: true }).click();
    const available = run.getByLabel('Available MCP tool');
    await available.selectOption({ label: 'Research MCP / lookup_company' });
    await run.getByRole('button', { name: 'Add tool', exact: true }).click();
    await expect(run.getByLabel('Execution mode')).toHaveValue('mock');
    await run.getByLabel(/^Mock response/).fill('{"company":"Mock Acme","source":"Predefined response"}');
    await run.getByRole('button', { name: 'Run prompt', exact: true }).click();
    await expect(run.getByRole('region', { name: 'Model output', exact: true })).toContainText('Mock Acme');
    expect(fixture.counts.toolCalls).toBe(0);
    await expect(run.getByText('MOCK', { exact: true })).toBeVisible();
    await run.getByLabel('Execution mode').selectOption('real');
    await run.getByRole('button', { name: 'Run prompt', exact: true }).click();
    await expect(run.getByRole('region', { name: 'Model output', exact: true })).toContainText('Local MCP fixture');
    await expect(run.getByText('REAL', { exact: true })).toBeVisible();
    expect(fixture.counts.toolCalls).toBe(1);
    expect(fixture.counts.modelCalls).toBe(4);
  } finally {
    await fixture.close();
  }
});

test('flags a discovered MCP name collision and links the project tool to its MCP definition', async ({ page }) => {
  const fixture = await startMcpTestServer();
  try {
    await page.setViewportSize({ width: 2560, height: 1100 });
    const tools = page.getByRole('complementary', { name: 'Project tools', exact: true });
    const name = tools.getByRole('textbox', { name: 'Name', exact: true });
    const save = tools.getByRole('button', { name: 'Save tool', exact: true });
    const localDescription = 'Find a company in our internal directory.';
    await page.getByRole('button', { name: 'New prompt', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Create a prompt' });
    await dialog.getByLabel('Prompt ID').fill('research');
    await dialog.getByLabel('Prompt title').fill('Research');
    await dialog.getByText('Inputs and tools', { exact: true }).click();
    await dialog.getByLabel('Tool', { exact: true }).fill('lookup_company');
    await dialog.getByLabel('Tool description').fill(localDescription);
    await dialog.getByRole('button', { name: 'Create prompt', exact: true }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole('textbox', { name: 'Prompt markdown' }).fill('## Mission\nUse lookup_company.');
    await page.getByRole('button', { name: 'Apply changes' }).click();
    await expect(page.getByText('Saved on this computer', { exact: true })).toBeVisible();
    await page.keyboard.press('Alt+2');
    const node = page.locator('.react-flow__node[data-id="tool:lookup_company"]');
    await expect(node).toBeVisible();

    await page.getByRole('button', { name: 'Help', exact: true }).click();
    await page.getByRole('menuitem', { name: 'App settings', exact: true }).click();
    await discoverResearchTools(page.getByRole('dialog', { name: 'App settings' }), fixture.url);
    await page.getByRole('button', { name: 'Tools', exact: true }).click();
    await expect(tools.getByText('1 tool name conflict with MCP')).toBeVisible();
    const local = tools.getByRole('listitem').filter({ hasText: localDescription });
    await expect(local).toContainText('Name conflict');
    await expect(local).toContainText('Research MCP / lookup_company');
    const catalog = tools.getByRole('region', { name: 'Import MCP tool' });
    await catalog.getByRole('button', { name: 'Browse MCP tools' }).click();
    await expect(catalog).toContainText('Name conflict');
    await catalog.getByRole('button', { name: 'Use lookup_company definition' }).click();
    await expect(name).toHaveValue('lookup_company_2');
    await name.fill('lookup_company');
    await expect(save).toBeDisabled();

    const discard = page.waitForEvent('dialog', { timeout: 5000 }).then(async (prompt) => {
      await prompt.dismiss();
      return prompt.message();
    });
    const [message] = await Promise.all([discard, node.click()]);
    expect(message).toContain('Discard unsaved changes in this panel?');
    await expect(name).toHaveValue('lookup_company');
    await expect(tools.getByRole('textbox', { name: 'Tool description', exact: true })).toHaveValue(
      /connected research service/,
    );
    await tools.getByRole('button', { name: 'Cancel edit' }).click();

    await expect(tools).toBeVisible();
    await node.click();
    await expect(tools).toBeHidden();
    const details = page.getByTestId('prompt-studio-inspector');
    await expect(details.getByText('MCP name conflict')).toBeVisible();
    await expect(details.getByText('Project definition')).toBeVisible();
    await expect(details.getByText(localDescription)).toBeVisible();
    const remote = details.locator('section').filter({ has: page.getByRole('heading', { name: /Research MCP/ }) });
    const remoteDescription = 'Look up a company using the connected research service.';
    await expect(remote.getByText(remoteDescription)).toBeVisible();
    await remote.getByText('Input schema').click();
    await expect(remote.getByText(/"query"/)).toBeVisible();

    const catalogResponse = page.waitForResponse('**/__studio/run/mcp-servers');
    await page.getByRole('button', { name: 'Tools', exact: true }).click();
    const { servers } = await (await catalogResponse).json();
    const server = servers.find((item: { name: string }) => item.name === 'Research MCP');
    expect(server.id).toBeTruthy();
    await local.getByRole('button', { name: 'Follow MCP', exact: true }).click();
    await tools.getByRole('button', { name: 'Confirm switch', exact: true }).click();
    const linked = tools
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: 'lookup_company', exact: true }) });
    await expect(linked).toContainText(remoteDescription);
    await expect(linked).toContainText('Research MCP');
    await expect(linked).not.toContainText(localDescription);
    await expect(tools).not.toContainText(/name conflict/i);
    await expect(page.getByText('Saved on this computer', { exact: true })).toBeVisible();

    // A linked tool exposes the current server schema for export but stays read-only.
    await expect(linked.getByRole('button', { name: 'Edit lookup_company' })).toHaveCount(0);
    await linked.getByText('Input schema', { exact: true }).click();
    const pendingSchema = page.waitForEvent('download');
    await linked.getByRole('button', { name: 'Export schema', exact: true }).click();
    const schemaDownload = await pendingSchema;
    expect(JSON.parse(await readFile(await schemaDownload.path(), 'utf8'))).toEqual({
      type: 'object',
      properties: { query: { type: 'string' } },
      required: ['query'],
    });

    const pendingDownload = page.waitForEvent('download');
    await tools.getByRole('button', { name: 'Export tools', exact: true }).click();
    const download = await pendingDownload;
    const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
    expect(exported.tools.filter((tool: { name: string }) => tool.name === 'lookup_company')).toEqual([
      { name: 'lookup_company', mcp: { serverId: server.id, toolName: 'lookup_company' } },
    ]);

    await tools.getByRole('button', { name: 'Close', exact: true }).click();
    await page.reload();
    await node.click();
    await expect(details).toContainText(remoteDescription);
    await expect(details).toContainText('Research MCP');
    await expect(details).not.toContainText(/name conflict/i);
    await expect(details).not.toContainText(localDescription);
    await details.getByText('Input schema', { exact: true }).click();
    await expect(details.getByText(/"query"/)).toBeVisible();
    expect(fixture.counts.toolCalls).toBe(0);
    expect(fixture.counts.modelCalls).toBe(0);
  } finally {
    await fixture.close();
  }
});

test('follows a batch of tools and preserves excluded definitions on refresh', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 950 });
  const server = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Prompt Studio',
    url: 'http://localhost:5274/mcp',
    credentialAvailable: false,
    tools: exampleProject.tools,
  };
  await page.route('**/__studio/run/mcp-servers', (route) => route.fulfill({ json: { servers: [server] } }));
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await page.getByRole('button', { name: 'Preview example' }).click();
  await page.getByRole('button', { name: 'Import as new project' }).click();
  await page.getByTestId('prompt-root-prompt-studio').click();
  const open = page.getByRole('button', { name: 'Tools', exact: true });
  await open.click();
  const panel = page.getByRole('complementary', { name: 'Project tools' });
  const row = panel
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name: 'list_documents', exact: true }) });
  const edit = row.getByRole('button', { name: 'Edit list_documents' });
  const follow = row.getByRole('button', { name: 'Follow MCP', exact: true });
  const remove = row.getByRole('button', { name: 'Delete list_documents' });
  await expect(follow).toBeVisible();
  expect((await follow.boundingBox())!.y).toBeCloseTo((await edit.boundingBox())!.y, 0);
  expect((await remove.boundingBox())!.x).toBeGreaterThan((await follow.boundingBox())!.x);
  await expect(remove.locator('svg')).toHaveCount(1);
  await expect(remove).toHaveText('');
  await panel.getByRole('button', { name: 'Follow MCP in bulk' }).click();
  const dialog = page.getByRole('dialog', { name: 'Follow MCP in bulk' });
  await expect(dialog.getByText('45 of 45 selected')).toBeVisible();
  await dialog.getByRole('checkbox', { name: 'Follow list_documents' }).uncheck();
  await dialog.getByRole('button', { name: 'Follow 44 tools' }).click();
  await expect(dialog).toBeHidden();
  await expect(panel.getByText('1 tool name conflict with MCP')).toBeVisible();
  await expect(panel.getByText(/Linked to MCP/)).toHaveCount(44);
  await expect(page.getByText('Saved on this computer', { exact: true })).toBeVisible();
  await page.reload();
  await expect(panel).toBeVisible();
  await expect(panel.getByText(/Linked to MCP/)).toHaveCount(44);
  await expect(follow).toBeVisible();
  await remove.click();
  await expect(row.getByRole('button', { name: 'Keep tool' })).toBeVisible();
});
