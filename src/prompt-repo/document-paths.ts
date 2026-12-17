import type { PromptDocument, WorkspaceProject } from './prompt-repo-client';
import { promptDesignPath } from './workspace-document';

export function documentPaths(
  project: Pick<WorkspaceProject, 'definitions'>,
  document: Pick<PromptDocument, 'id' | 'path'>,
) {
  const sources = project.definitions.documentSources;
  const paths = sources && Object.hasOwn(sources, document.id) ? sources[document.id] : [];
  return [...new Set([document.path, promptDesignPath(document.path), ...paths])];
}

export function sourcePrefix(file: string) {
  const slash = file.indexOf('/');
  return slash > 0 ? file.slice(0, slash) : undefined;
}
