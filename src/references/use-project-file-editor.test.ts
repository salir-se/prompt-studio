// @module-tag dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { CatalogRoot } from '../catalog/root-catalog';
import type { DocumentEditor } from '../hooks/use-document-editor';
import type { HistoryBoot } from '../hooks/use-history-boot';
import type { WorkspaceProjectController } from '../hooks/use-workspace-project';
import { SimpleHistoryProvider } from '../vcs/simple-history-provider';
import { MemorySnapshotStore } from '../vcs/snapshot-store';
import { useProjectFileEditor } from './use-project-file-editor';

const file = { path: 'docs/rules.md', text: 'Saved instructions', hash: 'original' };

function setup(draft = vi.fn(async (): Promise<void> => {})) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(file))),
  );
  const workspace = {
    project: { projectId: 'project', revision: 1, documents: [{ id: 'rules', ...file }] },
    draft,
    importReference: vi.fn(async () => {}),
  } as unknown as WorkspaceProjectController;
  const boot = { history: null, refreshAuthoredRoots: vi.fn(async () => []) } as unknown as HistoryBoot;
  const editor = { selectedRootId: 'rules', loadDocument: vi.fn() } as unknown as DocumentEditor;
  const onClose = vi.fn();
  return {
    ...renderHook(() => useProjectFileEditor(workspace, boot, editor, onClose)),
    onClose,
    draft,
    workspace,
    boot,
    editor,
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

it('keeps project recovery separate while previewing or closing a source file', async () => {
  // Given a project draft at the same path
  const { result, draft, onClose } = setup();
  const key = 'prompt-studio-file:project:docs/rules.md';
  const backup = JSON.stringify({ hash: file.hash, text: 'My edits' });
  sessionStorage.setItem(key, backup);
  // When previewing the original and attempting to edit or save
  await act(() => result.current.openSource('claude', file.path, null, 'rules'));
  expect(fetch).toHaveBeenCalledWith(
    '/__studio/prompt-repo/source-file?projectId=project&revision=1&id=claude&path=docs%2Frules.md',
    expect.objectContaining({ method: 'GET' }),
  );
  expect(result.current.source).toMatchObject({ id: 'claude', path: file.path, fragment: 'rules' });
  act(() => result.current.change('Overwrite'));
  await act(() => result.current.save());
  // Then the preview and draft are unchanged
  expect(result.current.draft).toBe(file.text);
  expect(result.current.dirty).toBe(false);
  expect(draft).not.toHaveBeenCalled();
  act(() => result.current.close());
  expect(onClose).toHaveBeenCalledOnce();
  expect(sessionStorage.getItem(key)).toBe(backup);
});

it('saves edits only to the project copy after a successful import', async () => {
  const { result, workspace, draft } = setup();
  await act(() => result.current.openSource('claude', file.path));
  await act(() => result.current.importSource());
  expect(workspace.importReference).toHaveBeenCalledWith({ id: 'claude', path: file.path, expectedHash: file.hash });
  expect(result.current.source).toBeUndefined();
  expect(result.current.dirty).toBe(false);
  act(() => result.current.change('New rules'));
  await act(() => result.current.save());
  expect(draft).toHaveBeenCalledWith({ files: [{ path: file.path, text: 'New rules', expectedHash: file.hash }] });
});

it('ignores a late source preview after switching to an editable project file', async () => {
  const { result } = setup();
  let resolve!: (response: Response) => void;
  vi.mocked(fetch).mockImplementationOnce(
    () =>
      new Promise<Response>((done) => {
        resolve = done;
      }),
  );
  let pending!: Promise<void>;
  act(() => {
    pending = result.current.openSource('claude', file.path);
  });
  expect(result.current.loading).toBe(true);
  await act(() => result.current.open(file.path));
  act(() => result.current.change('Keep this draft'));
  await act(async () => {
    resolve(new Response(JSON.stringify({ ...file, text: 'Original source' })));
    await pending;
  });
  expect(result.current.source).toBeUndefined();
  expect(result.current.draft).toBe('Keep this draft');
  expect(result.current.dirty).toBe(true);
});

it('leaves a stale source read-only after an import conflict', async () => {
  const { result, workspace, draft } = setup();
  vi.mocked(workspace.importReference!).mockRejectedValueOnce(new Error('Source changed.'));
  await act(() => result.current.openSource('claude', file.path));
  await act(() => result.current.importSource());
  expect(result.current.source?.id).toBe('claude');
  expect(result.current.error).toBe('Source changed.');
  expect(result.current.saving).toBe(false);
  expect(draft).not.toHaveBeenCalled();
});

it('does not reopen an abandoned preview when an in-flight import finishes', async () => {
  const { result, workspace, onClose } = setup();
  let resolve!: () => void;
  vi.mocked(workspace.importReference!).mockImplementation(
    () =>
      new Promise<void>((done) => {
        resolve = done;
      }),
  );
  await act(() => result.current.openSource('claude', file.path));
  let pending!: Promise<void>;
  act(() => {
    pending = result.current.importSource();
  });
  expect(result.current.saving).toBe(true);
  act(() => result.current.close());
  expect(onClose).not.toHaveBeenCalled();
  act(() => result.current.discard());
  await act(async () => {
    resolve();
    await pending;
  });
  expect(result.current.active).toBe(false);
  expect(result.current.source).toBeUndefined();
  expect(result.current.saving).toBe(false);
});

it('finishes durable prompt history synchronization after the file editor is abandoned', async () => {
  const provider = new SimpleHistoryProvider({ snapshotStore: new MemorySnapshotStore() });
  await provider.init(new Map([['rules', file.text]]));
  const project = await provider.createProject('History');
  let resolveSave = () => {};
  const save = new Promise<void>((resolve) => {
    resolveSave = resolve;
  });
  const { result, boot, editor } = setup(vi.fn(() => save));
  boot.history = { provider, activeProjectId: project.id, projects: [project] };
  vi.mocked(boot.refreshAuthoredRoots).mockResolvedValue([{ id: 'rules' } as CatalogRoot]);
  await act(() => result.current.open(file.path));
  act(() => result.current.change('Durable instructions'));
  let pending: Promise<void>;
  act(() => {
    pending = result.current.save();
  });
  act(() => result.current.discard());
  await act(async () => {
    resolveSave();
    await pending;
  });
  expect((await provider.heads(project.id)).get('rules')).toBe('Durable instructions');
  expect(boot.refreshAuthoredRoots).toHaveBeenCalledWith(project.id);
  expect(editor.loadDocument).not.toHaveBeenCalled();
  expect(result.current.active).toBe(false);
});

it('allows closing a saved file when browser recovery storage is unavailable', async () => {
  const { result, onClose } = setup();
  await act(() => result.current.open(file.path));
  vi.stubGlobal('sessionStorage', {
    removeItem() {
      throw new DOMException('Storage unavailable', 'SecurityError');
    },
  });
  act(() => result.current.close());
  expect(onClose).toHaveBeenCalledOnce();
  expect(result.current.active).toBe(false);
});

it.each(['saved', 'failed'])('does not reopen an abandoned file after an in-flight save %s', async (outcome) => {
  let resolveSave = () => {};
  const save = new Promise<void>((resolve, reject) => {
    resolveSave = outcome === 'saved' ? resolve : () => reject(new Error('Save unavailable'));
  });
  const { result, draft } = setup(vi.fn(() => save));
  await act(() => result.current.open(file.path));
  act(() => result.current.change('New instructions'));
  let pending: Promise<void>;
  act(() => {
    pending = result.current.save();
  });
  expect(draft).toHaveBeenCalledWith({
    files: [{ path: file.path, text: 'New instructions', expectedHash: file.hash }],
  });
  act(() => result.current.discard());
  await act(async () => {
    resolveSave();
    await pending;
  });
  expect(result.current.active).toBe(false);
  expect(result.current.file).toBeUndefined();
  expect(result.current.saving).toBe(false);
  if (outcome === 'saved') {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ ...file, text: 'New instructions', hash: 'saved' }))),
    );
    await act(() => result.current.open(file.path));
    expect(result.current.draft).toBe('New instructions');
    expect(result.current.file?.hash).toBe('saved');
    expect(result.current.dirty).toBe(false);
  }
});

it('saves and displays the same formatted Markdown in referenced files', async () => {
  const { result, draft } = setup();
  await act(() => result.current.open(file.path));
  act(() => result.current.change('##    Example\n{"name":"test"}'));
  await act(() => result.current.save());
  const text = '## Example\n{\n  "name": "test"\n}';
  expect(draft).toHaveBeenCalledWith({ files: [{ path: file.path, text, expectedHash: file.hash }] });
  expect(result.current.draft).toBe(text);
  expect(result.current.dirty).toBe(false);
});
