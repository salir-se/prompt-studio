import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from './helpers/mcp-studio-fixture';

test('Explorer and control clients follow Git project order across prompts and skills', async ({ page, agent }) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'studio-groups-'));
  try {
    await expect(page.getByRole('button', { name: 'Design loading sequence' })).toBeVisible();
    const files = {
      'prompts/system.md': 'System body',
      'docs/policy.md': 'Use accurate information.',
      'prompts/answer.md': 'Answer body',
      'prompts/extra.md': 'Extra body',
      'skills/discover/SKILL.md': 'Discover body',
      '.prompt-studio/project.json': JSON.stringify({
        format: 'prompt-studio-project@1',
        name: 'Grouped',
        variables: [],
        tools: [],
        contextGraph: {
          entryPoints: ['system', 'extra'],
          edges: [
            {
              from: 'system',
              to: 'discover',
              kind: 'conditional',
              trigger: 'When research is requested',
              source: 'Router',
            },
            { from: 'system', to: 'answer', kind: 'delegated', trigger: 'Review a draft', source: 'Dispatch' },
            { from: 'answer', to: 'system', kind: 'wake', trigger: 'Resume' },
            { from: 'extra', to: 'answer', kind: 'conditional', trigger: 'When a second opinion is needed' },
          ],
        },
        documentGroups: [
          { label: 'Startup', description: 'Read these first', documentIds: ['system', 'discover'] },
          { label: 'Response', documentIds: ['answer', 'missing'] },
        ],
      }),
    };
    for (const [file, text] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
      await writeFile(path.join(dir, file), text);
    }
    const git = (...args: string[]) => execFileSync('git', args, { cwd: dir });
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=Tester', '-c', 'user.email=test@example.com', 'commit', '-qm', 'Initial order');
    const origin = new URL(page.url()).origin;
    async function openProject(i: number) {
      const token = await page.locator('meta[name="studio-token"]').getAttribute('content');
      const opened = await page.request.post(origin + '/__studio/prompt-repo/open', {
        headers: { origin, 'x-studio-token': token! },
        data: { path: dir },
      });
      expect(opened.ok(), await opened.text()).toBe(true);
      await page.goto(origin + '/?open=' + i);
    }
    for (let i = 0; i < 2; i++) {
      await openProject(i);
      const side = page.getByTestId('prompt-studio-sidebar');
      const rows = side.locator('[data-testid^="prompt-root-"]:is(button)');
      await expect(rows).toHaveCount(4);
      expect(await rows.evaluateAll((items) => items.map((item) => item.getAttribute('data-testid')))).toEqual([
        'prompt-root-system',
        'prompt-root-discover',
        'prompt-root-answer',
        'prompt-root-extra',
      ]);
      await expect(side.getByText('Read these first')).toBeVisible();
      const documents = await agent.cli<{ id: string }[]>('call', 'listDocuments');
      expect(documents.map((doc) => doc.id)).toEqual(['system', 'discover', 'answer', 'extra']);
      expect(documents[1]).toMatchObject({ group: 'skills', documentGroup: { label: 'Startup' } });
      await side.getByTestId('prompt-root-system').click();
      const editor = page.getByRole('textbox', { name: 'Prompt markdown' });
      await editor.fill('Local draft');
      const graph = side.getByRole('button', { name: 'Context graph' });
      const modal = page.getByRole('dialog', { name: 'Context graph' });
      await graph.press('Enter');
      const links = modal.getByRole('list', { name: 'Relationships from system' });
      await expect(links).toContainText('When research is requested');
      await expect(links).toContainText('New session');
      await expect(links).toContainText('Router');
      const help = modal.getByText('How steps and branches work', { exact: false });
      await help.click();
      await expect(modal.getByText(/Start a separate sequence/)).toBeVisible();
      await expect(modal.getByText(/always comes next/)).toBeVisible();
      await expect(modal.getByText(/displays triggers without running them/)).toBeVisible();
      await help.click();
      await expect(modal.getByRole('list', { name: 'Relationships from answer' })).toContainText('Resume');
      await page.keyboard.press('Escape');
      await expect(modal).toHaveCount(0);
      await expect(graph).toBeFocused();
      await expect(editor).toHaveValue('Local draft');
      await page.getByRole('button', { name: 'Discard draft' }).click();
      await page.getByRole('button', { name: 'Graph', exact: true }).click();
      await graph.click();
      await modal.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(page.locator('.react-flow__node[data-id="root:system"]')).toBeVisible();
      await graph.click();
      await modal.getByRole('combobox', { name: 'Focus on sequence' }).selectOption('system');
      await expect(page).toHaveURL(/\/doc\/system\/context\?.*sequence=1/);
      const graphLink = page.url();
      await links.getByRole('button', { name: /SKILL.md/ }).press('Enter');
      await expect(page.locator('.react-flow__node[data-id="root:discover"]')).toBeVisible();
      await expect(page).toHaveURL(/\/doc\/discover\/graph/);
      const destination = page.url();
      await page.goBack();
      await expect(page).toHaveURL(graphLink);
      await expect(links).toBeVisible();
      await expect(modal.getByRole('region')).toHaveCount(1);
      await page.goForward();
      await expect(page).toHaveURL(destination);
      await expect(page.locator('.react-flow__node[data-id="root:discover"]')).toBeVisible();
      if (i === 0) {
        const fresh = await page.context().newPage();
        await fresh.goto(graphLink);
        const restored = fresh.getByRole('dialog', { name: 'Context graph' });
        await expect(restored).toBeVisible();
        const focus = restored.getByRole('combobox', { name: 'Focus on sequence' });
        await expect(focus).toHaveValue('system');
        await focus.selectOption('extra');
        await expect(fresh).toHaveURL(/sequence=2/);
        const current = fresh.url();
        await restored.getByRole('combobox', { name: 'Add step', exact: true }).selectOption('file:docs/policy.md');
        await fresh.goBack();
        await expect(fresh).toHaveURL(current);
        await expect(restored.getByRole('button', { name: 'Remove policy.md from sequence' })).toBeVisible();
        await fresh.close();
      }
      await page.getByRole('button', { name: 'Write', exact: true }).click();
      await expect(modal).toHaveCount(0);
      await side.getByRole('searchbox').fill('discover');
      await expect(rows).toHaveCount(1);
      await expect(side.getByRole('region', { name: 'Response' })).toHaveCount(0);
      await expect(side.getByRole('region', { name: 'Startup' })).toBeVisible();
      await rows.first().click();
      expect(await agent.call('read_document', { rootId: 'discover' })).toBe('Discover body');
      await graph.click();
      const entry = modal.getByRole('region', { name: 'Sequence from extra' });
      const picker = modal.getByRole('combobox', { name: 'Focus on sequence' });
      const overview = modal.getByRole('button', { name: 'Overview', exact: true });
      await expect(overview).toHaveAttribute('aria-pressed', 'true');
      await expect(modal.getByRole('region')).toHaveCount(3);
      await modal.getByRole('button', { name: 'Focus', exact: true }).click();
      await expect(modal.getByRole('region')).toHaveCount(1);
      await expect(links).toContainText('When research is requested');
      await picker.selectOption('extra');
      await expect(links).toHaveCount(0);
      await expect(modal.getByRole('button', { name: 'Save sequence' })).toBeDisabled();
      await entry.getByRole('combobox', { name: 'Add step' }).selectOption('file:docs/policy.md');
      await entry.getByRole('button', { name: 'Move policy.md earlier' }).click();
      await expect(picker).toHaveValue('file:docs/policy.md');
      await picker.selectOption('answer');
      await expect(modal.getByRole('region')).toHaveCount(1);
      await expect(modal).toContainText('Resume');
      const incoming = modal.getByRole('list', { name: 'Incoming links to answer' });
      await expect(incoming).toContainText('From system');
      await expect(incoming).toContainText('Review a draft');
      await expect(incoming).toContainText('New session');
      await expect(incoming).toContainText('From extra');
      await expect(incoming).toContainText('When a second opinion is needed');
      await overview.click();
      await expect(modal.getByRole('region')).toHaveCount(3);
      await expect(modal.getByRole('region', { name: 'Sequence from policy.md' })).toContainText('prompts/extra.md');
      await modal.getByRole('button', { name: 'Save sequence' }).click();
      await expect(modal).toHaveCount(0);
      await page.reload();
      await graph.click();
      expect(git('status', '--porcelain').toString()).toBe('');
      await expect(modal.getByRole('region', { name: 'Sequence from policy.md' })).toContainText('prompts/extra.md');
      await expect(links).toContainText('Router');
      await page.keyboard.press('Escape');
      await expect(modal).toHaveCount(0);
    }
    const definitions = JSON.parse(files['.prompt-studio/project.json']);
    delete definitions.contextGraph;
    await writeFile(path.join(dir, '.prompt-studio/project.json'), JSON.stringify(definitions));
    git('-c', 'user.name=Tester', '-c', 'user.email=test@example.com', 'commit', '-qam', 'Start with no graph');
    await openProject(2);
    const launch = page.getByRole('button', { name: 'Design loading sequence' });
    const modal = page.getByRole('dialog', { name: 'Context graph' });
    await launch.click();
    const first = modal.getByRole('combobox', { name: 'Add first step' });
    await first.selectOption('system');
    await modal.getByRole('button', { name: 'Remove system from sequence' }).click();
    await first.selectOption('system');
    const add = modal.getByRole('combobox', { name: 'Add step' });
    await add.selectOption('file:docs/policy.md');
    await modal.getByRole('combobox', { name: 'Add entry point' }).selectOption('extra');
    const picker = modal.getByRole('combobox', { name: 'Focus on sequence' });
    await picker.selectOption('extra');
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await modal.getByRole('button', { name: 'Remove extra from sequence' }).click();
    await expect(picker).toHaveCount(0);
    await add.selectOption('discover');
    await modal.getByRole('button', { name: 'Move discover earlier' }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(modal).toBeVisible();
    expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await modal.getByRole('button', { name: 'Save sequence' }).click();
    await expect(modal).toHaveCount(0);
    await page.getByRole('button', { name: 'Toggle prompt explorer' }).click();
    await page.getByRole('button', { name: 'Context graph' }).click();
    await modal.getByRole('button', { name: 'Move discover later' }).click();
    page.once('dialog', (dialog) => void dialog.dismiss());
    await page.keyboard.press('Escape');
    await expect(modal).toBeVisible();
    page.once('dialog', (dialog) => void dialog.accept());
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.reload();
    await page.getByRole('button', { name: 'Context graph' }).click();
    await expect(modal.getByRole('listitem')).toHaveText([/system.md/, /SKILL.md/, /policy.md/]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
