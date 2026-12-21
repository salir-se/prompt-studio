import { useEffect, useState } from 'react';
import { useInitialLink, useLinkPending, useLinkParam } from '../hooks/studio-links';
import { StartupError } from './StartupError';
import { Button } from '@prompt-studio/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@prompt-studio/ui/dialog';
import { loadStartup as load, type WorkspaceProject } from '../prompt-repo/prompt-repo-client';
import { startupImportFiles, type ClaudeStartup, type StartupFile } from '../prompt-repo/claude-startup';

export function useClaudeStartup(project: WorkspaceProject | null, initialFolder: string | null) {
  const [folder, setFolder] = useState(initialFolder ?? '');
  const [data, setData] = useState<{ key: string; value?: ClaudeStartup; error?: Error }>();
  const id = project?.files ? project.projectId : undefined;
  const revision = project?.revision;
  const key = JSON.stringify([id, revision, folder]);
  useEffect(() => {
    if (!id || revision === undefined) return;
    let active = true;
    void load(id, revision, folder)
      .then((value) => {
        if (active) setData({ key, value });
      })
      .catch((error) => {
        if (active) setData({ key, error });
      });
    return () => {
      active = false;
    };
  }, [id, revision, folder, key]);
  const plan = data?.key === key ? data.value : undefined;
  const error = !id ? new Error('This project has no file index.') : data?.key === key ? data.error : undefined;
  return {
    plan,
    error,
    setFolder,
    available: !!plan && !!(plan.startup.length || plan.later.length || plan.warnings.length),
  };
}

