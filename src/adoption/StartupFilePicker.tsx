import { Button } from '@prompt-studio/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@prompt-studio/ui/dialog';
import { useEffect, useState } from 'react';
import { startupImportFiles, type ClaudeStartup } from '../prompt-repo/claude-startup';
import { loadStartup, type WorkspaceProject } from '../prompt-repo/prompt-repo-client';

export function StartupFilePicker({
  project,
  onChoose,
  onClose,
}: {
  project: WorkspaceProject;
  onChoose: (file: NonNullable<ClaudeStartup['preview']>) => void;
  onClose: () => void;
}) {
  const { projectId, revision } = project;
  const source = project.refresh?.startup && project.projectRoot ? 'checkout' : undefined;
  const [folder, setFolder] = useState('');
  const [path, setPath] = useState('');
  const [plan, setPlan] = useState<ClaudeStartup>();
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [reading, setReading] = useState(false);
  useEffect(() => {
    let active = true;
    setPlan(undefined);
    setError(undefined);
    setPath('');
    void loadStartup(projectId, revision, folder, '', source).then(
      (result) => {
        if (active) setPlan(result);
      },
      (cause) => {
        if (active) setError(cause.message);
      },
    );
    return () => {
      active = false;
    };
  }, [projectId, revision, folder, source, attempt]);

  async function choose() {
    if (!plan || !path || reading) return;
    setReading(true);
    setError(undefined);
    try {
      const current = await loadStartup(projectId, revision, plan.folder, path, source);
      const { startup, later } = startupImportFiles(current);
      if (
        current.folder !== plan.folder ||
        current.preview?.path !== path ||
        ![...startup, ...later].some((row) => row.path === path)
      ) {
        throw new Error('The sequence changed. Reload the files and choose an instruction again.');
      }
      onChoose(current.preview);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read this instruction.');
    } finally {
      setReading(false);
    }
  }
  const eligible = plan && startupImportFiles(plan);
  const groups = eligible
    ? [
        { label: 'At session start', files: eligible.startup },
        { label: 'Discovered at startup', files: eligible.later.filter((row) => row.metadata) },
        { label: 'On demand', files: eligible.later.filter((row) => !row.metadata) },
      ]
    : [];
  const selected = groups.flatMap((group) => group.files).find((file) => file.path === path);
  const selectStyle = 'min-w-0 w-full rounded-md border bg-card px-2 py-2 font-mono text-sm';
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !reading) onClose();
      }}
    >
      <DialogContent className="studio max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Claude Code loading sequence</DialogTitle>
          <DialogDescription>
            Choose one instruction to review. Saving adds a copy to this project and keeps the loading sequence
            unchanged.
          </DialogDescription>
        </DialogHeader>
        {source && (
          <p className="break-all text-xs text-muted-foreground">
            Source folder <code>{project.projectRoot}</code>
          </p>
        )}
        {plan && (
          <>
            <label className="grid min-w-0 gap-1 text-sm font-medium">
              Launch folder
              <select
                className={selectStyle}
                aria-label="Launch folder"
                disabled={reading}
                value={plan.folder}
                onChange={(event) => setFolder(event.target.value)}
              >
                {plan.folders.map((dir) => (
                  <option key={dir} value={dir}>
                    {dir || 'Project root'}
                  </option>
                ))}
              </select>
            </label>
            {groups.some((group) => group.files.length) ? (
              <label className="grid min-w-0 gap-1 text-sm font-medium">
                Instruction file
                <select
                  className={selectStyle}
                  aria-label="Instruction file"
                  disabled={reading}
                  value={path}
                  onChange={(event) => {
                    setPath(event.target.value);
                    setError(undefined);
                  }}
                >
                  <option value="">Choose an instruction…</option>
                  {groups
                    .filter((group) => group.files.length)
                    .map((group) => (
                      <optgroup key={group.label} label={group.label}>
                        {group.files.map((file) => (
                          <option key={file.path} value={file.path}>
                            {file.path}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                </select>
                {selected && (
                  <span className="break-words text-xs font-normal text-muted-foreground">{selected.reason}</span>
                )}
              </label>
            ) : (
              <p className="text-sm" role="status">
                No shareable Claude Code instructions found for this folder. Local-only files stay out of the project.
              </p>
            )}
          </>
        )}
        {!plan && !error && (
          <p role="status" className="text-sm">
            Looking for instructions…
          </p>
        )}
        {error && (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
              Reload files
            </Button>
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" disabled={reading} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={!selected || reading} onClick={() => void choose()}>
            {reading ? 'Reading…' : 'Use selected file'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
