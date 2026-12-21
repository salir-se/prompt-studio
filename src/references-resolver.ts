export type ReferenceResolution =
  | { state: 'Found' | 'Source'; path: string }
  | { state: 'Missing' | 'Outside project' | 'Checking source' | 'Source unavailable' }
  | { state: 'Ambiguous'; candidates: string[]; source?: boolean };

export interface SourceReferences {
  source: string;
  files: readonly string[];
}

function normalize(path: string): string | null {
  const parts: string[] = [];
  for (const part of path.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (!parts.length) return null;
      parts.pop();
    } else if (part.toLowerCase() === '.git' || part.toLowerCase() === '.prompt-studio') return null;
    else parts.push(part);
  }
  return parts.join('/') || null;
}
/** Both the graph and the checkout reader must interpret the same Markdown path. */
export function projectReferenceCandidates(raw: string, documentPath: string, explicit = false): string[] {
  let path: string;
  try {
    path = decodeURIComponent(raw.split('#')[0]).replaceAll('\\', '/');
  } catch {
    return [];
  }
  if (!path || path.includes('\0') || /^(?:\/|[a-z][\w+.-]*:)/i.test(path) || (explicit && path.startsWith('~')))
    return [];
  const directory = documentPath.split('/').slice(0, -1).join('/');
  const local = normalize(directory ? `${directory}/${path}` : path);
  const root = explicit || path.startsWith('.') ? null : normalize(path);
  return [...new Set([root, local].filter((candidate): candidate is string => !!candidate))];
}

export function resolveProjectReference(
  raw: string,
  documentPath: string,
  files: readonly string[],
  checkout?: SourceReferences,
  options?: { copies: ReadonlyMap<string, string>; explicit: boolean },
): ReferenceResolution {
  // Claude resolves @ imports relative to the importing file, before Studio relocates it.
  const explicit = !!checkout && options?.explicit;
  const local = explicit ? [] : projectReferenceCandidates(raw, documentPath);
  const original = checkout ? projectReferenceCandidates(raw, checkout.source, explicit) : [];
  // An imported skill may move from .claude/skills to skills. Imported dependencies
  // keep their original paths, so check both bases before falling back to disk.
  const mapped = original.map((path) => options?.copies.get(path) ?? path);
  const projectMatches = [...new Set([...local, ...mapped])].filter((path) => files.includes(path));
  if (projectMatches.length > 1) return { state: 'Ambiguous', candidates: projectMatches };
  if (projectMatches.length) return { state: 'Found', path: projectMatches[0] };
  const sourceMatches = original.filter((path) => checkout?.files.includes(path));
  if (sourceMatches.length > 1) return { state: 'Ambiguous', candidates: sourceMatches, source: true };
  if (sourceMatches.length) return { state: 'Source', path: sourceMatches[0] };
  return { state: local.length || original.length ? 'Missing' : 'Outside project' };
}
