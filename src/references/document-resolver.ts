import type { WorkspaceProject } from '../prompt-repo/prompt-repo-client';
import { resolveProjectReference, type ReferenceResolution, type SourceReferences } from '../references-resolver';

/** Resolve graph nodes and rendered links against the same project and original document. */
export function documentResolver(
  project: WorkspaceProject | null,
  path: string,
  index?: SourceReferences,
  status?: 'Checking source' | 'Source unavailable',
  files = project?.files ?? [],
) {
  const copies = new Map<string, string>();
  for (const document of project?.documents ?? []) {
    const sources = project?.definitions.documentSources?.[document.id];
    if (sources?.length === 1 && !copies.has(sources[0])) copies.set(sources[0], document.path);
  }
  const doc = project?.documents.find((file) => file.path === path);
  const sources = doc && project?.definitions.documentSources?.[doc.id];
  // Supporting files keep their checkout path. They can link to relocated project
  // copies, but only a verified source index can grant access to files on disk.
  const base = sources?.length === 1 ? sources[0] : !doc && project?.refresh?.startup ? path : undefined;
  const original = index ?? (base ? { source: base, files: [] } : undefined);
  return (raw: string, explicit = false): ReferenceResolution => {
    const match = resolveProjectReference(raw, path, files, original, { copies, explicit });
    return status && (match.state === 'Missing' || match.state === 'Outside project') ? { state: status } : match;
  };
}
