// @module-tag pure
import { createBlankPromptDesign, parsePromptDesign, type PromptDesign } from '@prompt-studio/prompts';
import { expect, it } from 'vitest';
import { moveAnnotations } from '../design/annotations';
import { blockCoverage } from './block-coverage';

const { design } = createBlankPromptDesign({ id: 'answer', title: 'Answer' });
const source = '# Rules\n\nUse evidence here.\n\nUse evidence there.\n\n- One\n- Two\n';
const profileId = design.verificationProfiles.find((profile) => profile.scope === 'consolidated')!.id;
const link = {
  annotationId: 'why',
  baseline: 'Use evidence there.',
  criterion: { profileId, id: 'reason' },
  checks: [{ profileId, id: 'literal' }],
};
const linked: PromptDesign = parsePromptDesign(
  JSON.stringify({
    ...design,
    annotations: [
      {
        id: 'why',
        quote: 'Use evidence',
        start: source.lastIndexOf('Use evidence'),
        reasoning: 'Readers need sources.',
        color: 'mint',
      },
    ],
    verificationProfiles: design.verificationProfiles.map((profile) => ({
      ...profile,
      principles: [
        {
          id: 'reason',
          statement: 'Provide verifiable citations.',
          version: 1,
          owner: 'configuration',
          severity: 'warning',
          allowedCustomization: 'Editable',
          sectionIds: [],
        },
      ],
      deterministicRules: [
        { id: 'literal', kind: 'required-output-literal', literal: 'there', severity: 'error', enforcement: 'edit' },
      ],
    })),
    blockLinks: [link],
  }),
);
function after(text: string) {
  return blockCoverage({ ...linked, annotations: moveAnnotations(linked.annotations!, source, text) }, text);
}
it('excludes headings, metadata and separators, and parses nested lists, tables and fences once', () => {
  const text = [
    '---',
    'title: Hello',
    '---',
    '# Main',
    'Hello',
    '',
    '---',
    '',
    '## Child',
    '- First',
    '  - Nested',
    '- Second',
    '',
    '~~~md',
    '# Heading',
    '- A',
    '- B',
    '~~~',
    '',
    '| A | B |',
    '|---|---|',
    '| a | b |',
  ].join('\r\n');
  const { blocks } = blockCoverage(design, text);
  expect(blocks.map((b) => b.kind)).toEqual(['paragraph', 'item', 'item', 'item', 'code', 'table']);
  expect(blocks.map((b) => text.slice(b.start, b.end))).toEqual(blocks.map((b) => b.text));
  expect(blocks[0].sectionId).not.toBe(blocks[1].sectionId);
  expect(blockCoverage(design, text, blocks[1].sectionId!).blocks).toHaveLength(5);
});
it('matches a repeated quote at its applied position and keeps unrelated additions uncovered', () => {
  const { blocks, detached } = after(source + '- Three\n');
  expect(detached).toEqual([]);
  expect(blocks.map((b) => b.status)).toEqual(['uncovered', 'covered', 'uncovered', 'uncovered', 'uncovered']);
  expect(blocks[1].annotations[0].checks?.[0].present).toBe(true);
  expect(after(source.replace('Use evidence here.', 'More instructions.\n\nUse evidence here.')).blocks[2].status).toBe(
    'covered',
  );
});
it('uses the intact line when unrelated paragraphs move across a repeated quote', () => {
  const reordered = '# Rules\n\n- One\n- Two\n\nUse evidence there.\n\nUse evidence here.\n';
  const moved = after(reordered);
  expect(moved.blocks.filter((block) => block.status === 'covered').map((block) => block.text)).toEqual([
    'Use evidence there.',
  ]);
  expect(moved.detached).toEqual([]);
  const ambiguous = '# Rules\n\n- One\n\nUse evidence there.\n\nUse evidence there.\n';
  expect(after(ambiguous).detached).toHaveLength(1);
});

it('detects local changes and missing requirements even if the required literal appears elsewhere', () => {
  const revised = source.replace('there.', 'again.') + '- there\n';
  expect(after(revised).blocks[1].status).toBe('changed');
  expect(blockCoverage({ ...linked, verificationProfiles: [] }, source).blocks[1].status).toBe('changed');
  expect(after(source.replace('there.', 'there again.')).blocks[1].status).toBe('changed');
});
it('reports detached notes, missing annotations and incompatible spans without guessing a location', () => {
  expect(after(source.replace('Use evidence there.', 'Removed.')).detached).toHaveLength(1);
  expect(blockCoverage({ ...linked, annotations: [] }, source).detached).toHaveLength(1);
  const spanning = { ...linked.annotations![0], quote: 'here.\n\nUse', start: source.indexOf('here.') };
  expect(blockCoverage({ ...linked, annotations: [spanning] }, source).detached).toHaveLength(1);
  expect(() => parsePromptDesign(JSON.stringify({ ...linked, blockLinks: [link, link] }))).toThrow();
});

it.each([
  ['## Options\n\nConsider the available\nMVP: one or more options.', 'answer#options'],
  ['## Options\n\nConsider the available MVP: one or more options.', 'answer#options'],
  ['## Options\r\nConsider the available\r\nMVP: one or more options.', 'answer#options'],
  ['## Options\n\nConsider the available\n\nMVP: one or more options.', 'answer#mvp'],
  ['FIRST SECTION: Try this.\r\nMVP: one or more options.', 'answer#mvp'],
])('resolves a scoped rationale and literal across Markdown and label boundaries in %s', (text, sectionId) => {
  const { blocks } = blockCoverage(linked, text);
  expect(blocks.every((block) => block.sectionId !== null)).toBe(true);
  const passage = blocks.at(-1)!;
  expect(passage.sectionId).toBe(sectionId);
  expect(text.slice(passage.start, passage.end)).toBe(passage.text);
  const profile = linked.verificationProfiles.find((item) => item.id === profileId)!;
  const scoped: PromptDesign = {
    ...linked,
    annotations: [{ ...linked.annotations![0], quote: 'one or more', start: text.indexOf('one or more') }],
    verificationProfiles: [
      {
        ...profile,
        scope: 'section',
        sectionId,
        deterministicRules: [
          {
            id: 'literal',
            kind: 'required-output-literal',
            literal: 'options',
            severity: 'error',
            enforcement: 'edit',
          },
        ],
      },
    ],
    blockLinks: [{ ...link, baseline: passage.text }],
  };
  expect(blockCoverage(scoped, text, sectionId)).toMatchObject({
    blocks: [{ status: 'covered', annotations: [{ criterion: { id: 'reason' }, checks: [{ present: true }] }] }],
    detached: [],
  });
});
