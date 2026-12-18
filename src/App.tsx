import { useState, useEffect, useRef } from 'react';
import { Button } from '@prompt-studio/ui/button';
import { useLinkEntry, useLinkGuard, useLinkParam, useLinkReady } from './hooks/studio-links';
import { workspaceCommands } from './control/workspace-commands';
import { connectWsControlChannel } from './control/ws-control-channel';
import { type AppProps, StudioEditor } from './StudioEditor';
import { useWorkspaceProject } from './hooks/use-workspace-project';
import { PromptRepoPanel } from './prompt-repo/PromptRepoPanel';
import { ShortcutEducation } from './shortcuts/ShortcutEducation';

export { unreadableReason } from './components/Sidebar';
export { spliceSectionBody } from './hooks/use-document-editor';
export {
  filterDeclaredKnownPlaceholderFindings,
  resolveSessionSamplesForPreview,
} from './hooks/use-variables-registry';
export type { AppProps } from './StudioEditor';

// The first visit has no editor or history provider yet. Only workspace actions are available.
function WelcomeControl({ workspace }: { workspace: ReturnType<typeof useWorkspaceProject> }) {
  const firstVisit = useRef(workspace);
  useEffect(() => {
    const state = { ready: true, projectId: null, projectName: null, documentId: null, view: null };
    const commands = workspaceCommands(
      firstVisit.current,
      () => {},
      () => channel.publishState({ ...state, ready: false }),
    );
    const channel = connectWsControlChannel(
      (command) => commands[command],
      () => state,
    );
    return () => channel.close();
  }, []);
  return null;
}

export function App(props: AppProps = {}): React.JSX.Element {
  const workspace = useWorkspaceProject();
  const entry = useLinkEntry();
  const [openingLink, setOpeningLink] = useState(false);
  const [continueHere, setContinueHere] = useState(false);
  const [error, setError] = useState('');
  const linkedProject = entry?.get('project');
  const mismatch =
    linkedProject && workspace.project?.projectId !== linkedProject && !workspace.generation && !continueHere;
  useLinkGuard(workspace.busy || !!workspace.pending || !!workspace.error);
  useLinkParam('project', workspace.project?.projectId);
  useLinkReady(!workspace.loading && workspace.enabled && !workspace.project && !mismatch);
  if (workspace.loading) return <p role="status">Opening your project…</p>;
  if (mismatch)
    return (
      <main className="studio mx-auto max-w-lg space-y-4 p-8">
        <h1 className="text-xl font-semibold">Open the linked project?</h1>
        <p>
          This link targets <code>{linkedProject}</code>. Switching projects changes the active project for this Studio
          server.
        </p>
        {error && <p role="alert">{error}</p>}
        {workspace.enabled && (
          <Button
            disabled={workspace.busy}
            onClick={() => {
              setOpeningLink(true);
              void workspace
                .switchProject('resume', { projectId: linkedProject })
                .catch(() => setError('The linked project could not be opened on this server.'));
            }}
          >
            Open linked project
          </Button>
        )}
        <Button
          variant="outline"
          disabled={workspace.busy}
          onClick={() => {
            if (entry) for (const key of [...entry.keys()]) entry.delete(key);
            setContinueHere(true);
          }}
        >
          Stay here
        </Button>
      </main>
    );
  if (workspace.enabled && !workspace.project)
    return (
      <ShortcutEducation>
        <WelcomeControl workspace={workspace} />
        <PromptRepoPanel workspace={workspace} presentation="welcome" onClose={() => undefined} />
      </ShortcutEducation>
    );
  return (
    <ShortcutEducation>
      <div className="studio" inert={workspace.busy}>
        <StudioEditor
          key={`${workspace.project?.projectId ?? 'developer'}:${workspace.generation}`}
          {...props}
          entry={
            !continueHere &&
            (!workspace.generation ||
              (openingLink && workspace.generation === 1 && linkedProject === workspace.project?.projectId))
              ? entry
              : workspace.initialEntry
          }
          workspace={workspace}
        />
        {workspace.busy && <p role="status">Updating project…</p>}
      </div>
    </ShortcutEducation>
  );
}
