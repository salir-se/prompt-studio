import type { WorkspaceProject } from '../prompt-repo/prompt-repo-client';

export type Visit = { from: string; href: string; opener?: HTMLElement; documentId: string; via: string[] };

export function nextVisit(
  project: WorkspaceProject,
  root: string,
  current: Visit | undefined,
  from: string,
  href: string,
  opener?: HTMLElement,
): Visit | undefined {
  const doc = project.documents.find((item) => item.path === from);
  const documentId = doc?.id ?? current?.documentId ?? project.documents.find((item) => item.path === root)?.id;
  if (!documentId) return;
  const chain = current?.via ?? [];
  const repeated = chain.indexOf(from);
  const via = doc ? [] : repeated >= 0 ? chain.slice(0, repeated + 1) : [...chain, from];
  return { from, href, opener, documentId, via };
}

// Only relative filenames and heading fragments belong in history. The server
// independently verifies each source checkout hop against the saved document.
function relative(value: string) {
  try {
    const path = decodeURIComponent(value).replace(/^@/, '');
    return !!path && !/^(?:[/~#]|[a-z][\w+.-]*:)|[\\?|>\p{Cc}]/iu.test(path);
  } catch {
    return false;
  }
}

export function encodeTrail(visits: Visit[]) {
  if (!visits.length || visits.length > 32 || visits.some(({ from, href }) => !relative(from) || !relative(href)))
    return;
  const trail = visits.map(({ from, href }) => from + '>' + href).join('|');
  return trail.length <= 8192 ? trail : undefined;
}

export function decodeTrail(
  value: string | null | undefined,
  project: WorkspaceProject,
  root: string,
  existing: Visit[] = [],
) {
  if (!value) return [];
  if (value.length > 8192) return;
  const visits: Visit[] = [];
  for (const step of value.split('|')) {
    const [from, href, extra] = step.split('>');
    if (!from || !href || extra !== undefined || !relative(from) || !relative(href) || visits.length >= 32) return;
    const previous = existing[visits.length];
    const visit =
      previous?.from === from && previous.href === href && existing[visits.length - 1] === visits.at(-1)
        ? previous
        : nextVisit(project, root, visits.at(-1), from, href);
    if (!visit) return;
    visits.push(visit);
  }
  return visits;
}
