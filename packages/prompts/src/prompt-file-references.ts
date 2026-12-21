import { maskPromptSourceLiterals } from './prompt-source-literals';

export interface PromptFileReference {
  readonly path: string;
  readonly loadBeforeBody: boolean;
}

/** Source dependencies only: recognition never reads files or executes a host's loading convention. */
export function extractPromptFileReferences(text: string): PromptFileReference[] {
  const source = maskPromptSourceLiterals(text).replace(/<!--[\s\S]*?-->|(`+)[^`]*?\1/g, ' ');
  const references = new Map<string, PromptFileReference>();
  // Quoting supports spaces. Unquoted paths end at prose/Markdown delimiters.
  const pattern =
    /(^|[\s([{])(?:@(?:"([^"\n]+)"|'([^'\n]+)'|((?:\\ |[^\s<>"'`()[\]{},;])+))|((?:[A-Za-z]:\\|[\w.-]+\\|\\\\)[^\s<>"'`()[\]{},;]+))|\[[^\]\n]*\]\(([^\s)]+)(?:\s+"[^"\n]*")?\)/gm;
  for (const match of source.matchAll(pattern)) {
    const destination = match[6];
    const explicit =
      match[2] ?? match[3] ?? match[4] ?? (destination?.startsWith('@') ? destination.slice(1) : undefined);
    const raw = explicit ?? match[5] ?? destination;
    if (!raw) continue;
    const path = raw
      .replace(/[.!?:]+$/, '')
      .replaceAll('\\ ', ' ')
      .replaceAll('\\', '/');
    if (
      !path ||
      path.startsWith('#') ||
      (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(path) && !/^[A-Za-z]:\//.test(path) && !raw.startsWith('\\\\'))
    )
      continue;
    const loadBeforeBody = explicit !== undefined || references.get(path)?.loadBeforeBody === true;
    references.set(path, { path, loadBeforeBody });
  }
  return [...references.values()];
}
