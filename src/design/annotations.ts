import { AnnotationRepliesSchema, PromptAnnotationSchema } from '@prompt-studio/prompts';
import type {
  PromptAnnotation,
  PromptDesign,
  PromptTree,
  PromptTreeNode,
  PromptVerificationPrinciple,
} from '@prompt-studio/prompts';

export type AttachedAnnotation = PromptAnnotation & { start: number };

export function attached(note: PromptAnnotation, text: string): note is AttachedAnnotation {
  return note.start !== null && text.startsWith(note.quote, note.start);
}

function containingSection(nodes: readonly PromptTreeNode[], start: number, end: number): PromptTreeNode | undefined {
  const section = nodes.find(({ range }) => range.start <= start && end <= range.end);
  return section && (containingSection(section.children, start, end) ?? section);
}

/** Section IDs are derived from the current source, never stored in the design. */
export function describeAnnotation(note: PromptAnnotation, text: string, tree?: PromptTree | null) {
  const anchored = attached(note, text);
  const section =
    anchored && tree?.text === text
      ? containingSection(tree.children, note.start, note.start + note.quote.length)
      : undefined;
  return {
    ...note,
    attached: anchored,
    ...(section && { sectionId: section.id, sectionTitle: section.title }),
  };
}

/** Previews and open-comment badges share the same innermost section for each attached quote. */
export function indexSectionAnnotations(tree: PromptTree | null, notes: readonly PromptAnnotation[] = []) {
  const notesBySection = new Map<string, PromptAnnotation[]>();
  const commentCounts = new Map<string, number>();
  if (tree) {
    for (const note of notes) {
      const { sectionId } = describeAnnotation(note, tree.text, tree);
      if (!sectionId) continue;
      const group = notesBySection.get(sectionId);
      if (group) group.push(note);
      else notesBySection.set(sectionId, [note]);
      if (note.review === 'open') commentCounts.set(sectionId, (commentCounts.get(sectionId) ?? 0) + 1);
    }
    for (const group of notesBySection.values()) group.sort((a, b) => a.start! - b.start!);
  }
  return { notesBySection, commentCounts };
}

export function validReplies(value: unknown): boolean {
  return value === undefined || AnnotationRepliesSchema.allows(value);
}

export function validNotes(value: unknown): value is readonly PromptAnnotation[] {
  return Array.isArray(value) && value.every((note) => PromptAnnotationSchema.allows(note));
}

function sameReplies(a: PromptAnnotation['replies'], b: PromptAnnotation['replies']) {
  return (
    a === b ||
    (!!a &&
      !!b &&
      a.length === b.length &&
      a.every((reply, index) => {
        const other = b[index];
        return reply.before === other.before && reply.after === other.after && reply.createdAt === other.createdAt;
      }))
  );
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
            note.review === other.review &&
            note.reasoning === other.reasoning &&
            sameReplies(note.replies, other.replies))
        );
      }))
  );
}

// A quote can repeat even when the complete line that carries it is unique.
// Require the same unambiguous context in both documents before relocating it.
function movedLineStart(note: AttachedAnnotation, before: string, after: string) {
  const start = note.start === 0 ? 0 : before.lastIndexOf('\n', note.start - 1) + 1;
  const end = before.indexOf('\n', note.start + note.quote.length);
  const passage = '\n' + before.slice(start, end === -1 ? before.length : end) + '\n';
  const original = '\n' + before + '\n';
  const current = '\n' + after + '\n';
  const next = current.indexOf(passage);
  if (next < 0 || current.lastIndexOf(passage) !== next || original.indexOf(passage) !== original.lastIndexOf(passage))
    return null;
  return next + (note.start - start);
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
    return { ...note, start: unique ? position : movedLineStart(note, before, after) };
  });
}

/** Derived only for opt-in whole-prompt review. Never serialize into authored criteria or Markdown. */
export function annotationPrinciples(design: PromptDesign, text: string): PromptVerificationPrinciple[] {
  return (design.annotations ?? []).flatMap((note): PromptVerificationPrinciple[] =>
    !note.review && attached(note, text)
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
