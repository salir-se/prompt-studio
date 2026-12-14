// @module-tag pure
import { validatePromptDesign } from '@prompt-studio/prompts';
import { expect, it } from 'vitest';
import { annotationPrinciples, attached } from '../design/annotations';
import { workflowProblems } from '../design/design-scope';
import { authoredPromptRootsFromHeads, promptDesignProviderKey } from '../design/prompt-design-project';
import { formatMarkdown } from '../formatting/prompt';
import { runRootVerification } from '../panels/root-verification';
import { validateProjectDefinitions } from './project-definitions';
import { skillExample } from './skill-example';
import { readWorkspacePrompt } from './workspace-document';

const archive = skillExample();
function file(path: string) {
  const entry = archive.files.find((candidate) => candidate.path === path);
  if (!entry) throw new Error(`Sample project is missing ${path}`);
  return Buffer.from(entry.base64, 'base64').toString('utf8');
}
const text = file('skills/prompt-studio/SKILL.md');
const { design } = readWorkspacePrompt(text, file('skills/prompt-studio/SKILL.design.json'))!;

it('ships the same formatted examples and note positions that Studio saves', () => {
  expect(formatMarkdown(text, design.annotations)).toEqual({ text, notes: design.annotations, warnings: [] });
});

it('loads the skill with matching section designs, verification scopes and renderable workflows', async () => {
  const definitions = validateProjectDefinitions(JSON.parse(file('.prompt-studio/project.json')));
  expect(definitions.tools.map((tool) => tool.name).sort()).toEqual([...design.tools].sort());
  expect(validatePromptDesign(design, text)).toEqual([]);
  expect(await workflowProblems(design)).toEqual([]);
});

it('keeps reasoning attached for review and out of the instructions delivered to clients', () => {
  const notes = design.annotations ?? [];
  expect(notes.length).toBeGreaterThan(0);
  for (const note of notes) {
    expect(attached(note, text), note.quote).toBe(true);
    expect(text).not.toContain(note.reasoning);
  }
  expect(annotationPrinciples(design, text)).toHaveLength(notes.length);
});

it('rejects undefined variables and missing tool guidance in edited copies', () => {
  const { roots, errors } = authoredPromptRootsFromHeads(
    new Map([
      [design.id, text],
      [promptDesignProviderKey(design.id), JSON.stringify(design)],
    ]),
  );
  expect(errors).toEqual([]);
  const verify = (markdown: string) => runRootVerification(roots[0], markdown);
  expect(verify(text)?.findings).toEqual([]);
  expect(verify(text + '\nUse {{undefined_input}}.')?.findings).toContainEqual(
    expect.objectContaining({ severity: 'error', message: expect.stringContaining('undefined_input') }),
  );
  for (const name of ['list_targets', 'run_checks']) {
    const broken = text.replaceAll(name, 'unknown_tool');
    expect(verify(broken)?.findings).toContainEqual(
      expect.objectContaining({
        severity: 'error',
        message: expect.stringContaining(name),
      }),
    );
  }
});
