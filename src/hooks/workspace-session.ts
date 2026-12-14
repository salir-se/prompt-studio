import { readSession, writeSession } from '@prompt-studio/prompt-graph-ui';
import { useEffect, useState } from 'react';
import type { EditorEvent } from '../control/editor-resource';
import { validNotes } from '../design/annotations';
import type { ProjectSection } from '../prompt-repo/PromptRepoPanel';
import type { WorkspaceProject } from '../prompt-repo/prompt-repo-client';
import type { CheckProposal } from '../verification/check-proposals';
import type { GraphEdit } from './use-node-selection';
import type { PanelName } from './use-panel-state';
import type { VerificationTarget } from './use-verification-workspace';

export interface WorkspaceSession {
  documentId?: string;
  /** Loaded alongside navigation. The dialog owns its own writes on every edit. */
  graphEdit?: GraphEdit;
  view: 'write' | 'graph';
  node?: string;
  panel: PanelName | null;
  explorer: boolean;
  designSection?: string;
  projectSection: ProjectSection;
  verification: VerificationTarget;
  checked: boolean;
  proposals: readonly CheckProposal[];
  events: readonly EditorEvent[];
}

// A history entry survives reload. A newly opened tab gets its own entry even when
// the opener's sessionStorage was cloned by the browser.
export function workspaceSessionKey(project: Pick<WorkspaceProject, 'projectId' | 'branch'>) {
  try {
    let tab = window.history.state?.studioTab;
    if (typeof tab !== 'string') {
      tab = crypto.randomUUID();
      window.history.replaceState({ ...window.history.state, studioTab: tab }, '');
    }
    return JSON.stringify([tab, project.projectId, project.branch]);
  } catch {
    return undefined;
  }
}

export function graphEditKey(key: string, rootId: string) {
  return 'graph-edit:' + JSON.stringify([key, rootId]);
}

export function useInitialSession(project: WorkspaceProject | null) {
  const [key] = useState(() => (project ? workspaceSessionKey(project) : undefined));
  const [session, setSession] = useState<WorkspaceSession | null>();
  useEffect(() => {
    if (!key) return;
    let active = true;
    void readSession<WorkspaceSession>('editor:' + key).then(async (value) => {
      if (!active) return;
      const valid =
        value &&
        (value.view === 'graph' || value.view === 'write') &&
        Array.isArray(value.proposals) &&
        Array.isArray(value.events) &&
        typeof value.verification?.scope === 'string';
      if (!valid || !value.documentId) {
        setSession(valid ? value : null);
        return;
      }
      // Load before mounting the editor so a nested comment restores against the staged text.
      const saved = await readSession<GraphEdit>(graphEditKey(key, value.documentId));
      if (!active) return;
      const graphEdit =
        saved?.source?.rootId === value.documentId &&
        typeof saved.source.text === 'string' &&
        validNotes(saved.notes) &&
        typeof saved.nodeId === 'string' &&
        (saved.draftText === undefined || typeof saved.draftText === 'string') &&
        (saved.draftNotes === undefined || validNotes(saved.draftNotes)) &&
        (saved.kind === 'root' ||
          (saved.kind === 'section' &&
            typeof saved.section?.title === 'string' &&
            typeof saved.body?.text === 'string'))
          ? saved
          : undefined;
      setSession({ ...value, graphEdit });
    });
    return () => {
      active = false;
    };
  }, [key]);
  return { key, session, loading: !!key && session === undefined };
}

export function useRememberSession(key: string | undefined, state: WorkspaceSession) {
  const {
    documentId,
    view,
    node,
    panel,
    explorer,
    designSection,
    projectSection,
    verification,
    checked,
    proposals,
    events,
  } = state;
  useEffect(() => {
    if (key)
      void writeSession('editor:' + key, {
        documentId,
        view,
        node,
        panel,
        explorer,
        designSection,
        projectSection,
        verification,
        checked,
        proposals,
        events,
      });
  }, [
    key,
    documentId,
    view,
    node,
    panel,
    explorer,
    designSection,
    projectSection,
    verification,
    checked,
    proposals,
    events,
  ]);
}
