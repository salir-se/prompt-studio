import { expect, test } from './helpers/mcp-studio-fixture';

test('declare inert file effects without opening assets or creating additional prompts', async ({ page, agent }) => {
  const origin = new URL(page.url()).origin;
  const token = await page.locator('meta[name="studio-token"]').getAttribute('content');
  const headers = { origin, 'x-studio-token': token! };
  const files = {
    'prompts/main.md': 'Main',
    'skills/review/SKILL.md': 'Review copy',
    '.claude/settings.json': '{"value":"PRIVATE_FIXTURE_SETTING"}',
    'hooks/hooks.json': '{}',
    'hooks/start.sh': '# PRIVATE_FIXTURE_SCRIPT',
  };
  const imported = await page.request.post(origin + '/__studio/prompt-repo/import', {
    headers,
    data: {
      format: 'prompt-studio-project-files@1',
      name: 'Review workflow',
      files: Object.entries(files).map(([path, text]) => ({ path, base64: Buffer.from(text).toString('base64') })),
    },
  });
  expect(imported.ok(), await imported.text()).toBe(true);
  const reads: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/prompt-repo/file?')) reads.push(req.url());
  });
  await page.goto(origin);
  await page.getByRole('button', { name: 'Design loading sequence' }).click();
  const graph = page.getByRole('dialog', { name: 'Context graph' });
  const form = page.getByRole('dialog', { name: 'Add file effect' });
  await graph.getByRole('combobox', { name: 'Add first step' }).selectOption('main');
  async function add(
    path: string,
    kind: string,
    trigger: string,
    options: { agent?: string; run?: string; output?: string; missing?: boolean } = {},
  ) {
    await graph.getByRole('combobox', { name: 'Add step' }).selectOption(':effect');
    await form.getByLabel('Effect file').selectOption(options.missing ? ':custom' : path);
    if (options.missing) await form.getByLabel('Relative path').fill(path);
    await form.getByLabel('Effect type').selectOption(kind);
    await form.getByLabel('Profile', { exact: true }).fill('Review');
    await form.getByLabel('Trigger').fill(trigger);
    if (options.run) await form.getByLabel('Observed run ID').fill(options.run);
    if (options.output) await form.getByLabel('Result field').fill(options.output);
    if (options.agent) {
      await form.getByLabel('Target context').selectOption('agent');
      await form.getByLabel('Agent name').fill(options.agent);
    }
    if (options.missing) await form.getByLabel('Disabled in this profile').check();
    await form.getByRole('button', { name: 'Add to sequence' }).click();
    await expect(form).toHaveCount(0);
  }
  await add('.claude/settings.json', 'configuration', 'Startup');
  await add('hooks/hooks.json', 'discovery', 'Plugin enabled');
  await add('hooks/start.sh', 'execution', 'SessionStart', { run: 'run-5' });
  await add('hooks/start.sh', 'output', 'Hook completed', { output: 'summary' });
  await add('skills/review/SKILL.md', 'discovery', 'Startup');
  await add('skills/review/SKILL.md', 'metadata', 'Startup');
  await add('skills/review/SKILL.md', 'full-text', 'Invocation');
  await add('skills/review/SKILL.md', 'full-text', 'Preload', { agent: 'Editor' });
  await add('generated/memory.md', 'full-text', 'Startup', { missing: true });
  await graph.getByRole('combobox', { name: 'Add entry point' }).selectOption('review');
  const picker = graph.getByRole('combobox', { name: 'Focus on sequence' });
  await picker.selectOption('review');
  await add('hooks/start.sh', 'execution', 'Separate entry');
  await expect(graph.getByRole('button', { name: 'Host · 1' })).toBeVisible();
  await graph.getByRole('button', { name: 'Host · 1' }).click();
  await expect(graph).toContainText('Separate entry');
  await picker.selectOption('main');
  await expect(graph.getByRole('button', { name: 'Host · 4' })).toBeVisible();
  await expect(graph).not.toContainText('Separate entry');
  await picker.selectOption('review');
  await graph.getByRole('button', { name: /Remove .*Separate entry from sequence/ }).click();
  await graph.getByRole('button', { name: 'Remove review from sequence' }).click();
  await graph.getByRole('button', { name: 'Save sequence' }).click();
  await expect(graph).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: 'Context graph' }).click();
  await expect(graph.getByText('Observed in run-5', { exact: false })).toBeVisible();
  await graph.getByRole('button', { name: 'Host · 4' }).click();
  await expect(graph.getByRole('listitem')).toHaveCount(4);
  await expect(graph).toContainText('Configuration');
  await expect(graph).toContainText('Review · SessionStart');
  await graph.getByRole('button', { name: 'Parent · 3' }).click();
  await expect(graph).toContainText('Returned output · summary');
  await expect(graph).not.toContainText('Preload');
  await expect(graph).not.toContainText('PRIVATE_FIXTURE');
  await graph.getByRole('button', { name: 'Delegated · 1' }).click();
  await expect(graph).toContainText('Delegated · Editor');
  await graph.getByRole('button', { name: 'Disabled · 1' }).click();
  await expect(graph).toContainText('Disabled · No model text');
  await expect(graph).toContainText('Declared only');
  await graph.getByRole('button', { name: /Edit Full text/ }).click();
  const edit = page.getByRole('dialog', { name: 'Edit file effect' });
  await edit.getByLabel('Profile', { exact: true }).fill('Optional');
  await edit.getByRole('button', { name: 'Update step' }).click();
  await expect(graph).toContainText('Optional · Startup');
  await graph.getByRole('button', { name: 'Save sequence' }).click();
  await expect(graph).toHaveCount(0);
  expect(reads).toEqual([]);
  expect(await agent.call('read_document', { rootId: 'main' })).toBe('Main');
  expect(await agent.cli('call', 'listDocuments')).toHaveLength(2);
  await page.getByTestId('prompt-root-main').click();
  await page.getByRole('button', { name: 'Final prompt', exact: true }).click();
  await page.getByTestId('final-prompt-source-toggle').click();
  await expect(page.getByTestId('final-prompt-raw')).toHaveText('Main');
  const project = await (await page.request.get(origin + '/__studio/prompt-repo', { headers })).json();
  expect(Object.keys(project.definitions.contextGraph.effects)).toHaveLength(9);
  expect(JSON.stringify(project.definitions)).not.toContain('PRIVATE_FIXTURE');
});
