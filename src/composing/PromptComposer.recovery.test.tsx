// @module-tag dom
import type { PromptAnnotation } from '@prompt-studio/prompts';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { expect, it, vi } from 'vitest';
import { StudioLinks } from '../hooks/studio-links';
import { PromptComposer, type PromptComposerHandle } from './PromptComposer';

const sessions = new Map<string, unknown>();
vi.mock('@prompt-studio/prompt-graph-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@prompt-studio/prompt-graph-ui')>()),
  readSession: async (key: string) => sessions.get(key),
  writeSession: async (key: string, value: unknown) =>
    value === undefined ? sessions.delete(key) : sessions.set(key, structuredClone(value)),
}));

const source = 'Always specify units.';
const note: PromptAnnotation = {
  id: 'existing',
  start: 15,
  quote: 'units',
  reasoning: 'Use metric.',
  color: 'mint',
};

async function open(key: string, annotations: PromptAnnotation[] = [], text = source, section = false) {
  const change = vi.fn();
  const writer = createRef<PromptComposerHandle>();
  const { unmount } = render(
    <StudioLinks>
      <PromptComposer
        ref={writer}
        sessionKey={section ? undefined : key}
        annotationSessionKey={section ? key : undefined}
        sectionEditor={section ? { ariaLabel: 'Output markdown', modeToggle: null } : undefined}
        text={text}
        variables={[]}
        tools={[]}
        annotations={annotations}
        onChange={vi.fn()}
        onAnnotationsChange={change}
      />
    </StudioLinks>,
  );
  await waitFor(() => expect(writer.current?.restoringAnnotation?.()).toBe(false));
  return { change, unmount, writer };
}

it('restores a private review dialog only in its original tab and clears it on Cancel', async () => {
  const user = userEvent.setup();
  const first = await open('tab/project/skill');
  const field = screen.getByRole('textbox', { name: 'Prompt markdown' }) as HTMLTextAreaElement;
  field.setSelectionRange(15, 20);
  fireEvent(field, new Event('selectionchange'));
  await user.click(screen.getByRole('button', { name: 'Add comment' }));
  await user.type(screen.getByRole('textbox', { name: 'Review comment' }), 'Which units?');
  await user.click(screen.getByRole('radio', { name: 'rose' }));
  expect(first.change).not.toHaveBeenCalled();
  first.unmount();

  const other = await open('other/project/skill');
  expect(screen.queryByRole('dialog')).toBeNull();
  other.unmount();
  const restored = await open('tab/project/skill');
  expect(restored.writer.current?.editingAnnotation()).toBe(true);
  expect(screen.getByRole('textbox', { name: 'Review comment' })).toHaveValue('Which units?');
  expect(screen.getByRole('radio', { name: 'rose' })).toBeChecked();
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(restored.change).not.toHaveBeenCalled();
  restored.unmount();
  await open('tab/project/skill');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('restores a section note as a separate copy when another edit changed its text and source', async () => {
  const user = userEvent.setup();
  const key = 'tab/project/skill/output';
  const first = await open(key, [note], source, true);
  await user.click(screen.getByRole('button', { name: 'Notes 1' }));
  await user.click(screen.getByRole('button', { name: 'Edit' }));
  const reasoning = screen.getByRole('textbox', { name: 'Reasoning' });
  await user.clear(reasoning);
  await user.type(reasoning, 'Use kilometres.');
  first.unmount();

  const updated = { ...note, start: null, reasoning: 'Other author' };
  const restored = await open(key, [updated], 'Be precise.', true);
  expect(screen.getByRole('textbox', { name: 'Reasoning' })).toHaveValue('Use kilometres.');
  expect(screen.getByRole('alert')).toHaveTextContent('changed');
  expect(screen.queryByRole('button', { name: 'Delete note' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Save a copy' }));
  expect(restored.change).toHaveBeenCalledExactlyOnceWith([
    updated,
    {
      ...note,
      id: expect.not.stringMatching(/^existing$/),
      start: null,
      reasoning: 'Use kilometres.',
    },
  ]);
  restored.unmount();
  await open(key, [updated], 'Be precise.', true);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('preserves both edits of the same comment when only its contents changed', async () => {
  const user = userEvent.setup();
  const key = 'tab/project/concurrent';
  const review = { ...note, review: 'open' as const };
  const first = await open(key, [review]);
  await user.click(screen.getByRole('button', { name: 'Notes 1' }));
  await user.click(screen.getByRole('button', { name: 'Edit' }));
  const comment = screen.getByRole('textbox', { name: 'Review comment' });
  await user.type(comment, ' Clarify the rounding.');
  first.unmount();

  const newer = { ...review, reasoning: 'Use centimetres.' };
  const second = await open(key, [newer]);
  expect(screen.queryByRole('button', { name: 'Close thread' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Save a copy' }));
  expect(second.change).toHaveBeenCalledExactlyOnceWith([
    newer,
    {
      ...review,
      id: expect.not.stringMatching(/^existing$/),
      reasoning: 'Use metric. Clarify the rounding.',
    },
  ]);
});

it('retains the agent reply when a section comment edit is resumed after refresh', async () => {
  const user = userEvent.setup();
  const key = 'tab/project/skill/thread';
  const review: PromptAnnotation = {
    ...note,
    review: 'resolved',
    replies: [{ before: 'scales', after: 'units', createdAt: '2026-01-21T11:25:00Z' }],
  };
  const first = await open(key, [review], source, true);
  await user.click(screen.getByRole('button', { name: 'Notes 1' }));
  expect(screen.getByText('Changes report')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Edit' }));
  await user.type(screen.getByRole('textbox', { name: 'Review comment' }), ' Confirm precision.');
  first.unmount();

  const restored = await open(key, [review], source, true);
  await user.click(screen.getByRole('button', { name: 'Save comment' }));
  expect(restored.change).toHaveBeenCalledExactlyOnceWith([{ ...review, reasoning: 'Use metric. Confirm precision.' }]);
});

it('keeps a private draft when the link requests a new comment on a different range', async () => {
  const key = 'tab/project/linked';
  sessions.set('annotation:' + key, { source, note });
  history.replaceState(null, '', '#studio?compose=comment&selection=0-6');
  try {
    const restored = await open(key);
    expect(screen.getByRole('textbox', { name: 'Reasoning' })).toHaveValue(note.reasoning);
    expect(restored.change).not.toHaveBeenCalled();
    expect(sessions.get('annotation:' + key)).toEqual({ source, note });
  } finally {
    history.replaceState(null, '', location.pathname);
  }
});
