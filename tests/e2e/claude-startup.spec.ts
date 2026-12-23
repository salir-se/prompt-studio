import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from './helpers/mcp-studio-fixture';

test('Claude project startup is automatic even without a prompts directory', async ({ page, agent }) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'studio-groups-'));
  try {
    await expect(page.getByRole('button', { name: 'Design loading sequence' })).toBeVisible();
    expect(await agent.cli('call', 'listDocuments')).toHaveLength(1);
    const files = {
      'CLAUDE.md': 'Instructions @docs/check.md',
      'docs/check.md': 'Follow these steps.',
      '.claude/rules/common.md': 'General instructions',
      '.claude/skills/demo/SKILL.md': 'On demand',
      '.claude/rules/client.md': '---\npaths: [src/**]\n---\nConditional',
      'ui/.claude/agents/reviewer.md': '---\nname: reviewer\ndescription: Check the UI\n---\nReview on delegation',
      'other/.claude/agents/unused.md': 'Sibling',
      'ui/CLAUDE.md': 'Nested',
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

    await writeFile(path.join(dir, 'CLAUDE.local.md'), 'Local instructions');
    await openProject(1);

    // Given the same checkout served at a browser address outside the configured origins
    const alternate = origin.replace('127.0.0.1', 'localhost');
    await page.goto(alternate);
    await page.getByRole('button', { name: 'View startup sequence' }).click();
    const rejected = page.getByRole('dialog', { name: 'Claude Code startup' });
    await rejected.getByLabel('Launch folder').selectOption('ui/');
    await expect(rejected).toContainText('ui/CLAUDE.md');

    // When the preview succeeds but the import is refused
    await rejected.getByRole('button', { name: 'Import as project' }).click();
    const alert = rejected.getByRole('alert');
    await expect(alert).toContainText('STUDIO_ALLOWED_ORIGINS');
    await expect(alert).toContainText(alternate);
    await expect(rejected.getByLabel('Launch folder')).toHaveValue('ui/');
    await expect(rejected).toContainText(dir);
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: alternate });
    const copy = rejected.getByRole('button', { name: 'Copy error details' });
    await copy.click();
    const report = await page.evaluate(() => navigator.clipboard.readText());
    expect(report).toContain('HTTP 403');
    expect(report).toContain('POST /__studio/prompt-repo/import-startup');
    expect(report).toContain(alternate);
    expect(report).not.toContain(dir);
    expect(report).not.toContain('Local instructions');
    expect(report).not.toContain((await page.locator('meta[name="studio-token"]').getAttribute('content'))!);
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await copy.click();
    await expect(rejected.getByRole('textbox', { name: 'Error details' })).toHaveValue(report);

    // Then reopening the permitted address shows the same root and allows the import
    await page.goto(origin);
    await expect(page.locator('.studio-save-status')).toContainText(dir);
    const sidebar = page.getByTestId('prompt-studio-sidebar');
    const startup = sidebar.getByRole('region', { name: 'Claude Code startup' });
    await expect(startup).toContainText('docs/check.md');
    await expect(startup).not.toContainText('SKILL.md');
    await page.getByRole('button', { name: 'View startup sequence' }).click();
    const modal = page.getByRole('dialog', { name: 'Claude Code startup' });
    const initial = modal.getByRole('region', { name: 'Startup instructions' });
    await expect(initial.getByRole('listitem')).toHaveCount(4);
    await expect(initial).toContainText('Local only');
    await expect(modal.getByRole('region', { name: 'Discovered at startup' })).toContainText('demo/SKILL.md');
    await expect(modal.getByRole('region', { name: 'On demand' })).toContainText('src/**');
    await modal.getByLabel('Launch folder').selectOption('ui/');
    await expect(initial).toContainText('ui/CLAUDE.md');
    await expect(initial).not.toContainText('reviewer.md');
    await expect(modal.getByRole('region', { name: 'Discovered at startup' })).toContainText(
      'ui/.claude/agents/reviewer.md',
    );
    await expect(modal).not.toContainText('unused.md');
    await initial.getByRole('button', { name: /docs\/check.md/ }).click();
    await expect(modal).toContainText('Follow these steps.');
    await expect(page).toHaveURL(/instruction=2/);
    expect(page.url()).not.toContain('check.md');
    await page.goBack();
    await expect(initial).toContainText('ui/CLAUDE.md');
    await page.goForward();
    await expect(modal).toContainText('Follow these steps.');
    await modal.getByRole('button', { name: 'Back to sequence' }).click();
    await modal.getByRole('button', { name: 'Close', exact: true }).click();
    await startup.getByRole('button', { name: 'CLAUDE.local.md' }).click();
    await expect(modal.locator('pre')).toHaveText('Local instructions');
    await modal.getByRole('button', { name: 'Back to sequence' }).click();
    await modal.getByLabel('Launch folder').selectOption('ui/');
    await expect(initial).toContainText('ui/CLAUDE.md');
    await expect(modal).toContainText('7 editable files');
    await modal.getByRole('button', { name: 'Import as project' }).click();
    const graph = page.getByRole('dialog', { name: 'Context graph' });
    await expect(graph).toContainText('ui/CLAUDE.md');
    await expect(graph).toContainText('Full instructions when invoked');
    await expect(graph).toContainText('Full instructions when delegated');
    await expect(graph).not.toContainText('CLAUDE.local.md');
    await expect(graph.getByRole('button', { name: 'Save sequence' })).toBeDisabled();
    await page.reload();
    await graph.getByRole('button', { name: /skills\/demo\/SKILL.md/ }).click();
    const editor = page.getByRole('textbox', { name: 'Prompt markdown' });
    await expect(editor).toHaveValue('On demand');
    await expect(sidebar.getByTestId('prompt-root-count')).toHaveText('(7)');
    await editor.fill('Revised skill');
    const apply = page.getByRole('button', { name: 'Apply changes' });
    await apply.click();
    await expect(apply).toBeDisabled();
    await page.reload();
    await expect(editor).toHaveValue(/Revised skill/);
    expect(await readFile(path.join(dir, '.claude/skills/demo/SKILL.md'), 'utf8')).toBe('On demand');
    expect(git('status', '--porcelain').toString().trim()).toBe('?? CLAUDE.local.md');

    // Another developer updates the checkout between Studio visits.
    await writeFile(path.join(dir, 'CLAUDE.md'), 'Committed instructions');
    git('-c', 'user.name=Tester', '-c', 'user.email=test@example.com', 'commit', '-qam', 'Update instructions');
    await writeFile(path.join(dir, 'CLAUDE.md'), 'Work in progress');
    await writeFile(path.join(dir, '.claude/skills/demo/SKILL.md'), 'New skill on disk');
    await page.reload();
    await page.getByRole('button', { name: 'Your prompts', exact: true }).click();
    await page.getByText('Refresh from Git and disk', { exact: true }).click();
    await page.getByRole('button', { name: 'Preview changes' }).click();
    await expect(page.getByText(/2 documents to review/)).toBeVisible();
    await expect(page.getByText(/Conflicting draft/)).toBeVisible();
    await page.getByLabel('Resolution for prompts/claude.md').selectOption('git');
    await page.getByLabel('Resolution for skills/demo/SKILL.md').selectOption('source');
    const refresh = page.getByRole('button', { name: 'Apply reviewed changes' });
    await refresh.click();
    await expect(refresh).toHaveCount(0);
    await sidebar.getByTestId('prompt-root-claude').click();
    await expect(editor).toHaveValue('Committed instructions');
    await sidebar.getByTestId('prompt-root-demo').click();
    await expect(editor).toHaveValue('New skill on disk');
    expect(await readFile(path.join(dir, 'CLAUDE.md'), 'utf8')).toBe('Work in progress');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('preview a linked source file and import an editable copy from Graph', async ({ page, agent }) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'studio-source-reference-'));
  try {
    // Given a startup instruction that links to a guide outside the imported project
    const guide = path.join(dir, 'docs/guide.md');
    const original = '# Setup\n\nOriginal instructions. [More](../README.md#overview)\n';
    await mkdir(path.dirname(guide));
    await writeFile(path.join(dir, 'README.md'), '# Overview\n\nRead the whole project.');
    await writeFile(guide, original);
    await writeFile(path.join(dir, 'CLAUDE.md'), '# Instructions\n\nSee [Setup](docs/guide.md#setup).\n');
    const git = (...args: string[]) => execFileSync('git', args, { cwd: dir });
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=Tester', '-c', 'user.email=test@example.com', 'commit', '-qm', 'Initial guide');
    await agent.call('open_local_project', { path: dir });
    await page.getByRole('button', { name: 'View startup sequence' }).click();
    await page.getByRole('button', { name: 'Import as project' }).click();
    const graph = page.getByRole('dialog', { name: 'Context graph' });
    await graph.getByRole('button', { name: /prompts\/claude\.md/ }).click();
    await expect(page.getByRole('textbox', { name: 'Prompt markdown' })).toHaveValue(/docs\/guide\.md#setup/);
    await page.keyboard.press('Alt+2');
    const node = page.locator('.react-flow__node[data-id="file:docs/guide.md#setup"]');
    await expect(node).toContainText('Source: docs/guide.md#setup');
    const project = () =>
      page.evaluate(async () => {
        const token = document.querySelector('meta[name="studio-token"]')?.getAttribute('content') ?? '';
        const response = await fetch('/__studio/prompt-repo', { headers: { 'x-studio-token': token } });
        if (!response.ok) throw new Error(`Project readback failed (${response.status}).`);
        const { projectId, revision, files } = await response.json();
        return { projectId, revision, files };
      });
    const before = await project();
    expect(before.files).not.toContain('docs/guide.md');

    // When a gateway fails once, the user can report the failure and retry without importing
    await page.route(
      '**/__studio/prompt-repo/source-file?*',
      (route) => route.fulfill({ status: 502, contentType: 'text/html', body: '<p>private gateway detail</p>' }),
      { times: 1 },
    );
    await node.click();
    const panel = page.getByRole('region', { name: 'Referenced file editor' });
    const alert = panel.getByRole('alert');
    await expect(alert).toContainText('HTTP 502');
    await expect(alert).toContainText(/gateway/i);
    await expect(alert).toContainText(/tunnel/i);
    await expect(panel).not.toContainText('Import an editable copy');
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await panel.getByRole('button', { name: 'Copy error details' }).click();
    await expect(panel.getByRole('status')).toHaveText('Copied.');
    const report = await page.evaluate(() => navigator.clipboard.readText());
    expect(report).toContain('GET /__studio/prompt-repo/source-file\n');
    expect(report).toContain('HTTP 502');
    expect(report).toContain('Linked heading: yes');
    expect(report).toContain('Steps: Graph');
    expect(report).toContain(new URL(page.url()).origin);
    expect(report).not.toContain(before.projectId);
    expect(report).not.toMatch(/guide\.md|setup|private gateway|projectId=|CLAUDE\.md/i);
    await panel.getByRole('button', { name: 'Retry' }).click();
    const contents = page.getByRole('textbox', { name: 'Referenced file contents' });
    const preview = page.getByRole('region', { name: 'Source file contents' });
    await expect(preview).toHaveText(original);
    const heading = preview.locator('mark');
    await expect(heading).toHaveText('# Setup');
    await heading.hover();
    const details = page.getByRole('tooltip').filter({ hasText: 'Linked heading' });
    await expect(details).toBeVisible();
    await expect(details).toContainText('Line 1');
    await expect(details).toContainText('docs/guide.md#setup');
    await expect(details).toContainText('CLAUDE.md');
    await expect(details).toContainText('Instructions');
    await page.keyboard.press('Escape');
    await expect(details).toBeHidden();
    await expect(preview).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(heading).toBeFocused();
    await expect(details).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(details).toBeHidden();
    await expect(preview).toHaveText(original);
    const raw = panel.getByRole('button', { name: 'Raw', exact: true });
    const rendered = panel.getByRole('button', { name: 'Rendered', exact: true });
    await expect(raw).toHaveAttribute('aria-pressed', 'true');
    await rendered.click();
    await expect(preview.getByRole('heading', { name: 'Setup' }).locator('mark')).toBeInViewport();
    await heading.hover();
    await expect(details).toContainText('docs/guide.md#setup');
    await preview.getByRole('link', { name: 'More' }).click();
    await expect(panel.locator('mark:visible')).toHaveText('Overview');
    await panel.getByRole('button', { name: 'Copy link to file' }).click();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toBe(page.url());
    const fresh = await page.context().newPage();
    await fresh.goto(link);
    const restored = fresh.getByRole('region', { name: 'Referenced file editor' });
    await expect(restored.locator('mark:visible')).toHaveText('Overview');
    await restored.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(restored.locator('mark:visible')).toHaveText('Setup');
    await fresh.close();
    await page.goBack();
    await expect(preview.getByRole('link', { name: 'More' })).toBeFocused();
    await raw.click();
    await expect(preview).toHaveText(original);
    await expect(contents).toHaveCount(0);
    const back = page.getByRole('button', { name: 'Back to graph', exact: true });
    await back.click();
    await expect(preview).toHaveCount(0);
    await expect(node).toBeFocused();
    expect(await project()).toEqual(before);

    // Then only the explicitly imported copy can be edited and survives a reload
    await node.click();
    await rendered.click();
    await page.getByRole('button', { name: 'Import into project' }).click();
    await expect(raw).toHaveAttribute('aria-pressed', 'true');
    await expect(contents).toBeEditable();
    await expect(contents).toHaveValue(original);
    expect((await project()).files).toContain('docs/guide.md');
    await contents.fill('# Setup\n\nStudio edits.\n');
    await contents.press('End');
    await page.keyboard.insertText('**Preview only**');
    await rendered.click();
    await expect(contents).toBeHidden();
    await expect(panel.locator('strong')).toHaveText('Preview only');
    await expect(panel).toContainText('Unsaved changes');
    await raw.click();
    await expect(contents).toBeFocused();
    await contents.press('ControlOrMeta+z');
    await expect(contents).toHaveValue('# Setup\n\nStudio edits.\n');
    page.once('dialog', (dialog) => dialog.dismiss());
    await back.click();
    await expect(contents).toHaveValue(/Studio edits\./);
    await page.getByRole('button', { name: 'Save file', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Referenced file editor' })).toContainText('Saved on this computer');
    await back.click();
    await expect(contents).toHaveCount(0);
    await expect(node).toBeFocused();
    await page.reload();
    await expect(node).toContainText('Found: docs/guide.md#setup');
    await node.click();
    await expect(contents).toBeEditable();
    await expect(contents).toHaveValue(/Studio edits\./);
    expect(await readFile(guide, 'utf8')).toBe(original);
    expect(git('status', '--porcelain').toString()).toBe('');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('rendered prompt links open the linked heading in Studio and offer import without losing the draft', async ({
  page,
  agent,
}) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'studio-rendered-links-'));
  try {
    const text = '# Project\n\n[Setup](docs/guide.md#setup) and [Vocabulary](@docs/terms.md).\n';
    await mkdir(path.join(dir, 'docs'));
    await writeFile(path.join(dir, 'CLAUDE.md'), text);
    await writeFile(path.join(dir, 'docs/terms.md'), '# Terms\n\nProject vocabulary');
    await writeFile(path.join(dir, 'README.md'), '# Repository\n\nWelcome to the project.');
    await writeFile(
      path.join(dir, 'docs/guide.md'),
      '# Guide\n\n## Setup\n\nRead this first. [Terms](./terms.md)\n\n' +
        'More context.\n\n'.repeat(30) +
        '[Overview](../README.md)\n\n' +
        'Long guide.\n\n'.repeat(80),
    );
    const git = (...args: string[]) => execFileSync('git', args, { cwd: dir });
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=Tester', '-c', 'user.email=test@example.com', 'commit', '-qm', 'Docs');
    await agent.call('open_local_project', { path: dir });
    await page.getByRole('button', { name: 'View startup sequence' }).click();
    await page.getByRole('button', { name: 'Import as project' }).click();
    await page
      .getByRole('dialog', { name: 'Context graph' })
      .getByRole('button', { name: /prompts\/claude\.md/ })
      .click();
    await expect(page.getByRole('textbox', { name: 'Prompt markdown' })).toHaveValue(text);
    await page.keyboard.press('Alt+2');
    await page.locator('.react-flow__node[data-id="root:claude"]').click();
    await page.getByRole('button', { name: 'Edit markdown' }).click();
    const prompt = page.getByTestId('fragment-edit-dialog');
    const draft = text + '\nUnapplied changes. [Missing](missing.md) [External](https://example.com)';
    await prompt.locator('textarea').fill(draft);
    await prompt.getByRole('button', { name: 'Rendered' }).click();
    const url = page.url();
    await expect(prompt.getByRole('link', { name: 'External' })).toHaveAttribute('target', '_blank');
    const setup = prompt.getByRole('link', { name: 'Setup' });
    await setup.click();
    const guide = prompt.getByRole('region', { name: 'docs/guide.md', exact: true });
    const back = prompt.getByRole('button', { name: 'Back', exact: true });
    await expect(guide.locator('mark')).toHaveText('Setup');
    await expect(guide).toContainText('Read this first.');
    const copy = guide.getByRole('button', { name: 'Import into project' });
    await expect(copy).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(prompt.getByRole('button', { name: 'Apply', exact: true })).toBeHidden();
    const overview = guide.getByRole('link', { name: 'Overview' });
    const content = guide.getByRole('region', { name: 'Source file contents' });
    await overview.focus();
    await overview.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const scroll = await content.evaluate((el) => el.scrollTop);
    expect(scroll).toBeGreaterThan(0);
    await overview.press('Enter');
    const readme = prompt.getByRole('region', { name: 'README.md', exact: true });
    await expect(readme).toContainText('Welcome to the project.');
    await expect(page.getByRole('dialog')).toHaveCount(1);
    const deepLink = page.url();
    expect(decodeURIComponent(deepLink)).toContain('README.md');
    expect(decodeURIComponent(deepLink)).toContain('guide.md#setup');
    expect(decodeURIComponent(deepLink)).not.toContain('Unapplied');
    await page.goBack();
    await expect(overview).toBeFocused();
    expect(await content.evaluate((el) => el.scrollTop)).toBe(scroll);
    await page.goBack();
    await expect(setup).toBeFocused();
    await expect(page).toHaveURL(url);
    await page.goForward();
    await expect(guide.locator('mark')).toHaveText('Setup');
    await page.goForward();
    await expect(readme).toContainText('Welcome to the project.');
    await back.click();
    await expect(guide).toBeVisible();
    const fresh = await page.context().newPage();
    await fresh.goto(deepLink);
    const reader = fresh.getByTestId('fragment-edit-dialog');
    await expect(reader).toContainText('Welcome to the project.');
    await reader.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(reader.locator('mark')).toHaveText('Setup');
    await reader.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(reader.getByRole('link', { name: 'Setup' })).toBeVisible();
    await fresh.close();
    await overview.click();
    await readme.getByRole('button', { name: 'Import into project' }).click();
    await expect(readme).toContainText('Project copy');
    await back.click();
    await expect(copy).toBeVisible();
    await back.click();
    await expect(setup).toBeFocused();
    await setup.press('Enter');
    await copy.click();
    await expect(guide).toContainText('Project copy');
    await expect(copy).toHaveCount(0);
    await back.click();
    await setup.click();
    await expect(guide).toContainText('Project copy');
    await expect(guide.locator('mark')).toHaveText('Setup');
    await guide.getByRole('link', { name: 'Terms' }).click();
    const vocabulary = prompt.getByRole('region', { name: 'prompts/terms.md', exact: true });
    await expect(vocabulary).toContainText('Project vocabulary');
    await back.click();
    await expect(guide).toBeVisible();
    // Escape immediately after Back should return to the prompt, keeping the draft open.
    await page.keyboard.press('Escape');
    await expect(setup).toBeFocused();
    await prompt.getByRole('link', { name: 'Vocabulary' }).click();
    await expect(vocabulary).toContainText('Project vocabulary');
    await page.keyboard.press('Escape');
    await prompt.getByRole('link', { name: 'Missing' }).click();
    await expect(prompt.getByRole('region', { name: 'missing.md', exact: true })).toContainText('Missing');
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(url);
    await prompt.getByRole('button', { name: 'Raw' }).click();
    await expect(prompt.locator('textarea')).toHaveValue(draft);
    expect(git('status', '--porcelain').toString()).toBe('');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('automatically import @ references at startup and when applying edits to CLAUDE.md', async ({ page, agent }) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'studio-auto-reference-'));
  try {
    // Given one explicit Markdown import and one ordinary link in the same section
    const text = '# Project\n\n[PS vocabulary, feature names](@docs/ps-vocabulary.md)\n\n[Guide](docs/guide.md)\n';
    await mkdir(path.join(dir, 'docs'));
    await writeFile(path.join(dir, 'CLAUDE.md'), text);
    await writeFile(path.join(dir, 'docs/ps-vocabulary.md'), 'Project vocabulary');
    await writeFile(path.join(dir, 'docs/guide.md'), 'Reference only');
    await writeFile(path.join(dir, 'docs/check.md'), 'Check the output');
    const git = (...args: string[]) => execFileSync('git', args, { cwd: dir });
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=Tester', '-c', 'user.email=test@example.com', 'commit', '-qm', 'Project instructions');
    await agent.call('open_local_project', { path: dir });
    await page.getByRole('button', { name: 'View startup sequence' }).click();
    const startup = page.getByRole('region', { name: 'Startup instructions' });
    await expect(startup).toContainText('docs/ps-vocabulary.md');
    await expect(startup).not.toContainText('docs/guide.md');

    // When importing startup, Graph opens the vocabulary's editable prompt directly
    await page.getByRole('button', { name: 'Import as project' }).click();
    const graph = page.getByRole('dialog', { name: 'Context graph' });
    await graph.getByRole('button', { name: /prompts\/claude\.md/ }).click();
    const editor = page.getByRole('textbox', { name: 'Prompt markdown' });
    await expect(editor).toHaveValue(text);
    await page.keyboard.press('Alt+2');
    const file = (name: string) => page.locator(`.react-flow__node[data-id="file:docs/${name}.md"]`);
    await expect(file('guide')).toContainText('Source: docs/guide.md');
    await expect(file('ps-vocabulary')).toContainText('Found: docs/ps-vocabulary.md');
    await file('ps-vocabulary').click();
    const contents = page.getByRole('textbox', { name: 'Referenced file contents' });
    await expect(page.getByRole('heading', { name: 'prompts/ps-vocabulary.md' })).toBeVisible();
    await expect(contents).toBeEditable();
    await expect(contents).toHaveValue('Project vocabulary');
    await page.getByRole('button', { name: 'Back to graph' }).click();
    await expect(contents).toHaveCount(0);

    // Then applying a new @ reference imports only that file, without altering the checkout
    await page.keyboard.press('Alt+1');
    await editor.fill(text + '\n@docs/check.md\n');
    const apply = page.getByRole('button', { name: 'Apply changes' });
    await apply.click();
    await expect(apply).toBeDisabled();
    await page.keyboard.press('Alt+2');
    await expect(file('check')).toContainText('Found: docs/check.md');
    await page.reload();
    await expect(file('guide')).toContainText('Source: docs/guide.md');
    await expect(file('check')).toContainText('Found: docs/check.md');
    await file('check').click();
    await expect(page.getByRole('heading', { name: 'docs/check.md' })).toBeVisible();
    await expect(contents).toBeEditable();
    await expect(contents).toHaveValue('Check the output');
    expect(git('status', '--porcelain').toString()).toBe('');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
