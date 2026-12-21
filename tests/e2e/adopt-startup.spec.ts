import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from './helpers/mcp-studio-fixture';

test('add one Claude Code instruction to the open project without replacing its loading sequence', async ({
  page,
  agent,
}) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'studio-adopt-startup-'));
  try {
    // Given a project with an existing prompt, a saved plan and two Claude Code instructions
    const instructions = '# Review instructions\n\nCheck the requested changes.';
    const contextGraph = { entryPoints: ['main'], edges: [] };
    const files = {
      'prompts/main.md': 'Original prompt',
      'CLAUDE.md': 'Check the tests.',
      '.claude/rules/check.md': instructions,
      '.prompt-studio/project.json': JSON.stringify({
        format: 'prompt-studio-project@1',
        name: 'Review project',
        variables: [],
        tools: [],
        contextGraph,
      }),
    };
    for (const [file, text] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
      await writeFile(path.join(dir, file), text);
    }
    const git = (...args: string[]) => execFileSync('git', args, { cwd: dir });
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=Tester', '-c', 'user.email=test@example.com', 'commit', '-qm', 'Initial project');
    const { projectId } = await agent.json<{ projectId: string }>('open_local_project', { path: dir });
    await expect(page.getByTestId('prompt-root-main')).toBeVisible();

    // When the author picks a rule instead of the first startup file and reviews it before saving
    await page.getByRole('button', { name: 'Add existing', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Add an existing prompt' });
    await dialog.getByRole('button', { name: 'Claude Code loading sequence' }).click();
    const picker = page.getByRole('dialog', { name: 'Claude Code loading sequence' });
    const file = picker.getByLabel('Instruction file');
    await expect(file).toContainText('CLAUDE.md');
    await file.selectOption('.claude/rules/check.md');
    await picker.getByRole('button', { name: 'Use selected file' }).click();
    await expect(picker).toBeHidden();
    await expect(dialog.getByRole('textbox', { name: 'Existing prompt' })).toHaveValue(instructions);
    await dialog.getByLabel('Adoption input').fill('A proposed code change');
    await dialog.getByLabel('Adoption output').fill('Review notes');
    await dialog.getByRole('button', { name: 'Save and verify' }).click();
    await expect(dialog).toBeHidden();

    // Then only the selected prompt is added, preserving the original plan, prompt and source checkout
    await page.reload();
    await expect(page.getByTestId('prompt-root-review-instructions')).toBeVisible();
    const project = await page.evaluate(async () => {
      const token = document.querySelector('meta[name="studio-token"]')?.getAttribute('content') ?? '';
      const response = await fetch('/__studio/prompt-repo', { headers: { 'x-studio-token': token } });
      if (!response.ok) throw new Error(`Project readback failed (${response.status}).`);
      return response.json();
    });
    expect(project).toMatchObject({
      projectId,
      documents: [
        { path: 'prompts/main.md', text: files['prompts/main.md'] },
        { path: 'prompts/review-instructions.md', text: instructions },
      ],
      definitions: { contextGraph, documentSources: { 'review-instructions': ['.claude/rules/check.md'] } },
    });
    expect(git('status', '--porcelain').toString()).toBe('');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
