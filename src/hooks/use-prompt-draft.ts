import { readSession, writeSession } from '@prompt-studio/prompt-graph-ui';
import type { PromptAnnotation } from '@prompt-studio/prompts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { moveAnnotations, sameAnnotations, validNotes } from '../design/annotations';
import type { WorkingDocument } from './use-document-editor';

type Notes = readonly PromptAnnotation[];
const empty: Notes = [];

interface PromptDraft {
  originalNotes: Notes;
  // Restoring this exact text via native Undo also restores the ranges at the last note edit.
  anchors: { text: string; notes: Notes };
  notes: Notes;
  key: string;
  source: string;
  text: string;
}

function validDraft(saved: PromptDraft | undefined, key: string): saved is PromptDraft {
  return (
    saved?.key === key &&
    typeof saved.text === 'string' &&
    typeof saved.source === 'string' &&
    typeof saved.anchors?.text === 'string' &&
    validNotes(saved.anchors.notes) &&
    validNotes(saved.notes) &&
    validNotes(saved.originalNotes)
  );
}

/** Unapplied writing belongs to this editor; applied changes use its existing transactional writer. */
export function usePromptDraft({
  sessionKey,
  document,
  annotations = empty,
  onApply,
  onError,
}: {
  sessionKey?: string;
  document: WorkingDocument | null;
  annotations?: Notes;
  onApply: (text: string, message: string, notes?: Notes) => void | Promise<void>;
  onError: (message: string | null) => void;
}) {
  const [state, setState] = useState<{ id: string | null; draft: PromptDraft | null }>();
  const key = document ? `${document.rootId}@${document.variantSymbol ?? ''}` : null;
  const id =
    sessionKey && document ? `draft:${JSON.stringify([sessionKey, document.rootId, document.variantSymbol])}` : null;
  const restoring = !!id && state?.id !== id;
  useEffect(() => {
    if (!restoring || !id || !key) return;
    let cancelled = false;
    void readSession<PromptDraft>(id).then((saved) => {
      if (cancelled) return;
      // Typing while IndexedDB was opening wins over any earlier recovery snapshot.
      setState((current) => (current?.id === id ? current : { id, draft: validDraft(saved, key) ? saved : null }));
    });
    return () => {
      cancelled = true;
    };
  }, [restoring, id, key]);
  const active = state?.id === id && state.draft?.key === key ? state.draft : null;
  const text = active?.text ?? document?.text ?? '';
  const notes = active?.notes ?? annotations;
  const notesChanged = !sameAnnotations(notes, annotations);
  const dirty = document !== null && (text !== document.text || notesChanged);
  const stale =
    dirty &&
    active !== null &&
    document !== null &&
    (active.source !== document.text || !sameAnnotations(active.originalNotes, annotations));
  // A slow acknowledgement must not delete a newer edit in the same tab.
  const writes = useRef(0);
  const discard = useCallback(() => {
    if (!active) return;
    writes.current++;
    setState({ id, draft: null });
    if (id) void writeSession(id, undefined);
  }, [id, active]);
  // An agent may already have applied this exact text and reasoning. Future edits must
  // then start from the current revision, not the recovered draft's older baseline.
  useEffect(() => {
    if (active && !dirty) discard();
  }, [active, dirty, discard]);

  const anchors = active?.anchors ?? { text, notes };
  function update(next: string, nextNotes: Notes, base = anchors) {
    if (document && key) {
      const draft =
        next === document.text && sameAnnotations(nextNotes, annotations)
          ? null
          : {
              key,
              anchors: base,
              source: active?.source ?? document.text,
              originalNotes: active?.originalNotes ?? annotations,
              text: next,
              notes: nextNotes,
            };
      writes.current++;
      setState({ id, draft });
      if (id) void writeSession(id, draft ?? undefined);
    }
  }

  return {
    key,
    restoring,
    notes,
    notesChanged,
    changeNotes: (next: Notes) => update(text, next, { text, notes: next }),
    text,
    dirty,
    stale,
    discard,
    change(next: string, caretAfter?: number) {
      const moved = next === anchors.text ? anchors.notes : moveAnnotations(notes, text, next, caretAfter);
      update(next, moved);
    },
    apply() {
      if (!dirty) return;
      if (stale) {
        onError(
          'This prompt changed while you were writing. Copy your draft before discarding it and loading the latest text.',
        );
        return;
      }
      const save = notesChanged
        ? onApply(text, 'edit prompt reasoning', notes)
        : notes.length
          ? onApply(text, 'edit prompt instructions', notes)
          : onApply(text, 'edit prompt instructions');
      if (!id || !save) {
        discard();
        return;
      }
      // The editor updates optimistically. Keep the IndexedDB copy until the
      // project write succeeds, even when the tab reloads or loses a revision race.
      setState({ id, draft: null });
      const version = ++writes.current;
      void save.then(
        () => {
          if (writes.current === version) void writeSession(id, undefined);
        },
        () => onError('Save failed. Your local draft is available after reload.'),
      );
    },
  };
}

/** The active writing workspace owns Save even after focus returns from Explorer. */
export function usePromptSaveShortcut(enabled: boolean, command: { stale: boolean; apply: () => void }) {
  const current = useRef(command);
  current.current = command;
  useEffect(() => {
    if (!enabled) return;
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== 's'
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest('[role="dialog"], [role="menu"], [data-studio-panels]')
      )
        return;
      event.preventDefault();
      if (!current.current.stale) current.current.apply();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
