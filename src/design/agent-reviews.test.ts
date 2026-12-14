// @module-tag pure
import { expect, it } from 'vitest';
import type { PromptAnnotation } from '@prompt-studio/prompts';
import { agentAnnotations } from './agent-reviews';

function open(quote: string, start = 0): PromptAnnotation {
  return { id: quote, quote, start, color: 'sky', reasoning: 'Please clarify', review: 'open' };
}

it('only replies to changed highlights, preserving duplicate quotes between edits and ignoring detached notes', () => {
  const text = 'First. Keep. Last. Keep.';
  const first = open('First.');
  const notes = [
    first,
    open('Keep.', 7),
    open('Last.', 13),
    { ...first, start: null },
    { ...first, review: undefined },
    { ...first, review: 'resolved' as const },
  ];
  const next = agentAnnotations(notes, text, 'Updated. Keep. Revised. Keep.');
  expect(next[0]).toMatchObject({
    quote: 'Updated.',
    start: 0,
    review: 'resolved',
    replies: [{ before: 'First.', after: 'Updated.' }],
  });
  expect(next[1]).toEqual(open('Keep.', 9));
  expect(next[2]).toMatchObject({ quote: 'Revised.', start: 15, review: 'resolved' });
  for (const note of next.slice(3)) expect(note.replies).toBeUndefined();
});

it('records insertions inside a selection and leaves adjacent insertions alone', () => {
  const note = open('Check status');
  expect(agentAnnotations([note], note.quote, 'Check order status')[0]).toMatchObject({
    quote: 'Check order status',
    review: 'resolved',
  });
  expect(agentAnnotations([note], note.quote, 'Now Check status please')[0]).toEqual({ ...note, start: 4 });
});

it('keeps the original quote for deletions and ignores unchanged and moved passages', () => {
  const note = open('Check status');
  expect(agentAnnotations([note], note.quote, '')[0]).toMatchObject({
    quote: note.quote,
    start: null,
    review: 'resolved',
    replies: [{ before: note.quote, after: '' }],
  });
  expect(agentAnnotations([note], note.quote, note.quote)).toEqual([note]);
  expect(agentAnnotations([note], 'Check status. Ask for ID.', 'Ask for ID. Check status.')).toEqual([
    { ...note, start: 12 },
  ]);
});
