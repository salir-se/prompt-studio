import { readSession, writeSession } from '@prompt-studio/prompt-graph-ui';
import { type RefObject, useEffect } from 'react';

interface WritingPosition {
  start: number;
  end: number;
  top: number;
  left: number;
}

/** Preserve the reader's place without moving focus out of the inspector or replaying text edits. */
export function useWritingPosition(container: RefObject<HTMLElement | null>, key?: string) {
  useEffect(() => {
    const field = container.current?.querySelector('textarea');
    if (!key || !field) return;
    const id = 'position:' + key;
    let restoring = true;
    function remember() {
      if (!field) return;
      restoring = false;
      void writeSession(id, {
        start: field.selectionStart,
        end: field.selectionEnd,
        top: field.scrollTop,
        left: field.scrollLeft,
      } satisfies WritingPosition);
    }
    void readSession<WritingPosition>(id).then((position) => {
      if (!restoring || !position || document.activeElement === field) return;
      field.setSelectionRange(position.start, position.end);
      field.scrollTo(position.left, position.top);
    });
    field.addEventListener('selectionchange', remember);
    field.addEventListener('scroll', remember);
    return () => {
      restoring = false;
      field.removeEventListener('selectionchange', remember);
      field.removeEventListener('scroll', remember);
    };
  }, [container, key]);
}
