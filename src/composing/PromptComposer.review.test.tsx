// @module-tag dom
import type { PromptAnnotation } from '@prompt-studio/prompts';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { PromptComposer } from './PromptComposer';

const source = 'Always specify units.';
const reasoning: PromptAnnotation = {
  id: 'existing',
  start: 0,
  quote: 'Always',
  reasoning: 'Avoid ambiguity.',
  color: 'amber',
};
const comment: PromptAnnotation = {
  id: 'change',
  start: 15,
  quote: 'units',
  reasoning: 'Which units?',
  color: 'sky',
  review: 'open',
};

function setup(initial: readonly PromptAnnotation[]) {
  const change = vi.fn();
  const write = vi.fn();
  function Editor() {
    const [notes, setNotes] = useState(initial);
    return (
      <PromptComposer
        text={source}
        variables={[]}
        tools={[]}
        annotations={notes}
        onChange={write}
        onAnnotationsChange={(next) => {
          change(next);
          setNotes(next);
        }}
      />
    );
  }
  render(<Editor />);
  return { change, write, user: userEvent.setup() };
}

it('anchors feedback to the selected words and keeps reasoning notes and instructions unchanged', async () => {
  const { change, write, user } = setup([reasoning]);
  const button = screen.getByRole('button', { name: 'Add comment' });
  expect(button).toBeDisabled();
  const editor = screen.getByRole('textbox', { name: 'Prompt markdown' }) as HTMLTextAreaElement;
  editor.setSelectionRange(15, 20);
  fireEvent(editor, new Event('selectionchange'));
  await user.click(button);
  const dialog = within(await screen.findByRole('dialog', { name: 'Add comment' }));
  expect(dialog.getByText('units')).toBeVisible();
  const save = dialog.getByRole('button', { name: 'Save comment' });
  expect(save).toBeDisabled();
  await user.type(dialog.getByRole('textbox', { name: 'Review comment' }), 'Which units?');
  await user.click(save);
  expect(change).toHaveBeenCalledExactlyOnceWith([reasoning, { ...comment, id: expect.any(String) }]);
  expect(write).not.toHaveBeenCalled();
  expect(editor).toHaveValue(source);
  expect(screen.getByText('1 unresolved')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Notes 2' })).toHaveAccessibleDescription('1 open');
});

it('closes an open comment without changing another note', async () => {
  const { change, user } = setup([comment, reasoning]);
  await user.click(screen.getByRole('button', { name: 'Notes 2' }));
  expect(screen.getByText('Open comment')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Close' }));
  expect(change).toHaveBeenLastCalledWith([reasoning]);
  expect(screen.queryByText('1 unresolved')).toBeNull();
  expect(screen.queryByText(comment.reasoning)).toBeNull();
});

it('does not expose review actions for plain reasoning notes or read-only comments', async () => {
  const user = userEvent.setup();
  render(
    <PromptComposer text={source} variables={[]} tools={[]} annotations={[reasoning, comment]} onChange={vi.fn()} />,
  );
  await user.click(screen.getByRole('button', { name: 'Notes 2' }));
  expect(screen.getByText('Open comment')).toBeVisible();
  expect(screen.queryByRole('button', { name: /^Close$|Resolve|Reopen|Add comment/ })).toBeNull();
});

it('closes a detached resolved review together with every agent reply', async () => {
  const resolved: PromptAnnotation = {
    ...comment,
    review: 'resolved',
    start: null,
    replies: [
      { before: 'units', after: '<metric units>', createdAt: '2026-01-21T11:25:00Z' },
      { before: '<metric units>', after: '', createdAt: '2026-01-21T11:30:00Z' },
    ],
  };
  const { change, user } = setup([resolved, reasoning]);
  await user.click(screen.getByRole('button', { name: 'Notes 2' }));
  const thread = within(screen.getByText(comment.reasoning).closest('article')!);
  expect(thread.getByText('Resolved comment')).toBeVisible();
  const replies = within(thread.getByRole('list', { name: 'Agent replies' })).getAllByRole('listitem');
  expect(replies).toHaveLength(2);
  expect(within(replies[0]).getByText('Changes report')).toBeVisible();
  expect(within(replies[0]).getByText('units')).toBeVisible();
  expect(within(replies[0]).getByText('<metric units>')).toBeVisible();
  expect(within(replies[1]).getByText('Passage removed.')).toBeVisible();
  await user.click(thread.getByRole('button', { name: 'Close' }));
  expect(change).toHaveBeenLastCalledWith([reasoning]);
  expect(screen.queryByText('Changes report')).toBeNull();
  expect(screen.queryByText(comment.reasoning)).toBeNull();
});
