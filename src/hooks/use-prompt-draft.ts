import type { PromptAnnotation } from '@prompt-studio/prompts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { moveAnnotations, sameAnnotations } from '../design/annotations';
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

/** Unapplied writing belongs to this editor; applied changes use its existing transactional writer. */
export function usePromptDraft({
  document,
  annotations = empty,
  onApply,
  onError,
}: {
  document: WorkingDocument | null;
  annotations?: Notes;
  onApply: (text: string, message: string, notes?: Notes) => void;
  onError: (message: string | null) => void;
}) {
  const [draft, setDraft] = useState<PromptDraft | null>(null);
  const key = document ? `${document.rootId}@${document.variantSymbol ?? ''}` : null;
  const active = draft?.key === key ? draft : null;
  const text = active?.text ?? document?.text ?? '';
  const notes = active?.notes ?? annotations;
  const notesChanged = !sameAnnotations(notes, annotations);
  const dirty = document !== null && (text !== document.text || notesChanged);
  const stale =
    active !== null &&
    document !== null &&
    (active.source !== document.text || !sameAnnotations(active.originalNotes, annotations));
  const discard = useCallback(() => setDraft(null), []);

  const anchors = active?.anchors ?? { text, notes };
  function update(next: string, nextNotes: Notes, base = anchors) {
    if (document && key)
      setDraft({
        key,
        anchors: base,
        source: active?.source ?? document.text,
        originalNotes: active?.originalNotes ?? annotations,
        text: next,
        notes: nextNotes,
      });
  }

  return {
    key,
    notes,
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
      if (notesChanged) onApply(text, 'edit prompt reasoning', notes);
      else if (notes.length) onApply(text, 'edit prompt instructions', notes);
      else onApply(text, 'edit prompt instructions');
      discard();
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
