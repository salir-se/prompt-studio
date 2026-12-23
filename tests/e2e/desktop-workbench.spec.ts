import { textContrast } from '../../src/release/browser-text-contrast';
import { expect, test } from './helpers/ui-contract-fixture';

test('Markdown preview colors code in both themes and keeps the original draft', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 1600 });
  const examples = [
    ['json', '{"active": true, "limit": 4}'],
    ['yaml', 'team: "Studio"'],
    ['toml', '[server]\nport = 8080 # local'],
    ['bash', 'export MODE="demo"\necho $MODE'],
    ['html', '<button id="a">OK</button>'],
    ['xml', '<item id="42"/>'],
    ['csv', 'id,name,status,qty\n1,"Lee, Amy",ready,2'],
    ['diff', '-mode = "draft"\n+mode = "review"'],
  ];
  const draft = examples.map(([lang, code]) => ['```' + lang, code, '```'].join('\n')).join('\n\n');
  const editor = page.getByRole('textbox', { name: 'Prompt markdown', exact: true });
  await editor.fill(draft);
  await page.getByRole('tab', { name: 'Preview draft' }).click();
  const preview = page.locator('.studio-document-preview');
  await expect(preview.locator('pre code')).toHaveCount(examples.length);
  expect(await preview.locator('pre code').allTextContents()).toEqual(examples.map(([, code]) => code));
  await expect(preview.locator('pre').getByRole('button')).toHaveCount(0);
  await expect(preview.getByRole('button', { name: 'Copy code' })).toHaveCount(examples.length);

  for (const scheme of ['light', 'dark']) {
    await page.evaluate((theme) => document.documentElement.classList.toggle('dark', theme === 'dark'), scheme);
    const colors = new Set<string>();
    for (const kind of [
      'property',
      'literal',
      'number',
      'string',
      'heading',
      'comment',
      'keyword',
      'command',
      'variable',
      'tag',
      'attr',
      'inserted',
      'deleted',
    ]) {
      const token = preview.locator('.th-' + kind).first();
      const color = await token.evaluate((el) => getComputedStyle(el).color);
      expect(color).not.toBe(await token.evaluate((el) => getComputedStyle(el.parentElement!).color));
      colors.add(color);
      expect(await textContrast(token), `${scheme} ${kind}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(colors.size).toBeGreaterThanOrEqual(4);
    await preview.locator('[data-help-markdown]').screenshot({ path: testInfo.outputPath('code-' + scheme + '.png') });
  }
  await page.setViewportSize({ width: 375, height: 1600 });
  expect(await preview.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await preview.locator('[data-help-markdown]').screenshot({ path: testInfo.outputPath('code-375px.png') });
  await page.getByRole('tab', { name: 'Markdown', exact: true }).click();
  await expect(editor).toHaveValue(draft);
});

test('code block controls preserve multiline text when wrapping, numbering and copying', async ({ page }, testInfo) => {
  await page.context().grantPermissions(['clipboard-write', 'clipboard-read']);
  const code = [
    '/* first',
    '',
    '  last */',
    'const label = "' + 'a'.repeat(140) + '";',
    ...Array(18).fill('  run();'),
  ].join('\n');
  const draft = ['```typescript', code, '```'].join('\n');
  await page.getByRole('textbox', { name: 'Prompt markdown', exact: true }).fill(draft);
  await page.getByRole('tab', { name: 'Preview draft' }).click();
  await page.setViewportSize({ width: 375, height: 1200 });
  const preview = page.locator('.studio-document-preview');
  const block = preview.locator('pre');
  await expect(preview.getByText('typescript', { exact: true })).toBeVisible();
  expect(await block.evaluate((el) => el.scrollWidth > el.clientWidth && el.scrollHeight > el.clientHeight)).toBe(true);
  await preview.getByRole('button', { name: 'Show line numbers' }).click();
  await expect(block.locator('[data-line]')).toHaveCount(code.split('\n').length);
  await preview.getByRole('button', { name: 'Wrap lines' }).click();
  await preview.getByRole('button', { name: 'Expand' }).click();
  expect(await block.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(
    true,
  );
  expect(await preview.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(await block.textContent()).toBe(code);
  const rows = await block
    .locator('[data-line]')
    .evaluateAll((markers) => markers.map((marker) => marker.getBoundingClientRect().top));
  expect(Math.abs(rows[10] - rows[9] - (rows[8] - rows[7]))).toBeLessThan(1);
  await preview.locator('.markdown-code-block').screenshot({ path: testInfo.outputPath('code-wrapped.png') });
  const copy = preview.getByRole('button', { name: 'Copy code' });
  await copy.click();
  await expect(copy).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
  await preview.getByRole('button', { name: 'Collapse' }).click();
  expect(await block.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await copy.click();
  await expect(preview.getByText(/copy manually/i)).toBeVisible();
});

test('the workflow preview follows Studio theme changes without changing the Mermaid source', async ({ page }) => {
  await page.getByRole('button', { name: 'Design', exact: true }).click();
  const source = page.getByRole('textbox', { name: 'Major workflow Mermaid' });
  const graph = 'flowchart LR\n  A[Input] --> B[Prompt] --> C[Output]';
  await source.fill(graph);
  const preview = page.getByRole('region', { name: 'Workflow preview' });
  const image = preview.getByRole('img', { name: 'Mermaid diagram' });
  await expect(image).toBeVisible();
  for (const scheme of ['light', 'dark']) {
    await page.evaluate((value) => document.documentElement.classList.toggle('dark', value === 'dark'), scheme);
    await expect(image).toHaveCSS('color-scheme', scheme);
    await expect(source).toHaveValue(graph);
    const palette = await image.evaluate((img) => {
      const svg = decodeURIComponent(img.getAttribute('src') ?? '');
      const theme = getComputedStyle(img);
      return ['--foreground', '--muted-foreground', '--input'].every((name) =>
        svg.includes(theme.getPropertyValue(name).trim()),
      );
    });
    expect(palette).toBe(true);
  }
});

test('saving a prompt Design declaration clears only that placeholder from the status bar', async ({ page }) => {
  const editor = page.getByRole('textbox', { name: 'Prompt markdown', exact: true });
  await editor.fill('<mission>Write for {{customer}} about {{topic}}.</mission>');
  await page.getByRole('button', { name: 'Apply changes', exact: true }).click();
  const count = page.getByTestId('status-undeclared-count');
  await expect(count).toHaveText('2 undeclared');

  await page.getByRole('button', { name: 'Design', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Prompt design', exact: true });
  await panel.getByText('Advanced: complete versioned design', { exact: true }).click();
  const json = panel.getByRole('textbox', { name: 'Prompt design JSON', exact: true });
  const design = JSON.parse(await json.inputValue());
  design.variables.push({ ...design.variables[0], name: 'customer', purpose: 'The person asking for help.' });
  await json.fill(JSON.stringify(design));
  await panel.getByRole('button', { name: 'Save prompt design', exact: true }).click();
  await expect(panel.getByRole('status')).toHaveText('Prompt design saved and ready.');
  await panel.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(count).toHaveText('1 undeclared');
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: width === 375 ? 667 : 900 });
    for (const theme of ['light', 'dark']) {
      await page.evaluate((theme) => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
      await page.screenshot({ path: test.info().outputPath(`undeclared-count-${width}-${theme}.png`) });
    }
  }
});

test('Explorer lists and opens repository skills in their own group', async ({ page }) => {
  const explorer = page.getByTestId('prompt-studio-sidebar');
  const skill = explorer.getByRole('region', { name: 'Skills', exact: true }).getByTestId('prompt-root-plain-language');
  await expect(skill).toBeVisible();
  const prompts = explorer.getByRole('region', { name: 'Prompts', exact: true });
  await expect(prompts.getByTestId('prompt-root-contracts')).toBeVisible();
  await expect(prompts.getByTestId('prompt-root-plain-language')).toHaveCount(0);
  const search = explorer.getByRole('searchbox', { name: 'Find a document' });
  await search.fill('plain-language');
  await expect(skill).toBeVisible();
  await expect(prompts).toHaveCount(0);
  await search.clear();
  await skill.click();
  await expect(page.getByRole('textbox', { name: 'Prompt markdown', exact: true })).toHaveValue(
    /Keep instructions clear/,
  );
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: width === 375 ? 667 : 900 });
    if (width === 375) await page.getByRole('button', { name: 'Toggle prompt explorer' }).click();
    for (const theme of ['light', 'dark']) {
      await page.evaluate((theme) => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
      await expect(skill).toBeVisible();
      await page.screenshot({
        path: test.info().outputPath(`explorer-skills-${width}-${theme}.png`),
        animations: 'disabled',
      });
    }
  }
});

// Outcome test: create, write and save from the actual standalone app without feedback covering actions.
test('the document workspace preserves usable editing space and reachable save actions', async ({ page }) => {
  await page.getByRole('button', { name: 'New prompt', exact: true }).click();
  await page.getByRole('textbox', { name: 'Prompt ID', exact: true }).fill('workbench');
  await page.getByRole('textbox', { name: 'Prompt title', exact: true }).fill('Workbench');
  await page.getByRole('button', { name: 'Create prompt', exact: true }).click();
  // Compact secondary commands must keep the primary desktop views readable.
  for (const name of ['Write', 'Graph', 'Design']) {
    const label = page.getByRole('button', { name, exact: true }).locator('span').last();
    await expect.poll(() => label.evaluate((element) => getComputedStyle(element).clipPath)).toBe('none');
  }
  const editor = page.getByRole('textbox', { name: 'Prompt markdown', exact: true });
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 375, height: 667 },
  ]) {
    await page.setViewportSize(viewport);
    await editor.fill(`## Mission\nWrite and save at ${viewport.width}px without losing my place.\n`);
    const size = await editor.boundingBox();
    expect(size?.height).toBeGreaterThanOrEqual(viewport.width === 375 ? 160 : 400);
    const apply = page.getByRole('button', { name: 'Apply changes', exact: true });
    await expect(apply).toBeEnabled();
    expect(
      await apply.evaluate((button) => {
        const box = button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      }),
    ).toBe(true);
    await apply.click();
    await expect(page.getByText('Saved on this computer', { exact: true })).toBeVisible();
  }
  // Given: an interrupted local save, retain the selected prompt through successful retry.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route('**/__studio/prompt-repo/draft', (route) =>
    route.fulfill({ status: 503, json: { ok: false, error: 'Temporary local save failure' } }),
  );
  await editor.fill('## Mission\nKeep the selected prompt after recovery.\n');
  await page.getByRole('button', { name: 'Apply changes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Retry saving', exact: true })).toBeVisible();
  await page.unroute('**/__studio/prompt-repo/draft');
  await page.getByRole('button', { name: 'Retry saving', exact: true }).click();
  await expect(page.getByText('Saved on this computer', { exact: true })).toBeVisible();
  await expect(editor).toHaveValue('## Mission\nKeep the selected prompt after recovery.\n');
});

