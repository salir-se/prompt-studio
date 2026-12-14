// @module-tag dom
import { readSession, writeSession } from '@prompt-studio/prompt-graph-ui';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { usePanelState } from './use-panel-state';
import { usePromptDraft, usePromptSaveShortcut } from './use-prompt-draft';

vi.mock('@prompt-studio/prompt-graph-ui', () => ({ readSession: vi.fn(), writeSession: vi.fn() }));

afterEach(() => {
  vi.resetAllMocks();
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const initial = { rootId: 'research', text: 'Original instructions', originalText: 'Original instructions' };

it('keeps writing local until Apply and refuses to overwrite a newer source', () => {
  const onApply = vi.fn();
  const onError = vi.fn();
  const { result, rerender } = renderHook(({ document }) => usePromptDraft({ document, onApply, onError }), {
    initialProps: { document: initial },
  });
  act(() => result.current.change('My revised instructions'));
  expect(onApply).not.toHaveBeenCalled();
  act(() => result.current.apply());
  expect(onApply).toHaveBeenCalledWith('My revised instructions', 'edit prompt instructions');
  act(() => result.current.change('Unapplied instructions'));
  rerender({ document: { ...initial, text: 'Newer source from another editor' } });
  expect(result.current.text).toBe('Unapplied instructions');
  expect(result.current.stale).toBe(true);
  act(() => result.current.apply());
  expect(onApply).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenCalledWith(expect.stringContaining('changed while you were writing'));
});

it('retains a draft when navigation is cancelled and discards it only after confirmation', () => {
  const confirm = vi.fn(() => false);
  vi.stubGlobal('confirm', confirm);
  const { result } = renderHook(() => {
    const draft = usePromptDraft({ document: initial, onApply: vi.fn(), onError: vi.fn() });
    return { draft, panels: usePanelState(draft) };
  });
  act(() => result.current.draft.change('Keep this work'));
  act(() => {
    result.current.panels.openPanel('variables');
  });
  expect(result.current.panels.activePanel).toBeNull();
  expect(result.current.draft.text).toBe('Keep this work');
  const exit = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(exit);
  expect(exit.defaultPrevented).toBe(true);
  confirm.mockReturnValue(true);
  act(() => {
    result.current.panels.openPanel('variables');
  });
  expect(result.current.panels.activePanel).toBe('variables');
  expect(result.current.draft.text).toBe(initial.text);
  expect(result.current.draft.dirty).toBe(false);
});

it('keeps resolver variants and documents separate', () => {
  const { result, rerender } = renderHook(
    ({ document }) => usePromptDraft({ document, onApply: vi.fn(), onError: vi.fn() }),
    { initialProps: { document: { ...initial, variantSymbol: 'one' } } },
  );
  act(() => result.current.change('Variant one draft'));
  rerender({ document: { ...initial, variantSymbol: 'two', text: 'Variant two source' } });
  expect(result.current.text).toBe('Variant two source');
  expect(result.current.dirty).toBe(false);
});

it.each(['dialog', 'menu'])('keeps the underlying panel open when Escape belongs to a nested %s', (role) => {
  const { result } = renderHook(() => usePanelState());
  act(() => {
    result.current.openPanel('variables');
  });
  const overlay = document.createElement('div');
  overlay.setAttribute('role', role);
  const input = document.createElement('input');
  overlay.append(input);
  document.body.append(overlay);
  try {
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(result.current.activePanel).toBe('variables');
  } finally {
    overlay.remove();
  }
});

it('leaves Save to IME composition before applying the active writing draft', () => {
  const apply = vi.fn();
  renderHook(() => usePromptSaveShortcut(true, { stale: false, apply }));
  act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, isComposing: true })));
  expect(apply).not.toHaveBeenCalled();
  act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true })));
  expect(apply).toHaveBeenCalledTimes(1);
});

it.each(['role="dialog"', 'role="menu"', 'data-studio-panels'])(
  'leaves Save inside an overlay (%s) to that overlay',
  (attributes) => {
    const apply = vi.fn();
    renderHook(() => usePromptSaveShortcut(true, { stale: false, apply }));
    const container = document.createElement('div');
    container.innerHTML = `<div ${attributes}><input aria-label="Overlay input" /></div>`;
    document.body.append(container);
    try {
      act(() =>
        container
          .querySelector('input')!
          .dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })),
      );
      expect(apply).not.toHaveBeenCalled();
    } finally {
      container.remove();
    }
  },
);

it('restores draft highlights on text undo and guards note-only changes against newer metadata', () => {
  const note = { id: 'why', start: 0, quote: 'Original', color: 'mint' as const, reasoning: 'Preserve intent.' };
  const onApply = vi.fn();
  const onError = vi.fn();
  const { result, rerender } = renderHook(
    ({ annotations }) => usePromptDraft({ document: initial, annotations, onApply, onError }),
    {
      initialProps: { annotations: [note] },
    },
  );
  act(() => result.current.change('Different instructions'));
  expect(result.current.notes[0].start).toBeNull();
  act(() => result.current.change(initial.text));
  expect(result.current.notes).toEqual([note]);
  expect(result.current.dirty).toBe(false);
  act(() => result.current.changeNotes([{ ...note, reasoning: 'My change' }]));
  expect(result.current.dirty).toBe(true);
  rerender({ annotations: [{ ...note, reasoning: 'Another change' }] });
  expect(result.current.stale).toBe(true);
  act(() => result.current.apply());
  expect(onApply).not.toHaveBeenCalled();
  act(() => result.current.discard());
  expect(result.current.notes[0].reasoning).toBe('Another change');
});

