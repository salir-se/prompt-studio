import { expect, test } from './helpers/ui-contract-fixture';

const text =
  '## Mission\nAnswer the question using only the supplied evidence.\n\n## Output\nKeep the answer under 100 words. Cite each source.';
const purpose = 'Keep claims grounded in the documents the reader can check.';

test('reasoning notes survive project reload and stay outside prompt text', async ({ page }) => {
  const editor = page.getByRole('textbox', { name: 'Prompt markdown' });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  async function select(quote: string) {
    await editor.focus();
    await editor.evaluate((field: HTMLTextAreaElement, quote) => {
      const start = field.value.indexOf(quote);
      field.setSelectionRange(start, start + quote.length);
    }, quote);
    await expect(button('Annotate')).toBeEnabled();
  }
  await editor.fill(text);
  await select('only the supplied evidence');
  await button('Annotate').click();
  const reasoning = page.getByRole('textbox', { name: 'Reasoning' });
  await reasoning.fill(purpose);
  await page.screenshot({ animations: 'disabled', path: test.info().outputPath('dialog.png') });
  await button('Add note').click();
  await select('under 100 words');
  await editor.press('Alt+m');
  await reasoning.fill('Make the summary easy to scan in an inbox.');
  await page.getByRole('radio', { name: 'mint' }).check();
  await button('Add note').click();
  await expect(editor).toHaveValue(text);
  await expect(button('Notes 2')).toBeVisible();
  await button('Apply changes').click();
  await expect(page.getByText('Saved on this computer', { exact: true })).toBeVisible();
  await page.screenshot({ animations: 'disabled', path: test.info().outputPath('aside.png') });
  await page.reload();
  await page.getByTestId('prompt-root-contracts').click();
  await expect(editor).toHaveValue(text);
  const mark = page.locator('[data-highlight][data-highlight-color="amber"]');
  await expect(mark).toHaveText('only the supplied evidence');
  await button('More writing tools').click();
  await page.getByRole('menuitemcheckbox', { name: 'Line numbers' }).click();
  await expect(page.locator('[data-highlight-color="mint"][data-highlight]')).toHaveText('under 100 words');
  const box = (await mark.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + 6);
  await expect(page.getByRole('tooltip')).toContainText(purpose);
  await page.screenshot({ animations: 'disabled', path: test.info().outputPath('hover.png') });
  await button('Final prompt').click();
  await page.getByTestId('final-prompt-source-toggle').click();
  expect(await page.getByTestId('final-prompt-raw').textContent()).toEqual(text);
  await button('Sample preview').click();
  await expect(page.getByTestId('final-prompt-drawer')).not.toContainText(purpose);
  await page.getByTestId('final-prompt-drawer').getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Reasoning notes' })).toContainText(purpose);
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.screenshot({ animations: 'disabled', path: test.info().outputPath('dark.png') });
  await page.setViewportSize({ width: 375, height: 667 });
  await page.screenshot({ animations: 'disabled', path: test.info().outputPath('mobile.png') });
  await expect(page.getByRole('complementary', { name: 'Reasoning notes' })).toContainText(purpose);
  await button('Close notes').click();
  await page.screenshot({ animations: 'disabled', path: test.info().outputPath('mobile-writer.png') });
  await page.setViewportSize({ width: 1280, height: 800 });
  await button('Notes 2').click();
  await button('Go to line 2').click();
  await page.keyboard.insertText('verified facts');
  await expect(page.getByText('Text changed', { exact: true })).toBeVisible();
  await select('verified facts');
  await button('Attach to selection').click();
  await expect(mark).toHaveText('verified facts');
  page.once('dialog', async (dialog) => {
    expect(dialog.message()).toContain('unapplied notes and comments');
    await dialog.accept();
  });
  await button('Discard draft').click();
  await expect(mark).toHaveText('only the supplied evidence');
  await button('Edit').first().click();
  await reasoning.fill('Make every claim traceable.');
  await button('Update note').click();
  await button('Apply changes').click();
  await expect(page.getByText('Saved on this computer', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByTestId('prompt-root-contracts').click();
  await expect(page.getByText('Make every claim traceable.')).toBeVisible();
  await button('Edit').first().click();
  await button('Delete note').click();
  await button('Apply changes').click();
  await expect(button('Notes 1')).toBeVisible();
  await button('Undo').click();
  await expect(button('Notes 2')).toBeVisible();
  await expect(mark).toHaveText('only the supplied evidence');
  await expect(editor).toHaveValue(text);

  await button('Go to line 2').click();
  await page.keyboard.insertText('verifiable evidence');
  await button('Apply changes').click();
  await button('Verify').click();
  await expect(page.getByTestId('verification-drawer')).toContainText('Highlighted text changed');
});