test('resize Explorer and Graph details independently without changing zoom or losing drafts', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const editor = page.getByRole('textbox', { name: 'Prompt markdown' });
  const explorer = page.getByTestId('prompt-studio-sidebar');
  const divider = page.getByRole('separator', { name: 'Resize Explorer' });
  const width = (element: typeof explorer) => element.evaluate((el) => el.clientWidth);
  const initial = await width(explorer);
  const text = await editor.inputValue();
  await editor.fill(text + 'Draft');
  await divider.press('ArrowRight', { timeout: 5000 });
  await expect.poll(() => width(explorer)).toBeGreaterThan(initial);
  const expanded = await width(explorer);
  const toggle = page.getByRole('button', { name: 'Toggle prompt explorer' });
  await toggle.click();
  await expect(divider).toBeHidden();
  await toggle.click();
  await expect.poll(() => width(explorer)).toBe(expanded);
  await expect(editor).toHaveValue(text + 'Draft');
  await editor.fill(text);

  await page.keyboard.press('Alt+2');
  const canvas = page.getByTestId('prompt-graph-canvas');
  await canvas.locator('.react-flow__node[data-id="section:mission"]').click();
  const inspector = page.getByTestId('prompt-studio-inspector');
  const handle = page.getByRole('separator', { name: 'Resize Graph details' });
  const zoom = () =>
    canvas.locator('.react-flow__viewport').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
  const before = await width(inspector);
  const scale = await zoom();
  const height = (element: typeof explorer) => element.evaluate((el) => el.clientHeight);
  const workspace = page.getByRole('complementary', { name: 'Prompt explorer' });
  await expect.poll(() => height(canvas)).toBe(await height(workspace));
  await expect.poll(() => height(inspector)).toBe(await height(workspace));
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x - 125, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => width(inspector)).toBeGreaterThan(before + 100);
  expect(await width(explorer)).toBe(expanded);
  expect(await height(canvas)).toBe(await height(workspace));
  expect(await height(inspector)).toBe(await height(workspace));
  expect(await zoom()).toBe(scale);
  const resized = await width(inspector);
  await page.setViewportSize({ width: 375, height: 667 });
  await expect(handle).toBeHidden();
  await expect(divider).toBeHidden();
  await expect(page.getByRole('dialog', { name: 'Graph details' })).toBeVisible();
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.reload();
  await expect.poll(() => width(explorer)).toBe(expanded);
  await expect.poll(() => width(inspector)).toBe(resized);
});

