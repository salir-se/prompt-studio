import type { PromptAnnotation } from '@prompt-studio/prompts';
import { diffWordsWithSpace } from 'diff';
import { attached, moveAnnotations } from './annotations';

type Edit = { from: number; to: number; replacement: string };

/** Separate distant edits so a passage between them is never treated as rewritten. */
function edits(before: string, after: string) {
  const parts = diffWordsWithSpace(before, after, { maxEditLength: 2000, timeout: 100 });
  if (!parts) return null;
  const result: Edit[] = [];
  let cursor = 0;
  let edit: Edit | undefined;
  for (const part of parts) {
    if (!part.added && !part.removed) {
      cursor += part.value.length;
      edit = undefined;
      continue;
    }
    if (!edit) {
      edit = { from: cursor, to: cursor, replacement: '' };
      result.push(edit);
    }
    if (part.added) edit.replacement += part.value;
    else {
      cursor += part.value.length;
      edit.to = cursor;
    }
  }
  return result;
}

/** Commit the report with the edited text. UI edits use ordinary annotation tracking. */
export function agentAnnotations(notes: readonly PromptAnnotation[], before: string, after: string) {
  const moved = moveAnnotations(notes, before, after);
  if (before === after || !notes.some((note) => note.review === 'open')) return moved;
  const changes = edits(before, after);
  // An unbounded diff could block the editor. Leave ambiguous reviews open.
  if (!changes) return moved;
  const createdAt = new Date().toISOString();
  return notes.map((note, i): PromptAnnotation => {
    if (note.review !== 'open' || !attached(note, before)) return moved[i];
    const end = note.start + note.quote.length;
    let start = note.start;
    let finish = end;
    let touched = false;
    for (const { from, to, replacement } of changes) {
      if (from >= end) break;
      const delta = replacement.length - (to - from);
      if (to <= note.start) start += delta;
      else {
        touched = true;
        if (from < note.start) start -= note.start - from;
        if (to > end) finish += to - end;
      }
      finish += delta;
    }
    const quote = after.slice(start, finish);
    if (!touched || quote === note.quote) return { ...note, start };
    // A cut-and-paste of the original quote only changes its position.
    if (attached(moved[i], after) && !quote.includes(note.quote)) return moved[i];
    return {
      ...note,
      ...(quote.trim() ? { quote, start } : { start: null }),
      review: 'resolved',
      replies: [...(note.replies ?? []), { before: note.quote, after: quote, createdAt }],
    };
  });
}
