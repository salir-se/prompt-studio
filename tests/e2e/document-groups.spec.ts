import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from './helpers/mcp-studio-fixture';

test('Explorer and control clients follow Git project order across prompts and skills', async ({ page, agent }) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'studio-groups-'));
  try {
    await expect(page.getByText('Context graph', { exact: true })).toHaveCount(0);
    const files = {
      'prompts/system.md': 'System body',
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
    for (let i = 0; i < 2; i++) {
      const token = await page.locator('meta[name="studio-token"]').getAttribute('content');
      const opened = await page.request.post(origin + '/__studio/prompt-repo/open', {
        headers: { origin, 'x-studio-token': token! },
        data: { path: dir },
      });
      expect(opened.ok(), await opened.text()).toBe(true);
      await page.goto(origin + '/?open=' + i);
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
      const graph = side.getByText('Context graph', { exact: true });
      await graph.press('Enter');
      const links = side.getByRole('list', { name: 'Relationships from system' });
      await expect(links).toContainText('When research is requested');
      await expect(links).toContainText('New session');
      await expect(links).toContainText('Router');
      await expect(editor).toHaveValue('Local draft');
      await page.getByRole('button', { name: 'Discard draft' }).click();
      await page.getByRole('button', { name: 'Graph', exact: true }).click();
      await graph.click();
      await expect(page.locator('.react-flow__node[data-id="root:system"]')).toBeVisible();
      await graph.click();
      await links.getByRole('button', { name: /SKILL.md/ }).press('Enter');
      await expect(page.locator('.react-flow__node[data-id="root:discover"]')).toBeVisible();
      await page.getByRole('button', { name: 'Write', exact: true }).click();
      await graph.click();
      await side.getByRole('searchbox').fill('discover');
      await expect(rows).toHaveCount(1);
      await expect(side.getByRole('region', { name: 'Response' })).toHaveCount(0);
      await expect(side.getByRole('region', { name: 'Startup' })).toBeVisible();
      await rows.first().click();
      expect(await agent.call('read_document', { rootId: 'discover' })).toBe('Discover body');
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
