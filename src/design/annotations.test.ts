// @module-tag pure
import {
  createBlankPromptDesign,
  parsePromptDesign,
  parsePromptTree,
  type PromptAnnotation,
  tokenizePromptText,
} from '@prompt-studio/prompts';
import { expect, it } from 'vitest';
import { highlightTokens } from '../composing/highlights';
import { runRootVerification } from '../panels/root-verification';
import { readWorkspacePrompt, workspaceFileForDesign } from '../prompt-repo/workspace-document';
import {
  annotationPrinciples,
  moveAnnotations,
  indexSectionAnnotations,
  sameAnnotations,
  validNotes,
  validReplies,
} from './annotations';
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

it('round trips open and resolved comments but derives review principles only from reasoning notes', () => {
  const annotations: PromptAnnotation[] = [
    note,
    { ...note, id: 'question', review: 'open' },
    { ...note, id: 'done', review: 'resolved' },
  ];
  const saved = workspaceFileForDesign({ ...design, annotations }, source, 'Example');
  const loaded = readWorkspacePrompt(saved.text, saved.designText)!;
  expect(loaded.design.annotations).toEqual(annotations);
  expect(loaded.text).toBe(source);
  expect(annotationPrinciples(loaded.design, source)).toEqual([
    expect.objectContaining({ id: 'answer.annotation.source' }),
  ]);
});

it('round trips a change report in the sidecar and detects thread-only changes in drafts', () => {
  const reply = { before: note.quote, after: '', createdAt: '2026-01-15T00:00:00.000Z' };
  const comment = { ...note, review: 'resolved' as const, replies: [reply] };
  const saved = workspaceFileForDesign({ ...design, annotations: [comment] }, source, 'Example');
  const loaded = readWorkspacePrompt(saved.text, saved.designText)!;
  expect(loaded.design.annotations).toEqual([comment]);
  expect(sameAnnotations(loaded.design.annotations!, [comment])).toBe(true);
  expect(sameAnnotations([comment], [{ ...comment, replies: [{ ...reply, after: 'Use citations' }] }])).toBe(false);
  expect(validNotes([comment])).toBe(true);
  expect(validNotes([{ ...comment, replies: [{ ...reply, after: null }] }])).toBe(false);
  expect(validReplies(undefined)).toBe(true);
  expect(validReplies([{ ...reply, createdAt: 'invalid' }])).toBe(false);
});

it.each([
  [{ ...note, start: -1 }],
  [{ ...note, color: 'tan' }],
  [{ ...note, quote: '  ' }],
  [{ ...note, reasoning: '' }],
  [{ ...note, review: 'pending' }],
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

it('counts only attached open comments in the innermost matching section', () => {
  const text = '# Parent\nCite sources\n## Child\nCite sources\n';
  const tree = parsePromptTree({ key: 'example', text, toolNames: [] });
  const parent = tree.children[0];
  const child = parent.children[0];
  const open = { ...note, start: text.lastIndexOf(note.quote), review: 'open' as const };
  const { notesBySection, commentCounts } = indexSectionAnnotations(tree, [
    open,
    { ...open, id: 'second' },
    { ...open, id: 'parent', start: text.indexOf(note.quote) },
    { ...open, id: 'closed', review: 'resolved' },
    { ...open, id: 'missing', start: null },
    { ...open, id: 'stale', start: 0 },
    { ...note, id: 'reasoning', start: open.start },
  ]);
  expect(notesBySection.get(parent.id)?.map((item) => item.id)).toEqual(['parent']);
  expect(notesBySection.get(child.id)?.map((item) => item.id)).toEqual(['source', 'second', 'closed', 'reasoning']);
  expect(commentCounts).toEqual(
    new Map([
      [child.id, 2],
      [parent.id, 1],
    ]),
  );
});

it('orders previews by source position without changing the saved note order', () => {
  const text = '# Sources\nCite sources and link to evidence.';
  const tree = parsePromptTree({ key: 'example', text, toolNames: [] });
  const later = { ...note, id: 'later', quote: 'evidence', start: text.indexOf('evidence') };
  const earlier = { ...note, start: text.indexOf(note.quote) };
  const notes = [later, earlier];
  expect(indexSectionAnnotations(tree, notes).notesBySection.get(tree.children[0].id)).toEqual([earlier, later]);
  expect(notes).toEqual([later, earlier]);
});
