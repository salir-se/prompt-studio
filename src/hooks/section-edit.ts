import {
  insertChildSection,
  insertSiblingSectionAfter,
  type PromptAnnotation,
  type PromptTreeNode,
  parsePromptTree,
} from '@prompt-studio/prompts';
import { moveAnnotations } from '../design/annotations';

type SectionBody = { start: number; end: number; text: string };

/** The editable source body includes descendants, while the node's own text does not. */
export function sectionEditBody(source: string, section: PromptTreeNode): SectionBody | null {
  const end = section.range.end;
  const ownEnd = section.children[0]?.range.start ?? end;
  const start = ownEnd - section.text.length;
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    section.range.start < 0 ||
    start < section.range.start ||
    ownEnd > end ||
    end > source.length ||
    source.slice(start, ownEnd) !== section.text
  )
    return null;
  return { start, end, text: source.slice(start, end) };
}

/** Only quotes wholly inside the editable body can be managed in the section editor. */
export function sectionNotes(notes: readonly PromptAnnotation[], body: SectionBody): PromptAnnotation[] {
  return notes.flatMap((note) => {
    if (note.start === null || note.start < body.start || note.start + note.quote.length > body.end) return [];
    const start = note.start - body.start;
    return body.text.startsWith(note.quote, start) ? [{ ...note, start }] : [];
  });
}

/** Update the original slots by ID, preserving notes outside the editor even when their quotes repeat. */
export function mergeSectionNotes(
  notes: readonly PromptAnnotation[],
  body: SectionBody,
  local: readonly PromptAnnotation[],
  before: string,
  after: string,
): PromptAnnotation[] {
  const editable = new Set(sectionNotes(notes, body).map((note) => note.id));
  const edits = new Map(
    local.map((note) => [
      note.id,
      {
        ...note,
        start: note.start === null ? null : body.start + note.start,
      },
    ]),
  );
  const moved = moveAnnotations(notes, before, after);
  const merged: PromptAnnotation[] = [];
  for (const [index, note] of notes.entries()) {
    if (editable.has(note.id)) {
      const edit = edits.get(note.id);
      if (edit) merged.push(edit);
      edits.delete(note.id);
    } else if (note.start === null || note.start + note.quote.length <= body.start) {
      merged.push(note);
    } else if (note.start >= body.end) {
      merged.push({ ...note, start: note.start + after.length - before.length });
    } else {
      // Quotes spanning a boundary follow the same anchoring rules as whole-document edits.
      merged.push(moved[index]);
    }
  }
  return [...merged, ...edits.values()];
}

/** Read and replace the same body range; keep the section's own delimiter/wrapper outside it. */
export function spliceSectionBody(source: string, section: PromptTreeNode, newBody: string): string | null {
  const range = sectionEditBody(source, section);
  if (!range) return null;
  const body = section.delimiter === 'xml-tag' && newBody !== '' && !newBody.endsWith('\n') ? `${newBody}\n` : newBody;
  return source.slice(0, range.start) + body + source.slice(range.end);
}

/** The section's OWN body (no delimiter, no sub-sections) — the range an agent's section edit replaces. */
export function sectionOwnBody(
  source: string,
  section: PromptTreeNode,
): { start: number; end: number; text: string } | null {
  const range = sectionEditBody(source, section);
  if (!range) return null;
  const end = section.children[0]?.range.start ?? section.range.end;
  return { start: range.start, end, text: source.slice(range.start, end) };
}

/**
 * Replaces only the section's own body. The heading/tags, the sub-sections and all other text stay byte-identical.
 * The original trailing line breaks are kept, so the next delimiter (a sub-section or a closing tag) still
 * starts on its own line.
 */
export function spliceSectionOwnBody(source: string, section: PromptTreeNode, newBody: string): string | null {
  const range = sectionOwnBody(source, section);
  if (!range) return null;
  const content = newBody.replace(/(?:\r?\n)+$/, '');
  let trailing = /(?:\r?\n)*$/.exec(range.text)?.[0] ?? '';
  if (trailing === '' && content !== '' && range.end < source.length)
    trailing = source.includes('\r\n') ? '\r\n' : '\n';
  return source.slice(0, range.start) + content + trailing + source.slice(range.end);
}

/** Depth-first lookup of a tree node by id. */
export function findSectionNode(nodes: readonly PromptTreeNode[], id: string): PromptTreeNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findSectionNode(node.children, id);
    if (found) return found;
  }
  return null;
}

function sectionIds(nodes: readonly PromptTreeNode[], into = new Set<string>()): Set<string> {
  for (const node of nodes) {
    into.add(node.id);
    sectionIds(node.children, into);
  }
  return into;
}

/**
 * Inserts a section named `name` after `anchor` (a sibling) or as its first sub-section, optionally with `body`
 * instead of the placeholder line. Returns the new text and the new section's id, or null when the new section
 * cannot be located in the re-parsed text.
 */
export function insertSectionText(
  source: string,
  key: string,
  anchor: PromptTreeNode,
  position: 'after' | 'firstChild',
  name: string,
  body?: string,
): { text: string; sectionId: string } | null {
  const before = sectionIds(parsePromptTree({ key, text: source, toolNames: [] }).children);
  const inserted =
    position === 'after' ? insertSiblingSectionAfter(source, anchor, name) : insertChildSection(source, anchor, name);
  const parsed = parsePromptTree({ key, text: inserted, toolNames: [] }).children;
  const added = [...sectionIds(parsed)].filter((id) => !before.has(id));
  const created = added.length === 1 ? findSectionNode(parsed, added[0]) : (findTaggedSection(parsed, name) ?? null);
  if (!created) return null;
  if (body === undefined) return { text: inserted, sectionId: created.id };
  const text = spliceSectionOwnBody(inserted, created, body);
  return text === null ? null : { text, sectionId: created.id };
}

function findTaggedSection(nodes: readonly PromptTreeNode[], tag: string): PromptTreeNode | undefined {
  for (const node of nodes) {
    if (node.tag === tag) return node;
    const found = findTaggedSection(node.children, tag);
    if (found) return found;
  }
  return undefined;
}