test('resizing a desktop panel keeps its draft visible instead of opening Explorer over it', async ({ page }) => {
  // Given: the author explicitly reopens the desktop Explorer, then edits a variable.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Toggle prompt explorer' }).click();
  await page.getByRole('button', { name: 'Toggle prompt explorer' }).click();
  await page.getByRole('button', { name: 'Variables', exact: true }).click();
  await page.getByRole('button', { name: 'Add variable', exact: true }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('retained_input');
  const handle = page.getByRole('separator', { name: 'Resize Variables' });
  const before = (await handle.boundingBox())!.x;
  await handle.press('ArrowLeft');
  await expect.poll(async () => (await handle.boundingBox())!.x).toBeLessThan(before);
  // When: the viewport switches to compatibility mode.
  await page.setViewportSize({ width: 375, height: 667 });
  await expect(handle).toBeHidden();
  // Then: the same unsaved form remains reachable without an unexpected covering drawer.
  await expect(page.getByRole('dialog', { name: 'Prompt explorer', exact: true })).not.toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('retained_input');
  await expect(page.getByRole('button', { name: 'Save variable', exact: true })).toBeVisible();
});

test('retry makes a prompt visible after its creation was interrupted', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route('**/__studio/prompt-repo/draft', (route) =>
    route.fulfill({ status: 503, json: { ok: false, error: 'Interrupted creation save' } }),
  );
  await page.getByRole('button', { name: 'New prompt', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Create a prompt', exact: true });
  await dialog.getByRole('textbox', { name: 'Prompt title', exact: true }).fill('Recovered prompt');
  await dialog.getByRole('textbox', { name: 'Prompt ID', exact: true }).fill('recovered');
  await dialog.getByRole('button', { name: 'Create prompt', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Interrupted creation save');
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.unroute('**/__studio/prompt-repo/draft');
  await page.getByRole('button', { name: 'Retry saving', exact: true }).click();
  await expect(page.getByText('Saved on this computer', { exact: true })).toBeVisible();
  await expect(page.getByTestId('prompt-root-recovered')).toBeVisible();
  await page.getByTestId('prompt-root-recovered').click();
  await expect(page.getByRole('textbox', { name: 'Prompt markdown', exact: true })).toBeVisible();
});

test('phone Explorer retains readable text in both theme palettes', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.getByRole('button', { name: 'Toggle prompt explorer', exact: true }).click();
  const drawer = page.getByRole('dialog', { name: 'Prompt explorer', exact: true });
  await expect(drawer).toBeVisible();
  for (const theme of ['light', 'dark']) {
    await page.evaluate((theme) => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
    expect(await textContrast(drawer.getByRole('treeitem').first())).toBeGreaterThanOrEqual(4.5);
    await page.screenshot({ path: test.info().outputPath(`explorer-phone-${theme}.png`) });
  }
});
