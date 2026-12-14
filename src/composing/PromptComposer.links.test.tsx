// @module-tag dom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StudioLinks, useLinkReady } from '../hooks/studio-links';
import { LinkedEditDialog } from './SectionEditDialog';
import { PromptComposer } from './PromptComposer';

const source = 'Always specify units.';
const comment = {
  id: 'existing',
  start: 15,
  quote: 'units',
  reasoning: 'Use metric.',
  color: 'mint',
  review: 'open',
} as const;

afterEach(() => history.replaceState(null, '', location.pathname));

function open(link: string, section = false) {
  history.replaceState(null, '', '#studio?' + link);
  const change = vi.fn();
  function Editor() {
    useLinkReady(true);
    return (
      <PromptComposer
        sectionEditor={section ? { ariaLabel: 'Output markdown', modeToggle: null } : undefined}
        text={source}
        variables={[]}
        tools={[]}
        annotations={[comment]}
        onChange={change}
        onAnnotationsChange={change}
      />
    );
  }
  render(
    <StudioLinks>
      <Editor />
    </StudioLinks>,
  );
  return change;
}

it.each([false, true])('links to a review thread and its editor without changing it (section %s)', async (section) => {
  const change = open('compose=edit&note=existing', section);
  const dialog = within(await screen.findByRole('dialog', { name: 'Edit comment' }));
  expect(dialog.getByRole('textbox', { name: 'Review comment' })).toHaveValue(comment.reasoning);
  fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(location.hash).toBe('#/notes/existing'));
  expect(screen.getByText('Open comment')).toBeVisible();
  expect(change).not.toHaveBeenCalled();
});

it('links only the coordinates of a new comment and never its content', async () => {
  const change = open('compose=comment&selection=0-6');
  const dialog = within(await screen.findByRole('dialog', { name: 'Add comment' }));
  expect(dialog.getByText('Always')).toBeVisible();
  fireEvent.change(dialog.getByRole('textbox', { name: 'Review comment' }), { target: { value: 'private' } });
  expect(location.hash).toBe('#/?compose=comment&selection=0-6');
  expect(change).not.toHaveBeenCalled();
});

it.each(['compose=comment&selection=0-200', 'compose=annotate&selection=4-1', 'compose=edit&note=missing'])(
  'ignores stale links without staging a note (%s)',
  async (link) => {
    const change = open(link);
    await waitFor(() => expect(location.hash).not.toContain('compose'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(change).not.toHaveBeenCalled();
  },
);

it('opens the jump dialog without changing the document', async () => {
  const change = open('compose=jump');
  expect(await screen.findByRole('dialog', { name: 'Jump to section' })).toBeVisible();
  expect(change).not.toHaveBeenCalled();
});

it('loads the rendered section and allows switching back to its untouched markdown', async () => {
  history.replaceState(null, '', '#studio?preview=1');
  const apply = vi.fn();
  render(
    <StudioLinks>
      <LinkedEditDialog open title="Review" initialText={source} onApply={apply} onCancel={vi.fn()} />
    </StudioLinks>,
  );
  const dialog = within(await screen.findByRole('dialog'));
  expect(dialog.getByRole('button', { name: 'Rendered' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(dialog.getByRole('button', { name: 'Raw' }));
  expect(dialog.getByRole('textbox')).toHaveValue(source);
  expect(apply).not.toHaveBeenCalled();
});
