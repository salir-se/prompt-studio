import { studioJson, type WorkspaceProject } from '../prompt-repo/prompt-repo-client';

export type OpenFile = { path: string; text: string; hash: string };

export async function readReferencedFile(
  project: WorkspaceProject,
  path: string,
  sourceId?: string,
  via: readonly string[] = [],
) {
  const query = new URLSearchParams({
    projectId: project.projectId,
    revision: String(project.revision),
    ...(sourceId && { id: sourceId }),
    path,
  });
  if (sourceId) for (const step of via) query.append('via', step);
  const file = await studioJson<OpenFile>(`/__studio/prompt-repo/${sourceId ? 'source-file' : 'file'}?${query}`);
  if (file?.path !== path || typeof file.text !== 'string' || typeof file.hash !== 'string')
    throw new SyntaxError('Invalid file response');
  return file;
}
