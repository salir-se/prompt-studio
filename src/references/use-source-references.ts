import { useEffect, useMemo, useState } from 'react';
import { studioJson, type WorkspaceProject } from '../prompt-repo/prompt-repo-client';
import type { SourceReferences } from '../references-resolver';

type SourceProject = Pick<WorkspaceProject, 'projectId' | 'revision' | 'projectRoot' | 'refresh'> & {
  definitions?: Pick<WorkspaceProject['definitions'], 'documentSources'>;
};

/** Ask once per visible document and revision. Contents are fetched only on explicit preview. */
export function useSourceReferences(project: SourceProject | null, id?: string, via: readonly string[] = []) {
  const params =
    id && project?.projectRoot && project.refresh?.startup
      ? new URLSearchParams({ projectId: project.projectId, revision: String(project.revision), id })
      : undefined;
  for (const step of via) params?.append('via', step);
  const query = params?.toString();
  const [attempt, setAttempt] = useState(0);
  const [response, setResponse] = useState<{ query: string; attempt: number; index?: SourceReferences }>();
  useEffect(() => {
    if (!query) return;
    let active = true;
    void studioJson<SourceReferences>('/__studio/prompt-repo/source-references?' + query)
      .then((index) => {
        if (typeof index?.source !== 'string' || !Array.isArray(index.files)) throw new Error('Invalid source index');
        if (active) setResponse({ query, attempt, index });
      })
      .catch(() => {
        if (active) setResponse({ query, attempt });
      });
    return () => {
      active = false;
    };
  }, [query, attempt]);
  const current = response && response.query === query && response.attempt === attempt ? response : undefined;
  const status: 'Source unavailable' | 'Checking source' | undefined =
    !query || current?.index ? undefined : current ? 'Source unavailable' : 'Checking source';
  // A moved checkout must not break imported copies. A declared path can supply a
  // base for project links, but only server-verified files can be opened on disk.
  const paths = id && project?.refresh?.startup ? project.definitions?.documentSources?.[id] : undefined;
  const base = via.at(-1) ?? (paths?.length === 1 ? paths[0] : undefined);
  const fallback = useMemo(() => (base ? { source: base, files: [] } : undefined), [base]);
  return { index: current?.index ?? fallback, status, retry: () => setAttempt((value) => value + 1) };
}
