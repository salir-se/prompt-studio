import { expect, test } from './helpers/mcp-studio-fixture';

test('Studio can edit and verify a separate copy of the skill served by MCP', async ({ page, agent }) => {
  const uri = 'skill://prompt-studio/SKILL.md';
  const { contents } = await agent.client.readResource({ uri });
  const markdown = contents[0].text;
  expect(typeof markdown).toBe('string');

  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await page.getByRole('button', { name: 'Preview example' }).click();
  await page.getByRole('button', { name: 'Import as new project' }).click();
  await page.getByTestId('prompt-root-prompt-studio').click();
  const doc = { rootId: 'prompt-studio' };
  await expect(page.getByRole('textbox', { name: 'Prompt markdown' })).toHaveValue(markdown as string);
  const { annotations } = await agent.json<{ annotations: { attached: boolean }[] }>('list_annotations', doc);
  expect(annotations.length).toBeGreaterThan(0);
  expect(annotations.every((note) => note.attached)).toBe(true);
  expect(await agent.json('run_checks', doc)).toMatchObject({ state: 'valid', findings: [] });

  const section = { ...doc, sectionId: 'prompt-studio/choose-the-target' };
  const { body } = await agent.json<{ body: string }>('read_section', section);
  await agent.call('edit_section', { ...section, body: body.replace('list_targets', 'find_tabs') });
  expect(await agent.json('run_checks', doc)).toMatchObject({
    findings: expect.arrayContaining([expect.objectContaining({ message: expect.stringContaining('list_targets') })]),
  });
  expect((await agent.client.readResource({ uri })).contents).toEqual(contents);
});

test('the published teaching examples work together and expose a missing tool instruction', async ({ page, agent }) => {
  const { contents } = await agent.client.readResource({ uri: 'skill://prompt-studio/SKILL.md' });
  const text = String(contents[0].text);
  // Exercise the arguments agents actually receive. Keep execution limited to this fixture and named tools.
  const examples = Array.from(text.matchAll(/^```json\n([\s\S]*?)\n```/gm), (match) => JSON.parse(match[1]));
  expect(examples).toHaveLength(4);
  const [insert, design, note, check] = examples;
  const doc = { rootId: 'order-status' };
  await agent.call('open_document', doc);
  expect(await agent.json('insert_section', insert)).toMatchObject({ inserted: 'examples' });
  const sections = await agent.json<{ sections: { id: string; variables: string[] }[] }>('list_sections', doc);
  expect(sections.sections.find((s) => s.id === 'tools')?.variables).toContain('customer_message');
  expect(sections.sections.map((s) => s.id)).toEqual(['role', 'tools', 'examples', 'output']);
  await agent.call('set_design', design);
  for (const sample of design.output.examples) {
    expect(await agent.json('verify_sample', { ...doc, sample: JSON.stringify(sample) })).toMatchObject({
      valid: true,
    });
  }
  expect(await agent.json('verify_sample', { ...doc, sample: '{"order_id":"1042","status":"lost"}' })).toMatchObject({
    valid: false,
    errors: expect.arrayContaining([expect.stringContaining('status')]),
  });
  const before = await agent.call('read_document', doc);
  expect(await agent.json('create_annotation', note)).toMatchObject({ annotation: { attached: true } });
  expect(await agent.call('read_document', doc)).toEqual(before);
  const { proposalId } = await agent.json<{ proposalId: string }>('propose_check', check);
  const proposal = page.getByRole('region', { name: 'Proposed checks' });
  await proposal.getByRole('button', { name: 'Accept proposal', exact: true }).click();
  await expect
    .poll(async () => (await agent.json<{ status: string }>('get_proposal_status', { proposalId })).status)
    .toBe('accepted');
  const tools = { ...doc, sectionId: 'tools' };
  const { body } = await agent.json<{ body: string }>('read_section', tools);
  const findings = async () =>
    (await agent.json<{ findings: { message: string }[] }>('run_checks', doc)).findings.filter((f) =>
      f.message.includes('lookup_order'),
    );
  expect(await findings()).toHaveLength(0);
  await agent.call('edit_section', { ...tools, body: body.replace('lookup_order', 'lookup_record') });
  expect(await findings()).toHaveLength(1);
  await agent.call('edit_section', { ...tools, body });
  expect(await findings()).toHaveLength(0);
});
