import { expect, ORDER_STATUS_SOURCE, test } from './helpers/mcp-studio-fixture';

test('link paragraph coverage in Verify, then read the same saved links in CLI and MCP', async ({ page, agent }) => {
  const rootId = 'order-status';
  await agent.call('open_document', { rootId });
  await agent.call('create_annotation', {
    rootId,
    quote: 'Reply with JSON.',
    reasoning: 'The client expects structured data.',
  });
  const verify = page.getByRole('complementary', { name: 'Verify', exact: true });
  for (const proposal of [
    { kind: 'criterion', statement: 'Return a valid JSON object.' },
    { kind: 'rule', rule: { kind: 'required-output-literal', literal: 'JSON' } },
  ]) {
    await agent.call('propose_check', { rootId, sectionId: 'output', ...proposal });
    const accept = verify.getByRole('button', { name: 'Accept proposal', exact: true });
    await accept.click();
    await expect(accept).toHaveCount(0);
  }
  await verify.getByText('Coverage & requirements', { exact: true }).click();
  await verify.getByText('Paragraph coverage', { exact: true }).click();
  const results = verify.getByRole('region', { name: 'Paragraph coverage results' });
  await results.locator('summary').filter({ hasText: 'Reply with JSON.' }).click();
  await results.getByLabel('Behavioral criterion').selectOption({ index: 1 });
  await results.getByRole('checkbox', { name: 'JSON' }).check();
  await results.getByRole('button', { name: 'Save link' }).click();
  await expect(results.locator('summary').filter({ hasText: 'Reply with JSON.' })).toContainText('· covered');
  await results.getByRole('button', { name: 'Show in source' }).click();
  const field = verify.getByRole('region', { name: 'Verification source' }).getByRole('textbox');
  await expect(field).toBeFocused();
  expect(
    await field.evaluate((input: HTMLTextAreaElement) => input.value.slice(input.selectionStart, input.selectionEnd)),
  ).toBe('Reply with JSON.');
  expect(await agent.call('read_document', { rootId })).toBe(ORDER_STATUS_SOURCE);
  await page.reload();
  await expect(verify.getByText('Coverage & requirements', { exact: true })).toBeVisible();
  await expect.poll(async () => agent.call('read_document', { rootId }).catch(() => null)).toBe(ORDER_STATUS_SOURCE);
  const saved = await agent.json<{ blockCoverage: { blocks: unknown[] } }>('list_checks', {
    rootId,
    blockCoverage: true,
  });
  expect(saved).toEqual(await agent.cli('checks', rootId, '--blocks'));
  expect(saved.blockCoverage.blocks).toHaveLength(3);
  expect(saved.blockCoverage.blocks[2]).toMatchObject({
    status: 'covered',
    annotations: [
      { criterion: { label: 'Return a valid JSON object.' }, checks: [{ literal: 'JSON', present: true }] },
    ],
  });
  expect(await agent.json('list_checks', { rootId })).not.toHaveProperty('blockCoverage');
});