function sessionDraft() {
  const saved = new Map<string, unknown>();
  vi.mocked(readSession).mockImplementation(async (id) => saved.get(id));
  vi.mocked(writeSession).mockImplementation(async (id, value) => {
    if (value === undefined) saved.delete(id);
    else saved.set(id, value);
  });
  const onApply = vi.fn();
  const onError = vi.fn();
  const open = (document = initial, sessionKey = 'tab-a/project') =>
    renderHook(() => usePromptDraft({ sessionKey, document, onApply, onError }));
  return { saved, open, onApply, onError };
}

it('restores writing and moved annotations in the owning tab without applying them', async () => {
  const { open, saved, onApply } = sessionDraft();
  const note = { id: 'why', start: 0, quote: 'Original', color: 'mint' as const, reasoning: 'Intent.' };
  const first = open();
  act(() => first.result.current.changeNotes([note]));
  act(() => first.result.current.change('My Original instructions'));
  first.unmount();

  const other = open(initial, 'tab-b/project');
  await waitFor(() => expect(other.result.current.restoring).toBe(false));
  expect(other.result.current.dirty).toBe(false);
  const resumed = open();
  await waitFor(() => expect(resumed.result.current.dirty).toBe(true));
  expect(resumed.result.current.text).toBe('My Original instructions');
  expect(resumed.result.current.notes).toEqual([{ ...note, start: 3 }]);
  expect(onApply).not.toHaveBeenCalled();
  act(() => resumed.result.current.change(initial.text));
  expect(resumed.result.current.notes).toEqual([note]);
  act(() => resumed.result.current.apply());
  expect(onApply).toHaveBeenCalledExactlyOnceWith(initial.text, 'edit prompt reasoning', [note]);
  expect(saved.size).toBe(0);
});

it('keeps restored drafts separate from agent changes and clears recovery on discard', async () => {
  const { open, saved, onApply, onError } = sessionDraft();
  const first = open();
  act(() => first.result.current.change('Local draft'));
  first.unmount();
  const resumed = open({ ...initial, text: 'Changed by agent' });
  await waitFor(() => expect(resumed.result.current.stale).toBe(true));
  expect(resumed.result.current.text).toBe('Local draft');
  act(() => resumed.result.current.apply());
  expect(onApply).not.toHaveBeenCalled();
  expect(onError).toHaveBeenCalledOnce();
  act(() => resumed.result.current.discard());
  expect(resumed.result.current.text).toBe('Changed by agent');
  expect(saved.size).toBe(0);
});

it('ignores a late IndexedDB read after new typing and clears recovery on undo', async () => {
  const { open, saved } = sessionDraft();
  const first = open();
  act(() => first.result.current.change('Older draft'));
  first.unmount();
  const earlier = [...saved.values()][0];
  const pending = Promise.withResolvers<unknown>();
  vi.mocked(readSession).mockReturnValueOnce(pending.promise);
  const resumed = open();
  act(() => resumed.result.current.change('New typing'));
  await act(async () => pending.resolve(earlier));
  expect(resumed.result.current.text).toBe('New typing');
  act(() => resumed.result.current.change(initial.text));
  expect(saved.size).toBe(0);
});

it('starts from the new baseline when an agent already saved the draft', async () => {
  const { open, saved } = sessionDraft();
  const first = open();
  act(() => first.result.current.change('Exact match'));
  first.unmount();
  const resumed = open({ ...initial, text: 'Exact match' });
  await waitFor(() => expect(saved.size).toBe(0));
  expect(resumed.result.current.dirty).toBe(false);
  act(() => resumed.result.current.change('Another edit'));
  expect(resumed.result.current.stale).toBe(false);
});

it('retains the recovery draft after a rejected write and never clears newer typing on a late save', async () => {
  const { open, saved, onApply, onError } = sessionDraft();
  const first = open();
  const pending = Promise.withResolvers<void>();
  onApply.mockReturnValueOnce(pending.promise);
  act(() => first.result.current.change('Unacknowledged'));
  act(() => first.result.current.apply());
  expect(saved.size).toBe(1);
  await act(async () => pending.reject(new Error('Revision conflict')));
  expect(onError).toHaveBeenCalledOnce();
  first.unmount();
  const resumed = open();
  await waitFor(() => expect(resumed.result.current.text).toBe('Unacknowledged'));
  const saving = Promise.withResolvers<void>();
  onApply.mockReturnValueOnce(saving.promise);
  act(() => resumed.result.current.apply());
  act(() => resumed.result.current.change('Keep this next edit'));
  await act(async () => saving.resolve());
  expect([...saved.values()]).toMatchObject([{ text: 'Keep this next edit' }]);
});
