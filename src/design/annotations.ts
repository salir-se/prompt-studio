import type { PromptAnnotation, PromptDesign, PromptVerificationPrinciple } from '@prompt-studio/prompts';

export type AttachedAnnotation = PromptAnnotation & { start: number };

export function attached(note: PromptAnnotation, text: string): note is AttachedAnnotation {
  return note.start !== null && text.startsWith(note.quote, note.start);
}

export function sameAnnotations(left: readonly PromptAnnotation[], right: readonly PromptAnnotation[]) {
  return (
    left === right ||
    (left.length === right.length &&
      left.every((note, index) => {
        const other = right[index];
        return (
          note === other ||
          (note.id === other.id &&
            note.start === other.start &&
            note.quote === other.quote &&
            note.color === other.color &&
            note.reasoning === other.reasoning)
        );
      }))
  );
}

/** Keep exact ranges outside the edit. A moved passage must be unique in both versions. */
export function moveAnnotations(
  notes: readonly PromptAnnotation[],
  before: string,
  after: string,
  caretAfter?: number,
) {
  if (!notes.length || before === after) return notes;
  let left = 0;
  while (left < before.length && before[left] === after[left]) left++;
  const delta = after.length - before.length;
  // A repeated word can make two edits look identical. Prefer the actual typing location.
  if (caretAfter !== undefined) left = Math.min(left, Math.max(0, caretAfter - Math.max(0, delta)));
  let right = before.length;
  while (right > left && right + delta > left && before[right - 1] === after[right + delta - 1]) right--;

  return notes.map((note) => {
    if (!attached(note, before)) return note.start === null ? note : { ...note, start: null };
    if (note.start + note.quote.length <= left) return note;
    if (note.start >= right) return { ...note, start: note.start + delta };
    const position = after.indexOf(note.quote);
    const unique =
      position >= 0 &&
      after.lastIndexOf(note.quote) === position &&
      before.indexOf(note.quote) === before.lastIndexOf(note.quote);
    return { ...note, start: unique ? position : null };
  });
}

/** Derived only for opt-in whole-prompt review. Never serialize into authored criteria or Markdown. */
export function annotationPrinciples(design: PromptDesign, text: string): PromptVerificationPrinciple[] {
  return (design.annotations ?? []).flatMap((note): PromptVerificationPrinciple[] =>
    attached(note, text)
      ? [
          {
            id: `${design.id}.annotation.${note.id}`,
            version: design.version,
            owner: 'configuration',
            severity: 'warning',
            statement: `Check whether the passage at offset ${note.start} serves its stated purpose. Passage: ${JSON.stringify(note.quote)}. Author's reasoning: ${note.reasoning}`,
            allowedCustomization: 'Preserve the intent of the highlighted passage.',
            sectionIds: [],
          },
        ]
      : [],
  );
}
