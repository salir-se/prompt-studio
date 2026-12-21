import { useCallback, useEffect, useRef, useState } from 'react';
import { moveAnnotations } from '../design/annotations';
import { formatForSave } from '../formatting/prompt';
import { promptDesignProviderKey, serializePromptDesign } from '../design/prompt-design-project';
import type { DocumentEditor } from '../hooks/use-document-editor';
import type { HistoryBoot } from '../hooks/use-history-boot';
import type { WorkspaceProjectController } from '../hooks/use-workspace-project';
import { readReferencedFile, type OpenFile } from './read-referenced-file';
import { fileReadError } from './file-read-error';
import { promptDesignPath, readWorkspacePrompt, workspaceFileForDesign } from '../prompt-repo/workspace-document';

type SourcePreview = { id: string; path: string; fragment?: string; projectId: string };
type FailedRead = {
  projectId: string;
  revision: number;
  generation: number;
  path: string;
  report: ReturnType<typeof fileReadError>;
};
export function useProjectFileEditor(
  workspace: WorkspaceProjectController,
  boot: HistoryBoot,
  editor: DocumentEditor,
  onClose: () => void,
) {
  const [file, setFile] = useState<OpenFile>();
  const [source, setSource] = useState<SourcePreview>();
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [failedRead, setFailedRead] = useState<FailedRead>();
  const [saved, setSaved] = useState(false);
  const request = useRef(0);
  const opener = useRef<HTMLElement | null>(null);
  const projectDocument = workspace.project?.documents.find((candidate) => candidate.path === file?.path);
  const native = file && !source ? readWorkspacePrompt(file.text, projectDocument?.designText) : null;
  const baseline = native?.text ?? file?.text ?? '';
  const dirty = !!file && !source && draft !== baseline;
  const recoveryKey = useCallback(
    (path: string) => `prompt-studio-file:${workspace.project?.projectId}:${path}`,
    [workspace.project?.projectId],
  );
  useEffect(() => {
    if (!file || source) return;
    try {
      if (dirty) sessionStorage.setItem(recoveryKey(file.path), JSON.stringify({ hash: file.hash, text: draft }));
      else sessionStorage.removeItem(recoveryKey(file.path));
    } catch {
      setError('Browser recovery storage is unavailable. Keep this tab open and save or copy your draft.');
    }
  }, [file, source, draft, dirty, recoveryKey]);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  function clearRecovery(path: string) {
    try {
      sessionStorage.removeItem(recoveryKey(path));
    } catch {
      // Unavailable recovery storage must not trap the user in a closed or discarded file.
    }
  }
  function discard() {
    if (file && !source) clearRecovery(file.path);
    request.current++;
    setFile(undefined);
    setSource(undefined);
    setError(undefined);
    setFailedRead(undefined);
    setLoading(false);
  }
  function canLeave() {
    return !saving && (!dirty || window.confirm('Discard unsaved changes to the referenced file?'));
  }
  async function load(path: string, returnFocus?: HTMLElement | null, preview?: SourcePreview) {
    if (!workspace.project || !canLeave()) return;
    if (file && dirty) clearRecovery(file.path);
    opener.current = returnFocus ?? (document.activeElement as HTMLElement);
    const generation = ++request.current;
    setLoading(true);
    setError(undefined);
    setFailedRead(undefined);
    setFile(undefined);
    setSource(preview);
    setSaved(false);
    const { projectId, revision } = workspace.project;
    try {
      const next = await readReferencedFile(workspace.project, path, preview?.id);
      if (generation !== request.current) return;
      if (preview) {
        setFile(next);
        setDraft(next.text);
      } else editProjectCopy(next);
    } catch (cause) {
      if (generation === request.current)
        setFailedRead({ projectId, revision, generation, path, report: fileReadError(cause, preview) });
    } finally {
      if (generation === request.current) setLoading(false);
    }
  }
  function editProjectCopy(next: OpenFile) {
    const { path } = next;
    let savedDraft: string | null = null;
    try {
      savedDraft = sessionStorage.getItem(recoveryKey(path));
    } catch {
      setError('Browser recovery storage is unavailable. Keep this tab open until you save your edits.');
    }
    let recovered: { hash: string; text: string } | undefined;
    try {
      const value = savedDraft ? JSON.parse(savedDraft) : null;
      if (typeof value?.hash === 'string' && typeof value.text === 'string') recovered = value;
    } catch {
      /* A malformed cache must not prevent opening the saved file. */
    }
    const text = readWorkspacePrompt(next.text)?.text ?? next.text;
    if (recovered?.text === text) recovered = undefined;
    setSource(undefined);
    setFile(recovered ? { ...next, hash: recovered.hash } : next);
    setDraft(recovered?.text ?? text);
    if (recovered)
      setError(
        recovered.hash === next.hash
          ? 'Recovered unsaved file edits. Review and save when ready.'
          : 'Recovered edits belong to an older file. Copy your draft, close the file, and reopen the saved version before merging.',
      );
  }
  async function importSource() {
    if (!source || !file || saving) return;
    const generation = request.current;
    setSaving(true);
    setError(undefined);
    try {
      if (source.projectId !== workspace.project?.projectId || !workspace.importReference)
        throw new Error('Reopen the original project to import this file.');
      await workspace.importReference({ id: source.id, path: file.path, expectedHash: file.hash });
      if (generation === request.current) editProjectCopy(file);
    } catch (cause) {
      if (generation === request.current) setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSaving(false);
    }
  }
  async function save() {
    if (!file || source || saving || !dirty) return;
    const generation = request.current;
    setSaving(true);
    setError(undefined);
    setSaved(false);
    try {
      const notes = moveAnnotations(native?.design.annotations ?? [], baseline, draft);
      const { text: raw, notes: formattedNotes } =
        native || /\.(?:md|markdown)$/i.test(file.path) ? formatForSave(draft, notes) : { text: draft, notes };
      const updated = native
        ? workspaceFileForDesign(
            native.design.annotations ? { ...native.design, annotations: formattedNotes } : native.design,
            raw,
            native.configuration,
          )
        : undefined;
      await workspace.draft({
        files: [{ path: file.path, text: raw, expectedHash: file.hash }],
        ...(updated ? { documents: [{ path: promptDesignPath(file.path), text: updated.designText! }] } : {}),
      });
      const hash = Array.from(
        new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))),
        (v) => v.toString(16).padStart(2, '0'),
      ).join('');
      if (generation === request.current) {
        setDraft(raw);
        setFile({ ...file, text: raw, hash });
        setSaved(true);
      }
      const document = workspace.project?.documents.find((candidate) => candidate.path === file.path);
      if (document && boot.history) {
        const { provider, activeProjectId } = boot.history;
        await provider.commit({
          projectId: activeProjectId,
          rootKey: document.id,
          text: raw,
          message: `Edit ${file.path}`,
        });
        const design = updated ? readWorkspacePrompt(raw, updated.designText)?.design : undefined;
        if (design)
          await provider.commit({
            projectId: activeProjectId,
            rootKey: promptDesignProviderKey(document.id),
            text: serializePromptDesign(design),
            message: `Update ${file.path} design`,
          });
        await provider.persist();
        const roots = await boot.refreshAuthoredRoots(activeProjectId);
        const root = roots.find((candidate) => candidate.id === document.id);
        if (generation === request.current && root && editor.selectedRootId === root.id) editor.loadDocument(root);
      }
    } catch (cause) {
      if (generation === request.current) setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSaving(false);
    }
  }
  const canRetry =
    failedRead &&
    failedRead.projectId === workspace.project?.projectId &&
    failedRead.revision === workspace.project.revision;
  return {
    file,
    source,
    draft,
    dirty,
    loading,
    saving,
    error,
    readError: failedRead && {
      ...failedRead.report,
      path: failedRead.path,
      retry: canRetry
        ? async () => {
            if (failedRead.generation === request.current) await load(failedRead.path, opener.current, source);
          }
        : undefined,
    },
    saved,
    active: !!file || loading || !!error || !!failedRead,
    change(text: string) {
      if (source) return;
      setDraft(text);
      setSaved(false);
    },
    open: (path: string, returnFocus?: HTMLElement | null) => load(path, returnFocus),
    async openSource(id: string, path: string, returnFocus?: HTMLElement | null, fragment?: string) {
      if (workspace.project)
        await load(path, returnFocus, { id, path, fragment, projectId: workspace.project.projectId });
    },
    importSource,
    save,
    discard,
    close() {
      if (canLeave()) {
        const target = opener.current;
        discard();
        onClose();
        const generation = request.current;
        // Wait for the inspector and its inert canvas boundary to unmount before restoring focus.
        requestAnimationFrame(() => {
          if (generation === request.current && target?.isConnected) target.focus();
        });
      }
    },
  };
}
export type ProjectFileEditor = ReturnType<typeof useProjectFileEditor>;
