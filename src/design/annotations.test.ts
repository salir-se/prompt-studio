// @module-tag pure
import {
  createBlankPromptDesign,
  parsePromptDesign,
  type PromptAnnotation,
  tokenizePromptText,
} from '@prompt-studio/prompts';
import { expect, it } from 'vitest';
import { highlightTokens } from '../composing/highlights';
import { runRootVerification } from '../panels/root-verification';
import { readWorkspacePrompt, workspaceFileForDesign } from '../prompt-repo/workspace-document';
import { moveAnnotations } from './annotations';
import { authoredPromptRootsFromHeads, promptDesignProviderKey, serializePromptDesign } from './prompt-design-project';

const note: PromptAnnotation = {
  id: 'source',
  quote: 'Cite sources',
  start: 0,
  color: 'sky',
  reasoning: 'Let readers check every claim.',
};
const { design } = createBlankPromptDesign({ id: 'answer', title: 'Answer' });
const source = 'Cite sources for {{topic}}.';

it('round trips notes through the project sidecar without changing any Markdown bytes', () => {
  const saved = workspaceFileForDesign({ ...design, annotations: [note] }, source, 'Example');
  expect(saved.text).toBe(source);
  const loaded = readWorkspacePrompt(saved.text, saved.designText);
  expect(loaded?.design.annotations).toEqual([note]);
  expect(loaded?.text).toBe(source);
  const clean = workspaceFileForDesign(design, source, 'Example');
  expect(loaded?.design.verificationProfiles).toEqual(
    readWorkspacePrompt(clean.text, clean.designText)?.design.verificationProfiles,
  );
});

it.each([
  [{ ...note, start: -1 }],
  [{ ...note, color: 'tan' }],
  [{ ...note, quote: '  ' }],
  [{ ...note, reasoning: '' }],
  [note, note],
])('rejects invalid reasoning metadata %j', (...annotations) => {
  expect(() => parsePromptDesign(JSON.stringify({ ...design, annotations }))).toThrow();
});

it('moves highlights between edits and handles repeated text using the typing position', () => {
  const prefix = '📖 Read.\n';
  expect(moveAnnotations([note], source, prefix + source)[0].start).toBe(prefix.length);
  expect(moveAnnotations([note], source, source + '!')[0]).toEqual(note);
  expect(moveAnnotations([note], source, 'Cite evidence.')[0].start).toBeNull();
  const repeated = 'Cite sources. Cite sources.';
  const second = { ...note, start: 14, id: 'second' };
  const moved = moveAnnotations([note, second], repeated, 'Cite sources.', 0);
  expect(moved.map((item) => item.start)).toEqual([null, 0]);
  expect(moveAnnotations([note], source, 'Cite sources. ' + source, 14)[0].start).toBe(14);
});

it('preserves syntax and the exact text partition across overlapping multi-line notes', () => {
  const text = 'Cite sources\nfor {{topic}}.';
  const other = { ...note, id: 'details', start: 5, quote: 'sources\nfor {{topic', color: 'mint' as const };
  const tokens = highlightTokens(tokenizePromptText(text, { variables: ['topic'], tools: [] }), text, [note, other]);
  expect(tokens.map((token) => token.text).join('')).toBe(text);
  expect(tokens).toContainEqual(
    expect.objectContaining({ text: 'sources', highlight: { color: 'mint', indices: [0, 1] } }),
  );
  expect(tokens).toContainEqual(
    expect.objectContaining({ kind: 'variable', text: '{{topic', highlight: { color: 'mint', indices: [1] } }),
  );
});

it('includes only exact matches in whole-prompt review and flags obsolete notes locally', () => {
  const stale = { ...note, id: 'old', quote: 'Remove this', reasoning: 'Obsolete reason' };
  const [root] = authoredPromptRootsFromHeads(
    new Map([
      [design.id, source],
      [promptDesignProviderKey(design.id), serializePromptDesign({ ...design, annotations: [note, stale] })],
    ]),
  ).roots;
  const run = runRootVerification(root, source)!;
  expect(run.text).toBe(source);
  expect(run.findings.filter((f) => f.source === 'deterministic' && f.ruleId === 'annotation-anchor')).toMatchObject([
    { subject: stale.id, severity: 'warning' },
  ]);
  const whole = run.sections.find((section) => section.profile.scope === 'consolidated')!;
  expect(whole.profile.principles.map((p) => p.statement).join(' ')).toContain(note.reasoning);
  expect(JSON.stringify(run.profiles)).not.toContain(stale.reasoning);
  expect(JSON.stringify(root.design?.verificationProfiles)).not.toContain(note.reasoning);
});
