import { expect, test } from './helpers/mcp-studio-fixture';

test('review two cases before sharing and importing them in another project without a provider', async ({
  page,
  agent,
}) => {
  await agent.call('open_document', { rootId: 'order-status' });
  const origin = new URL(page.url()).origin;
  const token = await page.locator('meta[name="studio-token"]').getAttribute('content');
  const headers = { origin, 'x-studio-token': token! };
  const get = async (path: string) => (await page.request.get(origin + '/__studio/' + path, { headers })).json();
  const post = async (path: string, data: unknown) => {
    const response = await page.request.post(origin + '/__studio/' + path, { headers, data });
    expect(response.ok(), await response.text()).toBe(true);
    return response.json();
  };
  const { projectId, revision } = await get('prompt-repo');
  const suite = {
    id: 'greeting',
    name: 'Greetings',
    promptPath: 'prompts/order-status.md',
    cases: ['one', 'two'].map((id) => ({
      id,
      name: 'Case ' + id,
      inputs: { customer_message: 'Hi' },
      userMessage: 'Greet',
      expected: 'Hello',
      checks: { contains: ['Hello'] },
      tools: [
        {
          name: 'demo',
          mode: 'mock',
          mock: 'private mock',
          serverId: crypto.randomUUID(),
          toolName: 'demo',
          schemaHash: 'a'.repeat(64),
        },
      ],
    })),
  };
  await post('run/suites', { projectId, revision, suite });
  await page.keyboard.press('Alt+5');
  const panel = page.getByRole('tabpanel', { name: 'Test suites' });
  const transfer = panel
    .locator('details')
    .filter({ has: page.getByText('Share suites through Git', { exact: true }) });
  await panel.getByText('Share suites through Git').click();
  await transfer.getByText('Preview export').click();
  await expect(transfer.locator('pre')).toContainText('Case two');
  await expect(transfer.locator('pre')).not.toContainText('private mock');
  expect((await get('prompt-repo')).revision).toBe(revision);
  await transfer.getByText('Add to project').click();
  await expect(transfer.getByRole('status')).toContainText('Added to the project');
  const next = await get('prompt-repo');
  const saved = await post('prompt-repo/save', { projectId, revision: next.revision, message: 'Share cases' });
  const archive = await get(
    'prompt-repo/export?' + new URLSearchParams({ projectId, revision: String(saved.revision) }),
  );
  const copy = await post('prompt-repo/import', archive);
  expect(copy.projectId).not.toBe(projectId);
  await page.goto(origin + '/?fresh');
  await page.getByTestId('prompt-root-order-status').click();
  if (!(await panel.isVisible())) await page.keyboard.press('Alt+5');
  await panel.getByText('Share suites through Git').click();
  await transfer.getByText('Preview import').click();
  await expect(transfer.locator('pre')).toContainText('Case one');
  const selector = panel.getByLabel('Saved test suite');
  await expect(selector).toHaveValue('');
  await transfer.getByText('Import suite', { exact: true }).click();
  await expect(selector).toHaveValue('greeting');
  await expect(panel.getByText('Edit suite · 2 tests')).toBeVisible();
  await transfer.getByText('Preview import').click();
  await expect(transfer.getByRole('alert')).toContainText('already uses this ID');
  await expect(transfer.getByText('Import suite', { exact: true })).toBeDisabled();
});