export function StartupGraph({
  project,
  model,
  onClose,
  onDesign,
  onImport,
  initialPath,
  opener,
}: {
  project: WorkspaceProject;
  model: ReturnType<typeof useClaudeStartup>;
  onClose: () => void;
  onDesign: () => void;
  onImport: (folder: string, paths: string[]) => Promise<void>;
  initialPath?: string;
  opener?: HTMLButtonElement;
}) {
  const { plan, error, setFolder } = model;
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<Error>();
  const eligible = plan && startupImportFiles(plan);
  const paths = eligible ? [...eligible.startup, ...eligible.later].map((row) => row.path) : [];
  async function importProject() {
    if (!plan || importing) return;
    setImporting(true);
    setImportError(undefined);
    try {
      await onImport(plan.folder, paths);
    } catch (cause) {
      setImportError(cause instanceof Error ? cause : new Error('Could not import this sequence.'));
      setImporting(false);
    }
  }
  const linked = Number(useInitialLink('instruction'));
  const [choice, setPath] = useState<string | undefined>(initialPath);
  const documents = plan ? [...plan.startup, ...plan.later] : [];
  const path = choice ?? documents[linked - 1]?.path;
  const position = documents.findIndex((doc) => doc.path === path) + 1;
  useLinkPending(!plan && !error);
  useLinkParam('launch', plan?.folder || undefined);
  useLinkParam('instruction', position ? String(position) : undefined);
  const [preview, setPreview] = useState<{ path: string; text: string }>();
  const [failed, setFailed] = useState<Error>();
  const { projectId, revision } = project;
  useEffect(() => {
    if (!path || !plan) return;
    let current = true;
    void load(projectId, revision, plan.folder, path)
      .then((result) => {
        if (!current) return;
        if (!result.preview) setFailed(new Error('Check the file location, size and encoding.'));
        else setPreview(result.preview);
      })
      .catch((error) => {
        if (current) setFailed(error);
      });
    return () => {
      current = false;
    };
  }, [projectId, revision, plan, path]);
  function show(next?: string) {
    setFailed(undefined);
    setPreview(undefined);
    setPath(next ?? '');
  }
  function card(file: StartupFile, index?: number) {
    return (
      <li key={file.path}>
        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-xl border bg-card p-3 text-left shadow-sm hover:border-foreground/50"
          onClick={() => show(file.path)}
        >
          {index !== undefined && (
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary font-mono text-xs text-primary-foreground">
              {String(index + 1).padStart(2, '0')}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block font-mono text-sm font-medium [overflow-wrap:anywhere]">{file.path}</span>
            <span className="block text-xs text-muted-foreground [overflow-wrap:anywhere]">
              {file.reason}
              {file.local && ' · Local only'}
            </span>
          </span>
          <span aria-hidden="true">›</span>
        </button>
      </li>
    );
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !importing) onClose();
      }}
    >
      <DialogContent
        nativeScroll
        onCloseAutoFocus={(event) => {
          if (opener?.isConnected) {
            event.preventDefault();
            opener.focus();
          }
        }}
        className="studio flex h-[85dvh] flex-col gap-0 overflow-hidden p-0 sm:w-[min(60rem,94vw)] sm:max-w-none sm:p-0"
      >
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-card py-4 pr-14 pl-5">
          <div>
            <DialogTitle>Claude Code startup</DialogTitle>
            <DialogDescription className="mt-1 text-xs">
              Expected project context · No session recorded
            </DialogDescription>
          </div>
          {path ? (
            <Button type="button" variant="outline" onClick={() => show()}>
              Back to sequence
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={onDesign}>
              {project.definitions.contextGraph ? 'Open saved plan' : 'Design loading sequence'}
            </Button>
          )}
        </header>
        <div key={path ?? plan?.folder} className="min-h-0 flex-1 overflow-auto bg-muted/25 p-4 sm:p-6">
          {error ? (
            <StartupError error={error} action="discovery" />
          ) : !plan ? (
            <p role="status">Checking project files…</p>
          ) : path ? (
            <div className="space-y-3">
              <h3 className="font-mono text-sm [overflow-wrap:anywhere]">{path}</h3>
              {failed ? (
                <StartupError error={failed} action="preview" />
              ) : preview?.path === path ? (
                <pre className="whitespace-pre-wrap rounded-xl border bg-card p-4 text-sm leading-relaxed [overflow-wrap:anywhere]">
                  {preview.text}
                </pre>
              ) : (
                <p role="status">Reading file…</p>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {project.refresh && (
                <div className="text-sm [overflow-wrap:anywhere]">
                  <span className="mr-3 font-semibold">
                    {project.refresh.startup ? 'Source folder' : 'Project root'}
                  </span>
                  {project.projectRoot ? (
                    <code className="select-all">{project.projectRoot}</code>
                  ) : (
                    <span>Open Studio directly on the host computer to see the local folder.</span>
                  )}
                </div>
              )}
              {importError && <StartupError error={importError} action="import" plan={plan} />}
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="launch-folder" className="text-sm font-semibold">
                  Launch folder
                </label>
                <select
                  id="launch-folder"
                  className="min-w-0 max-w-full flex-1 rounded-lg border bg-card px-3 py-2 font-mono text-sm"
                  value={plan.folder}
                  disabled={importing}
                  onChange={(event) => {
                    setImportError(undefined);
                    setFolder(event.target.value);
                  }}
                >
                  {plan.folders.map((dir) => (
                    <option key={dir} value={dir}>
                      {dir || 'Project root'}
                    </option>
                  ))}
                </select>
              </div>
              {!!plan.warnings.length && (
                <ul
                  className="rounded-lg border bg-card p-3 text-xs [overflow-wrap:anywhere]"
                  aria-label="Startup warnings"
                >
                  {plan.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              )}
              {!!plan.configuration.length && (
                <div className="text-xs text-muted-foreground">
                  Host configuration · {plan.configuration.join(' · ')} · Settings and hooks are not executed.
                </div>
              )}
              <div className="grid items-start gap-6 md:grid-cols-2">
                <section aria-label="Startup instructions">
                  <h3 className="text-base font-semibold">At session start · {plan.startup.length}</h3>
                  <p className="mt-1 mb-4 text-xs text-muted-foreground">
                    Full instructions in logical order. Imports follow their source.
                  </p>
                  {plan.startup.length ? (
                    <ol className="space-y-4 [&>li+li]:relative [&>li+li]:before:absolute [&>li+li]:before:bottom-full [&>li+li]:before:left-7 [&>li+li]:before:h-4 [&>li+li]:before:border-l [&>li+li]:before:border-foreground/50">
                      {plan.startup.map(card)}
                    </ol>
                  ) : (
                    <p className="text-sm">No startup instructions found in this folder or its project ancestors.</p>
                  )}
                </section>
                <div className="space-y-5">
                  {plan.later.some((row) => row.metadata) && (
                    <section aria-label="Discovered at startup">
                      <h3 className="text-base font-semibold">Discovered at startup</h3>
                      <p className="mt-1 mb-3 text-xs text-muted-foreground">
                        Descriptions can be available early. Full instructions wait for a trigger.
                      </p>
                      <ul className="space-y-2">{plan.later.filter((row) => row.metadata).map((row) => card(row))}</ul>
                    </section>
                  )}
                  {plan.later.some((row) => !row.metadata) && (
                    <section aria-label="On demand">
                      <h3 className="mb-3 text-base font-semibold">On demand</h3>
                      <ul className="space-y-2">{plan.later.filter((row) => !row.metadata).map((row) => card(row))}</ul>
                    </section>
                  )}
                </div>
              </div>
              <p className="border-t pt-3 text-xs leading-relaxed text-muted-foreground">
                Project defaults only. Personal and managed settings, memory, plugins and hooks can change a session.
                Check <code>/context all</code> in Claude Code to confirm loaded files. Files marked Local only stay out
                of exports.
              </p>
            </div>
          )}
        </div>
        {plan && !path && !!documents.length && (
          <footer className="flex shrink-0 flex-wrap items-center gap-3 border-t bg-card px-5 py-3">
            <div className="min-w-48 flex-1 text-xs leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">
                {paths.length
                  ? `Create a new project with ${paths.length} editable ${paths.length === 1 ? 'file' : 'files'}${eligible?.startup.length ? ' and a saved context graph' : ''}.`
                  : 'No shareable files in this sequence.'}
              </p>
              <p>
                Studio also copies eligible @ dependencies. Original files stay unchanged.
                {paths.length < documents.length && ' Local instructions stay private.'}
              </p>
            </div>
            <Button type="button" disabled={!paths.length || importing} onClick={() => void importProject()}>
              {importing ? 'Importing…' : 'Import as project'}
            </Button>
          </footer>
        )}
      </DialogContent>
    </Dialog>
  );
}
