import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { json } from 'node:stream/consumers';
import { expect, test } from './helpers/ui-contract-fixture';

test.use({ localModelRuns: true });

test('Z.ai settings mask the saved key and test the selected model without resending the saved key', async ({
  page,
}) => {
  const key = 'abcd-local-fixture-7890';
  const preview = 'abcd••••••••7890';
  const models: string[] = [];
  const provider = createServer(async (req, res) => {
    if (req.url !== '/v1/messages' || req.method !== 'POST') return res.writeHead(404).end();
    const { model } = (await json(req)) as { model: string };
    models.push(model);
    if (req.headers['x-api-key'] !== key) return res.writeHead(401).end();
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ model }));
  });
  await new Promise<void>((resolve) => provider.listen(0, '127.0.0.1', resolve));
  try {
    const dialog = page.getByRole('dialog', { name: 'App settings' });
    const openSettings = async () => {
      await page.getByRole('button', { name: 'Help', exact: true }).click();
      await page.getByRole('menuitem', { name: 'App settings' }).click();
      await dialog.getByRole('tab', { name: 'Models & skills' }).click();
    };
    await openSettings();
    await dialog.getByRole('combobox', { name: 'Provider', exact: true }).selectOption('zai');
    await dialog.getByLabel('Model', { exact: true }).fill('glm-5.4');
    await dialog.getByText('Advanced connection settings', { exact: true }).click();
    await dialog.getByLabel(/^API base URL/).fill(`http://127.0.0.1:${(provider.address() as AddressInfo).port}`);
    const input = dialog.getByLabel(/^API key/);
    const show = dialog.getByRole('button', { name: 'Show key' });
    const hide = dialog.getByRole('button', { name: 'Hide key' });
    await input.fill(key);
    await expect(input).toHaveAttribute('type', 'password');
    await show.click();
    await expect(input).toHaveAttribute('type', 'text');
    await expect(input).toHaveValue(key);
    await hide.click();
    await expect(input).toHaveAttribute('type', 'password');

    await dialog.getByRole('button', { name: 'Save settings & scan skills' }).click();
    await expect(input).toHaveAttribute('placeholder', preview);
    await expect(input).toHaveValue('');
    await show.click();
    await expect(input).toHaveValue(key);
    await hide.click();
    await expect(input).toHaveValue('');
    expect(models).toEqual([]);

    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await openSettings();
    await expect(input).toHaveAttribute('placeholder', preview);
    const probe = page.waitForRequest('**/__studio/run/test-connection');
    await dialog.getByRole('button', { name: 'Test connection' }).click();
    expect((await probe).postDataJSON()).not.toHaveProperty('apiKey');
    await expect(dialog.getByText(/Connected/)).toBeVisible();
    expect(models).toEqual(['glm-5.4']);

    await input.fill('invalid-draft-key');
    await expect(dialog.getByText(/Connected/)).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Test connection' }).click();
    await expect(dialog.getByRole('alert')).toContainText('Access denied');
    await input.clear();
    await expect(input).toHaveAttribute('placeholder', preview);
    await dialog.getByRole('button', { name: 'Test connection' }).click();
    await expect(dialog.getByText(/Connected/)).toBeVisible();
    expect(models).toEqual(['glm-5.4', 'glm-5.4', 'glm-5.4']);
  } finally {
    provider.closeAllConnections();
    await new Promise<void>((resolve) => provider.close(() => resolve()));
  }
});
