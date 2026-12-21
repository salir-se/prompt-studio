import { fromMarkdown } from 'mdast-util-from-markdown';
import { projectReferenceCandidates } from '../src/references-resolver';

export const MAX_IMPORT_DEPTH = 4;

/** Only explicit imports in Markdown prose and link destinations can request a copy.
 * Keep code, comments, examples, e-mail addresses and ordinary links out of the import set. */
export function claudeImports(text: string, source: string) {
  const paths = new Set<string | undefined>();
  if (!text.includes('@')) return paths;
  const markdown = text.replace(/^\uFEFF?---[ \t]*\r?\n[\s\S]*?\n---[ \t]*\r?\n/, '');
  function add(raw: string) {
    const target = raw.replace(/[.!?:]+$/, '').replaceAll('\\ ', ' ');
    if (!target || target.includes('\\')) return;
    paths.add(projectReferenceCandidates(target, source, true)[0]);
  }
  function visit(node: ReturnType<typeof fromMarkdown> | ReturnType<typeof fromMarkdown>['children'][number]) {
    if (node.type === 'link') {
      if (node.url.startsWith('@')) add(node.url.slice(1));
    } else if (node.type === 'text') {
      // Read the original spelling so an escaped @ does not become an import.
      const raw = markdown.slice(node.position?.start.offset, node.position?.end.offset);
      for (const match of raw.matchAll(/(?:^|[\s([{])@((?:\\ |[^\s<>"'`()[\]{},;\\])+)/g)) add(match[1]);
    } else if ('children' in node) node.children.forEach(visit);
  }
  visit(fromMarkdown(markdown));
  return paths;
}
