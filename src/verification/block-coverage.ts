import {
  parsePromptTree,
  promptSectionId,
  type BlockLink,
  type PromptDesign,
  type PromptTreeNode,
} from '@prompt-studio/prompts';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmTableFromMarkdown } from 'mdast-util-gfm-table';
import { gfmTable } from 'micromark-extension-gfm-table';
import { attached } from '../design/annotations';

type Reference = BlockLink['criterion'];
export function refKey(ref: Reference) {
  return JSON.stringify([ref.profileId, ref.id]);
}

export function linkOptions(design: PromptDesign, sectionId: string | null) {
  const criteria: (Reference & { label: string })[] = [];
  const checks: (Reference & { label: string })[] = [];
  for (const profile of design.verificationProfiles) {
    if (profile.scope === 'section' && profile.sectionId !== sectionId) continue;
    for (const criterion of profile.principles) {
      criteria.push({ profileId: profile.id, id: criterion.id, label: criterion.statement });
    }
    for (const rule of profile.deterministicRules) {
      if (rule.kind === 'required-output-literal')
        checks.push({ profileId: profile.id, id: rule.id, label: rule.literal });
    }
  }
  return { criteria, checks };
}

export function passages(design: Pick<PromptDesign, 'id' | 'tools'>, text: string, includeSectionPath = false) {
  const tree = parsePromptTree({ key: design.id, text, toolNames: design.tools });
  // Mask delimiters without shifting the UTF-16 offsets used by the annotation editor.
  const blank = (source: string) => source.replace(/[^\r\n]/g, ' ');
  const markdown = text
    .replace(/^\uFEFF?---[ \t]*\r?\n[\s\S]*?\n---[ \t]*(?=\r?\n|$)/, blank)
    .replace(/^[ \t]*<\/?[\w.-]+>[ \t]*(?=\r?$)/gm, blank);
  const doc = fromMarkdown(markdown, { extensions: [gfmTable()], mdastExtensions: [gfmTableFromMarkdown()] });
  const result: {
    start: number;
    end: number;
    line: number;
    text: string;
    kind: string;
    sectionId: string | null;
    sectionPath?: string[];
  }[] = [];
  // Adjacent label sections can share one Markdown paragraph. Keep their
  // boundaries in source coordinates, including when nested in an XML tag.
  const labels = new Set<number>();
  function collectLabels(nodes: readonly PromptTreeNode[]) {
    for (const section of nodes) {
      if (section.delimiter === 'caps-label') labels.add(section.range.start);
      collectLabels(section.children);
    }
  }
  collectLabels(tree.children);
  function visit(node: (typeof doc.children)[number], inList = false) {
    if (node.type === 'list' || node.type === 'listItem' || node.type === 'blockquote') {
      for (const child of node.children) visit(child, inList || node.type === 'listItem');
      return;
    }
    if (!node.position || (node.type !== 'paragraph' && node.type !== 'code' && node.type !== 'table')) return;
    const {
      start: { offset: start, line },
      end: { offset: end },
    } = node.position;
    if (start === undefined || end === undefined) return;
    const kind = inList && node.type === 'paragraph' ? 'item' : node.type;
    let offset = start;
    let blockLine = line;
    if (node.type === 'paragraph' && labels.size) {
      let currentLine = line;
      for (const newline of text.slice(start, end).matchAll(/\r?\n/g)) {
        currentLine++;
        const next = start + newline.index + newline[0].length;
        if (!labels.has(next)) continue;
        append(offset, start + newline.index, blockLine, kind);
        offset = next;
        blockLine = currentLine;
      }
    }
    append(offset, end, blockLine, kind);
  }
  function append(start: number, end: number, line: number, kind: string) {
    let section: PromptTreeNode | undefined;
    const sectionPath: string[] = [];
    let children = tree.children;
    while (true) {
      const match = children.find((child) => child.range.start <= start && child.range.end >= end);
      if (!match) break;
      if (includeSectionPath) sectionPath.push(match.title);
      section = match;
      children = match.children;
    }
    result.push({
      start,
      end,
      line,
      text: text.slice(start, end),
      kind,
      ...(includeSectionPath ? { sectionPath } : {}),
      sectionId: section ? promptSectionId(design.id, section) : null,
    });
  }
  for (const node of doc.children) visit(node);
  return result;
}

interface NoteCoverage {
  annotationId: string;
  quote: string;
  reasoning: string;
  status: 'uncovered' | 'changed' | 'covered';
  criterion?: Reference & { label?: string };
  checks?: (Reference & { literal?: string; present: boolean })[];
}

export function blockCoverage(design: PromptDesign, text: string, scope?: string) {
  const links = new Map(design.blockLinks?.map((link) => [link.annotationId, link]));
  const notes = (design.annotations ?? []).filter((note) => !note.review);
  const detached = new Map(notes.map((note) => [note.id, { annotationId: note.id, quote: note.quote }]));
  for (const link of links.values()) {
    if (!detached.has(link.annotationId))
      detached.set(link.annotationId, { annotationId: link.annotationId, quote: link.baseline });
  }
  const blocks = passages(design, text)
    .map((block) => {
      const annotations = notes.flatMap<NoteCoverage>((note) => {
        if (
          note.start === null ||
          note.start < block.start ||
          note.start + note.quote.length > block.end ||
          !attached(note, text)
        )
          return [];
        detached.delete(note.id);
        const link = links.get(note.id);
        if (!link)
          return [{ annotationId: note.id, quote: note.quote, reasoning: note.reasoning, status: 'uncovered' }];
        const options = linkOptions(design, block.sectionId);
        const criterion = options.criteria.find((item) => refKey(item) === refKey(link.criterion));
        const checks = link.checks.map((ref) => {
          const match = options.checks.find((item) => refKey(item) === refKey(ref));
          return { ...ref, literal: match?.label, present: !!match && block.text.includes(match.label) };
        });
        const changed = block.text !== link.baseline || !criterion || checks.some((item) => !item.present);
        return [
          {
            annotationId: note.id,
            quote: note.quote,
            reasoning: note.reasoning,
            criterion: criterion ?? link.criterion,
            checks,
            status: changed ? 'changed' : 'covered',
          },
        ];
      });
      const status = annotations.some((note) => note.status === 'changed')
        ? 'changed'
        : annotations.some((note) => note.status === 'covered')
          ? 'covered'
          : 'uncovered';
      return { ...block, annotations, status };
    })
    .filter((block) => scope === undefined || block.sectionId === scope);
  return { blocks, detached: [...detached.values()] };
}
