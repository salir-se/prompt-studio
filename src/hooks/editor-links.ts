import type { WorkspaceSession } from './workspace-session';
import type { PanelName } from './use-panel-state';
import { WHOLE_PROMPT } from '../panels/verification/verification-editing';
import { useLinkParam } from './studio-links';

const panels: readonly PanelName[] = [
  'design',
  'final-prompt',
  'tools',
  'variables',
  'verify',
  'history',
  'help',
  'prompts',
  'run',
  'evaluate',
];

export function linkedSession(
  params: URLSearchParams | undefined,
  saved: WorkspaceSession | null | undefined,
  workspace: boolean,
): WorkspaceSession | undefined {
  if (!params?.size) return saved ?? undefined;
  const documentId = params.get('doc') || (!params.has('project') ? saved?.documentId : undefined);
  const matching = documentId && documentId === saved?.documentId ? saved : undefined;
  const panel = panels.find((name) => name === params.get('panel')) ?? null;
  const tab = params.get('tab');
  const section = params.get('projectTab');
  const edit = params.get('edit');
  return {
    documentId,
    view: params.get('view') === 'graph' || ((!workspace || edit) && !params.has('view')) ? 'graph' : 'write',
    node: params.get('node') || edit || undefined,
    graphEdit: edit && matching?.graphEdit?.nodeId === edit ? matching.graphEdit : undefined,
    explorer: params.get('explorer') !== 'closed',
    designSection: panel === 'design' ? params.get('section') || undefined : undefined,
    projectSection: section === 'share' || section === 'versions' ? section : 'project',
    verification: {
      scope: params.get('scope') || WHOLE_PROMPT,
      tab: tab === 'ai' || tab === 'checks' ? tab : 'findings',
      request: 0,
    },
    checked: matching?.checked ?? false,
    proposals: saved?.proposals ?? [],
    events: saved?.events ?? [],
    panel,
  };
}

export function useEditorLink(
  state: Pick<
    WorkspaceSession,
    'documentId' | 'view' | 'node' | 'panel' | 'projectSection' | 'verification' | 'designSection'
  > & {
    variant?: string;
    edit?: string;
    dialog?: string;
    explorer?: string;
    file?: string;
  },
) {
  useLinkParam('doc', state.documentId);
  useLinkParam('variant', state.variant);
  useLinkParam('view', state.view);
  useLinkParam('node', state.node);
  useLinkParam('edit', state.edit);
  useLinkParam('file', state.file);
  useLinkParam('panel', state.panel ?? undefined);
  useLinkParam('dialog', state.dialog);
  useLinkParam('explorer', state.explorer);
  useLinkParam('section', state.panel === 'design' ? state.designSection : undefined);
  useLinkParam('projectTab', state.panel === 'prompts' ? state.projectSection : undefined);
  useLinkParam('tab', state.panel === 'verify' ? state.verification.tab : undefined);
  useLinkParam(
    'scope',
    state.panel === 'verify' && state.verification.scope !== WHOLE_PROMPT ? state.verification.scope : undefined,
  );
}
