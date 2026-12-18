// @module-tag pure
import { createBlankPromptDesign, type PromptDesign } from '@prompt-studio/prompts';
import { expect, it } from 'vitest';
import { compareBlocks, reconcileNotes } from './refresh-blocks';
const original = '## Access\n\nAllow public reading.\n\nLog the request.';
const { design } = createBlankPromptDesign({ id: 'policy', title: 'Access' });
const policy: PromptDesign = {
  ...design,
  annotations: [
    { id: 'why', start: original.indexOf('public'), quote: 'public', reasoning: 'Public files only.', color: 'mint' },
  ],
};
it('moves the note by its exact offset inside a unique section block', () => {
  const next = '## Access\n\nLog the request.\n\nAllow public reading.';
  expect(compareBlocks(policy, original, next).map((c) => c.kind)).toEqual(['moved', 'moved']);
  expect(reconcileNotes(policy, original, original, next)?.[0].start).toBe(next.indexOf('public'));
});
it.each([
  ['same prefix', original.replace('reading.', 'reading only with permission.')],
  ['repeated text', original + '\n\nAllow public reading.'],
  ['repeated section', original + '\n\n' + original],
  ['changed heading', original.replace('Access', 'Permission')],
  ['heading with the same slug', original.replace('Access', 'Access!')],
  ['deletion', '## Access\n\nLog the request.'],
])('requires explicit reattachment for %s', (_, next) => {
  expect(reconcileNotes(policy, original, original, next)).toEqual([{ ...policy.annotations![0], start: null }]);
});
it('marks ambiguity on either side and never infers an anchor from a diff pair', () => {
  const duplicate = original + '\n\nAllow public reading.';
  expect(compareBlocks(policy, original, duplicate).map((c) => c.kind)).toEqual(
    expect.arrayContaining(['ambiguous', 'duplicated']),
  );
  expect(reconcileNotes(policy, duplicate, original, original)?.[0].start).toBeNull();
  expect(reconcileNotes(policy, original, duplicate, original)?.[0].start).toBeNull();
  expect(compareBlocks(policy, original, original.replace('Allow', 'Forbid'))).toMatchObject([{ kind: 'modified' }]);
  expect(compareBlocks(policy, original, original.replace('Access', 'Other')).map((c) => c.kind)).toEqual(
    expect.arrayContaining(['added', 'removed']),
  );
});
