import { type PromptDesign } from '@prompt-studio/prompts';
import { attached } from '../design/annotations';
import { passages } from '../verification/block-coverage';

type Passage = ReturnType<typeof passages>[number];
type Design = Pick<PromptDesign, 'id' | 'tools'>;
type Change = 'added' | 'removed' | 'modified' | 'moved' | 'duplicated' | 'ambiguous';
export interface BlockChange {
  kind: Change;
  before?: Passage;
  after?: Passage;
}

function index(blocks: Passage[]) {
  const groups = new Map<string, Passage[]>();
  for (const block of blocks) {
    const key = identity(block);
    const group = groups.get(key);
    if (group) group.push(block);
    else groups.set(key, [block]);
  }
  return groups;
}

function identity(block: Passage) {
  return JSON.stringify([block.sectionPath, block.kind, block.text]);
}

// A single unmatched pair in a section is a possible rewrite for display only.
// Never infer an annotation target from position, count, or partial text.
export function compareBlocks(design: Design, previous: string, incoming: string): BlockChange[] {
  const old = passages(design, previous, true);
  const next = passages(design, incoming, true);
  const left = index(old);
  const right = index(next);
  const changes: BlockChange[] = [];
  const missing = new Map<string | null, Passage[]>();
  const fresh = new Map<string | null, Passage[]>();
  function collect(groups: typeof missing, block: Passage) {
    const group = groups.get(block.sectionId);
    if (group) group.push(block);
    else groups.set(block.sectionId, [block]);
  }
  for (const before of old) {
    const key = identity(before);
    const matches = right.get(key);
    if (!matches) collect(missing, before);
    else if (matches.length > 1 || left.get(key)!.length > 1) changes.push({ kind: 'ambiguous', before });
    else if (matches[0].line !== before.line) changes.push({ kind: 'moved', before, after: matches[0] });
  }
  for (const after of next) {
    const key = identity(after);
    if (right.get(key)!.length > 1) changes.push({ kind: 'duplicated', after });
    if (!left.has(key)) collect(fresh, after);
  }
  for (const [section, removed] of missing) {
    const added = fresh.get(section);
    if (removed.length === 1 && added?.length === 1 && removed[0].kind === added[0].kind) {
      changes.push({ kind: 'modified', before: removed[0], after: added[0] });
      fresh.delete(section);
    } else {
      for (const before of removed) changes.push({ kind: 'removed', before });
    }
  }
  for (const added of fresh.values()) for (const after of added) changes.push({ kind: 'added', after });
  return changes;
}

export function reconcileNotes(design: PromptDesign, previous: string, draft: string, resolved: string) {
  const blocks = passages(design, draft, true);
  const base = index(passages(design, previous, true));
  const local = index(blocks);
  const target = index(passages(design, resolved, true));
  const links = new Map(design.blockLinks?.map((link) => [link.annotationId, link]));
  return design.annotations?.map((note) => {
    if (!attached(note, draft)) return { ...note, start: null };
    const block = blocks.find((b) => b.start <= note.start && note.start + note.quote.length <= b.end);
    if (!block) return { ...note, start: null };
    const key = identity(block);
    const matches = target.get(key);
    const link = links.get(note.id);
    if (
      base.get(key)?.length !== 1 ||
      local.get(key)?.length !== 1 ||
      matches?.length !== 1 ||
      matches[0].sectionId !== block.sectionId ||
      base.get(key)?.[0].sectionId !== block.sectionId ||
      (link && link.baseline !== block.text)
    )
      return { ...note, start: null };
    return { ...note, start: matches[0].start + (note.start - block.start) };
  });
}
