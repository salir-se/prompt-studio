import { ControlCommandError } from '@prompt-studio/control-protocol';
import { promptSectionId } from '@prompt-studio/prompts';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DeveloperProjectPicker } from './DeveloperProjectPicker';
import { StudioOverlays } from './StudioOverlays';
import { usePromptAdoption } from './adoption/use-prompt-adoption';
import type { CatalogRoot, CatalogVariant } from './catalog/root-catalog';
import { AppBanners } from './components/AppBanners';
import { DocumentPathList, DocumentPaths } from './components/DocumentPaths';
import { ProjectSaveStatus } from './components/ProjectSaveStatus';
import { PromptExplorer } from './components/PromptExplorer';
import { PromptOutline } from './components/PromptOutline';
import { PromptWriter } from './components/PromptWriter';
import { StartupGraph, useClaudeStartup } from './components/ClaudeStartup';
import { ContextExplorer } from './components/ContextExplorer';
import { Sidebar } from './components/Sidebar';
import { StatusBar } from './components/StatusBar';
import { ProjectMarkdownLinks } from './references/ProjectMarkdownLinks';
import { WorkspaceSplit } from './components/WorkspaceSplit';
import { StudioEmptyState } from './components/StudioEmptyState';
import { TopBar } from './components/TopBar';
import type { PromptComposerHandle } from './composing/PromptComposer';
import { workspaceCommands } from './control/workspace-commands';
import { useAppControlChannel } from './control/use-app-control-channel';
import type { EditorEvent } from './control/editor-resource';
import { agentAnnotations } from './design/agent-reviews';
import { indexSectionAnnotations } from './design/annotations';
import type { FormatRange } from './formatting/prompt';
import { linkedSession, useEditorLink } from './hooks/editor-links';
import { useLinkReady, useLinkGuard, useLinkParam, useLinkPending } from './hooks/studio-links';
import { useInitialSession, useRememberSession, type WorkspaceSession } from './hooks/workspace-session';
import { useBanners } from './hooks/use-banners';
import { useCommitSignal } from './hooks/use-commit-signal';
import { useDocumentEditor } from './hooks/use-document-editor';
import { useExplorerState } from './hooks/use-explorer-state';
import { useExportImport } from './hooks/use-export-import';
import { useHistoryBoot } from './hooks/use-history-boot';
import { useHistoryDrawer } from './hooks/use-history-drawer';
import { useNodeSelection } from './hooks/use-node-selection';
import { usePanelState } from './hooks/use-panel-state';
import { useProjectActions } from './hooks/use-project-actions';
import { usePromptDraft, usePromptSaveShortcut } from './hooks/use-prompt-draft';
import { useSkillsSelection } from './hooks/use-skills-selection';
import { useStructureEdits } from './hooks/use-structure-edits';
import { useStudioShortcuts } from './hooks/use-studio-shortcuts';
import { filterDeclaredKnownPlaceholderFindings, useVariablesRegistry } from './hooks/use-variables-registry';
import { useVerificationWorkspace } from './hooks/use-verification-workspace';
import { WHOLE_PROMPT } from './panels/verification/verification-editing';
import type { WorkspaceProjectController } from './hooks/use-workspace-project';
import { verifyDisabledReason } from './panels/VerificationPanel';
import { createPromptAuthoringActions } from './prompt-authoring-actions';
import { downloadProjectJson } from './prompt-repo/PromptRepoPanel';
import { workspaceFileForRoot } from './prompt-repo/workspace-document';
import { ProjectGraphWorkspace } from './references/ProjectGraphWorkspace';
import { useProjectFileEditor } from './references/use-project-file-editor';
import type { HistoryProviderKind } from './vcs/history-factory';
import type { SnapshotStore } from './vcs/snapshot-store';

export interface AppProps {
  historyProviderKind?: HistoryProviderKind;
  snapshotStore?: SnapshotStore;
}

type StudioProps = AppProps & { workspace: WorkspaceProjectController; entry?: URLSearchParams };

export function StudioEditor(props: StudioProps) {
  const { key, session, loading } = useInitialSession(props.workspace.project);
  if (loading) return <p role="status">Restoring your workspace…</p>;
  return (
    <Editor {...props} sessionKey={key} initial={linkedSession(props.entry, session, !!props.workspace.project)} />
  );
}

function Editor({
  historyProviderKind = 'auto',
  snapshotStore,
  workspace,
  sessionKey,
  initial,
  entry,
}: StudioProps & { sessionKey?: string; initial?: WorkspaceSession }): React.JSX.Element {
  const { project } = workspace;
  const [initialWorkspace] = useState(project ?? undefined);
  const banners = useBanners();
  const { setErrorMessage } = banners;
  const [restoring, setRestoring] = useState<'document' | 'draft' | null>(initial ? 'document' : null);
  const [view, setView] = useState<'write' | 'graph'>(initial?.view ?? (project ? 'write' : 'graph'));
  const startup = useClaudeStartup(project, entry?.get('dialog') === 'startup' ? entry.get('launch') : null);
  const [startupView, setStartupView] = useState<{ opener?: HTMLButtonElement; path?: string }>();
  const [context, setContext] = useState<{ opener?: HTMLButtonElement; link?: URLSearchParams }>();
  const explorer = useExplorerState();
  const writer = useRef<PromptComposerHandle>(null);
  const [newPromptOpen, setNewPromptOpen] = useState(false);
  const [designSectionId, setDesignSectionId] = useState(initial?.designSection);
  const [projectSection, setProjectSection] = useState<'project' | 'versions' | 'share'>(
    initial?.projectSection ?? 'project',
  );

  const boot = useHistoryBoot({
    historyProviderKind,
    snapshotStore,
    setErrorMessage,
    workspace: initialWorkspace,
    configuration: !project ? entry?.get('configuration') || undefined : undefined,
  });
  const { manifest, allRoots, history } = boot;
  const signal = useCommitSignal();
  const editor = useDocumentEditor({
    boot,
    signal,
    setErrorMessage,
    saveDocument: project
      ? async (root, text) => {
          const existing = project?.documents.find((document) => document.id === root.id);
          const file = workspaceFileForRoot(root, text, existing);
          await workspace.draft({ documents: [file] });
        }
      : undefined,
  });
  const { doc, selectedRoot, tree, model } = editor;
  const { notesBySection, commentCounts } = useMemo(
    () => indexSectionAnnotations(tree, selectedRoot?.design?.annotations),
    [tree, selectedRoot?.design?.annotations],
  );
  const documentSessionKey =
    sessionKey && doc
      ? JSON.stringify(doc.variantSymbol ? [sessionKey, doc.rootId, doc.variantSymbol] : [sessionKey, doc.rootId])
      : undefined;
  const [editorEvents, setEditorEvents] = useState<readonly EditorEvent[]>(initial?.events ?? []);
  function recordEditorEvent(action: EditorEvent['action'], rootId = doc?.rootId ?? null) {
    const next = { action, rootId, at: new Date().toISOString() };
    setEditorEvents((current) => {
      const previous = current.at(-1);
      const sameEdit = action === 'document.edited' && previous?.action === action && previous.rootId === rootId;
      const retained = sameEdit ? current.slice(0, -1) : current;
      return [...retained.slice(-19), next];
    });
  }
  const writing = usePromptDraft({
    sessionKey,
    document: doc,
    annotations: selectedRoot?.design?.annotations,
    onApply(text, message, notes) {
      const saved = editor.commitUndoableEdit(text, message, notes, 'document');
      recordEditorEvent('document.applied');
      return saved;
    },
    onError: setErrorMessage,
  });
  const selection = useNodeSelection({ editor, banners, sessionKey, initialEdit: initial?.graphEdit });
  const referenceEditor = useProjectFileEditor(workspace, boot, editor, () => selection.selectNode(undefined));
  const panels = usePanelState(writing, referenceEditor);
  const { activePanel, openPanel, closePanel } = panels;

  function commitAgentEdit(text: string, message: string, format?: FormatRange | 'document') {
    requireIdleEditor();
    if (!doc || savingAnnotations.current || workspace.error)
      throw new ControlCommandError('command_failed', 'Finish saving the project before editing.');
    const notes = agentAnnotations(selectedRoot?.design?.annotations ?? [], doc.text, text);
    return editor.commitUndoableEdit(text, message, notes, format);
  }
  const structure = useStructureEdits({ editor, commitAgentEdit });
  const registry = useVariablesRegistry({ boot, editor, projectDefinitions: project?.definitions });
  const skills = useSkillsSelection({ boot, editor });

  const projects = useProjectActions({ boot, editor, registry, banners, signal, resetWorkingState });
  const drawer = useHistoryDrawer({ boot, editor, panels, signal, banners });
  const transfer = useExportImport({ boot, editor, registry, projects, panels, banners });

  const verificationWorkspace = useVerificationWorkspace({
    initial,
    editor,
    workspace,
    panels,
    result: registry.displayedVerificationResult,
  });
  const attributedVerification = verificationWorkspace.attributed;

  // Wait for the server-backed roots before restoring navigation. Never replay a
  // cached copy of the agent's text or a model response over the current project.
  useLayoutEffect(() => {
    if (!initial || !restoring || !history) return;
    if (restoring === 'draft') {
      if (!writing.restoring) setRestoring(null);
      return;
    }
    const root = allRoots.find((candidate) => candidate.id === initial.documentId);
    const variant = root?.variants?.find((item) => item.symbol === entry?.get('variant'));
    if (root && (root.loadability === 'constant' || variant)) {
      registry.rebuildForRoot(root.id, history.activeProjectId);
      if (!variant && (initial.checked || initial.panel === 'verify')) editor.openVerifiedDocument(root);
      else editor.loadDocument(root, variant);
      selection.selectNode(initial.node);
      if (
        initial.panel &&
        (initial.panel !== 'design' || root.design) &&
        ((initial.panel !== 'run' && initial.panel !== 'evaluate') || project)
      )
        openPanel(initial.panel);
    } else if (initial.documentId) {
      setErrorMessage('The linked document or variant is unavailable in this project.');
    } else if (initial.panel && ['tools', 'variables', 'help', 'prompts'].includes(initial.panel)) {
      openPanel(initial.panel);
    }
    if (!explorer.drawer && !initial.explorer) explorer.close();
    if (explorer.drawer && entry?.get('explorer') === 'open' && !explorer.open) explorer.toggle();
    setRestoring('draft');
  }, [
    initial,
    restoring,
    writing.restoring,
    history,
    allRoots,
    registry,
    editor,
    selection,
    openPanel,
    explorer,
    entry,
    project,
    setErrorMessage,
  ]);

  useRememberSession(history && !restoring ? sessionKey : undefined, {
    documentId: doc?.rootId,
    view,
    node: selection.selectedGraphNode?.id,
    // Returning from the project picker should reveal the document we left.
    panel: activePanel === 'prompts' && projectSection === 'project' ? null : activePanel,
    explorer: explorer.drawer || explorer.open,
    designSection: designSectionId,
    projectSection,
    verification: verificationWorkspace.target,
    checked: !!editor.verificationResult,
    proposals: verificationWorkspace.proposals.proposals,
    events: editorEvents,
  });

  function resetWorkingState(): void {
    selection.resetSelection();
    editor.discardWorkingState();
    banners.clearMessages();
    panels.closePanel();
    transfer.close();
    setDesignSectionId(undefined);
  }

  function handleSelectRoot(root: CatalogRoot): boolean {
    if (root.id === editor.selectedRootId && !activePanel) {
      explorer.reset();
      return true;
    }
    if (!panels.confirmDiscard()) return false;
    resetWorkingState();
    registry.rebuildForRoot(root.id, history?.activeProjectId ?? null);
    editor.loadDocument(root);
    explorer.reset();
    return true;
  }

  function handleSelectVariant(root: CatalogRoot, variant: CatalogVariant): boolean {
    if (doc?.rootId === root.id && doc.variantSymbol === variant.symbol && !activePanel) {
      explorer.reset();
      return true;
    }
    if (!panels.confirmDiscard()) return false;
    resetWorkingState();
    registry.rebuildForRoot(root.id, history?.activeProjectId ?? null);
    editor.loadDocument(root, variant);
    return true;
  }

  function handleRemoveSection(nodeId: string): boolean {
    const removed = structure.removeSection(nodeId);
    if (removed) selection.handleNodeRemoved(nodeId);
    return removed !== null;
  }

  function handleCreatePrompt(): void {
    if (closePanel()) setNewPromptOpen(true);
  }

  function handleOpenSectionDesign(nodeId: string): void {
    const node = model.nodes.find((candidate) => candidate.id === nodeId);
    if (!selectedRoot?.design || node?.data.kind !== 'section') return;
    if (!panels.confirmDiscard()) return;
    setDesignSectionId(
      node.data.node.id === 'prose-document' ? undefined : promptSectionId(selectedRoot.id, node.data.node),
    );
    openPanel('design');
  }

  const authoring = createPromptAuthoringActions({
    boot,
    editor,
    workspace,
    banners,
    onCreated(root) {
      setNewPromptOpen(false);
      handleSelectRoot(root);
      setView('write');
    },
  });

  const canAnnotate = boot.authoredRoots.some((root) => root.id === doc?.rootId);
  const savingAnnotations = useRef(false);
  // Remote actions must never offer to discard a person's unfinished work. Design
  // validation can await a workflow check, so consult the latest state at commit time.
  const pendingEdit = useRef(false);
  pendingEdit.current = Boolean(
    writing.restoring || panels.hasUnsavedChanges || selection.editingRoot || selection.editingSection,
  );
  function hasPendingEdit() {
    return pendingEdit.current || writer.current?.restoringAnnotation?.() || writer.current?.editingAnnotation();
  }
  function requireIdleEditor() {
    if (hasPendingEdit()) {
      throw new ControlCommandError(
        'command_failed',
        'Finish the open edit and apply the draft in Studio before retrying. No changes were made.',
      );
    }
    return true;
  }
  const creatingPrompt = useRef(false);
  function guardWorkspaceChange() {
    requireIdleEditor();
    if (
      creatingPrompt.current ||
      workspace.busy ||
      workspace.pending ||
      workspace.error ||
      savingAnnotations.current ||
      !history ||
      restoring
    )
      throw new Error('Wait for the project to finish loading and saving.');
    if (
      context ||
      startupView ||
      newPromptOpen ||
      adoption.initial !== undefined ||
      transfer.exportGate ||
      activePanel ||
      referenceEditor.file
    )
      throw new Error('Finish the open panel or dialog before changing the project.');
  }
  const suspendTab = useAppControlChannel({
    roots: allRoots,
    loadedDocument: doc,
    projects: restoring ? null : (history?.projects ?? null),
    activeProjectId: history?.activeProjectId ?? null,
    provider: history?.provider ?? null,
    activeView: view,
    workspaceCommands: workspaceCommands(
      workspace,
      guardWorkspaceChange,
      () => suspendTab(),
      async (id, title) => {
        if (allRoots.some((root) => root.id === id)) throw new Error('That prompt id already exists.');
        creatingPrompt.current = true;
        try {
          await authoring.create({ id, title, requestField: 'systemPrompt', tool: '', variable: '' });
        } finally {
          creatingPrompt.current = false;
        }
      },
    ),
    refreshProject: async (input) => {
      if (!workspace.refresh) throw new Error('Open a local project first.');
      if (input.action !== 'preview') guardWorkspaceChange();
      const result = await workspace.refresh(
        input,
        writing.dirty && doc ? { id: doc.rootId, text: writing.text } : undefined,
      );
      if (input.action !== 'preview') suspendTab();
      return result;
    },
    editorDraft: writing,
    restoringDraft: () => writing.restoring || !!writer.current?.restoringAnnotation?.(),
    saveAnnotations:
      canAnnotate && doc
        ? async (notes) => {
            requireIdleEditor();
            if (savingAnnotations.current || workspace.busy || workspace.error)
              throw new Error('Finish saving the project before changing annotations.');
            savingAnnotations.current = true;
            try {
              writing.discard();
              await editor.commitUndoableEdit(doc.text, 'edit prompt reasoning', notes);
              recordEditorEvent('document.applied');
            } finally {
              savingAnnotations.current = false;
            }
          }
        : undefined,
    editorEvents,
    selectRoot: (rootId) => {
      requireIdleEditor();
      const root = allRoots.find((candidate) => candidate.id === rootId);
      return root !== undefined && handleSelectRoot(root);
    },
    selectVariant: (rootId, variantSymbol) => {
      requireIdleEditor();
      const root = allRoots.find((candidate) => candidate.id === rootId);
      const variant = root?.variants?.find((candidate) => candidate.symbol === variantSymbol);
      return root !== undefined && variant !== undefined && handleSelectVariant(root, variant);
    },
    replaceLoadedText: (text, message) => commitAgentEdit(text, message, 'document'),
    resetLoadedToShipped: () => {
      requireIdleEditor();
      editor.resetToShipped();
      return true;
    },
    createProject: (name, baselineId) => {
      requireIdleEditor();
      if (!closePanel()) return false;
      projects.createProject(name, baselineId);
      return true;
    },
    switchProject: (projectId) => {
      requireIdleEditor();
      if (!closePanel()) return false;
      projects.switchProject(projectId);
      return true;
    },
    sections: {
      loadedDocument: doc,
      tree,
      confirmDiscard: requireIdleEditor,
      structure: {
        ...structure,
        removeSection(nodeId) {
          const saved = structure.removeSection(nodeId, commitAgentEdit);
          if (saved) selection.handleNodeRemoved(nodeId);
          return saved;
        },
      },
    },
    design: {
      loadedDocument: doc,
      tree,
      design: selectedRoot?.design,
      confirmDiscard: requireIdleEditor,
      saveDesign: authoring.saveDesign,
      showDesign: (designSection) => {
        setDesignSectionId(designSection);
        openPanel('design');
      },
    },
    verification: {
      loadedDocument: doc,
      tree,
      root: selectedRoot,
      latest: verificationWorkspace.latest,
      runChecks: () => {
        const run = hasPendingEdit() ? editor.runVerification() : verificationWorkspace.open(WHOLE_PROMPT, 'findings');
        return run && filterDeclaredKnownPlaceholderFindings(run, registry.registry);
      },
      semantic: verificationWorkspace.semantic,
      proposals: verificationWorkspace.proposals.proposals,
      addProposal: verificationWorkspace.proposals.add,
      showChecks: (scope) => {
        requireIdleEditor();
        return verificationWorkspace.open(scope, 'checks') !== null;
      },
    },
    evaluation:
      verificationWorkspace.project && doc
        ? {
            ...verificationWorkspace.project,
            rootId: doc.rootId,
            source: writing.text,
            draft: writing.dirty,
            projectPending: verificationWorkspace.pending,
          }
        : undefined,
  });

  const adoption = usePromptAdoption({
    boot,
    editor,
    workspace,
    canOpen: closePanel,
    onAdopted(root, input) {
      resetWorkingState();
      registry.rebuildForRoot(root.id, history?.activeProjectId ?? null);
      editor.openVerifiedDocument(root);
      setView('write');
      openPanel('verify');
      banners.setNoticeMessage(
        `Saved "${root.title}" with ${input.design.sectionDesigns.length} native sections. Review verification findings.`,
      );
    },
  });
  // Dialog callbacks need the loaded document and its current tree. Never pass a
  // link to an action dispatcher or invoke an export, save, model run or tool.
  const linkApplied = useRef(false);
  useLayoutEffect(() => {
    if (linkApplied.current || !entry || !history || restoring || writing.restoring) return;
    linkApplied.current = true;
    if (initial?.graphEdit || writing.dirty || (initial?.documentId && !doc)) return;
    const dialog = entry.get('dialog');
    const edit = entry.get('edit');
    const file = entry.get('file');
    const source = entry.get('sourceFile');
    if (dialog === 'startup' && project) setStartupView({});
    else if (dialog === 'context' && project) setContext({ link: entry });
    else if (dialog === 'new') setNewPromptOpen(true);
    else if (dialog === 'adopt' || (dialog === 'adapt' && doc)) adoption.open(dialog === 'adapt');
    else if (dialog === 'export' && doc && !project) transfer.openExport();
    else if (edit && doc) selection.beginEditNode(edit);
    else if (file && doc && project?.files?.includes(file)) void referenceEditor.open(file);
    else if (source && doc && project?.refresh?.startup) {
      const [path, fragment] = source.split('#');
      if (project.files?.includes(path)) void referenceEditor.open(path);
      else void referenceEditor.openSource(doc.rootId, path, undefined, fragment);
    }
    if (doc?.variantSymbol && activePanel === 'verify') editor.runVerification();
  }, [
    entry,
    history,
    restoring,
    writing.restoring,
    initial,
    writing.dirty,
    doc,
    adoption,
    project,
    transfer,
    selection,
    referenceEditor,
    activePanel,
    editor,
  ]);
  useLinkParam('configuration', project ? undefined : history?.activeProjectId);
  const source = referenceEditor.source;
  useLinkParam('sourceFile', source && source.path + (source.fragment ? '#' + source.fragment : ''));
  useLinkPending(referenceEditor.loading);
  useLinkReady((!!history || (!!project && !initial)) && !restoring);
  useLinkGuard(panels.hasUnsavedChanges || selection.saving || referenceEditor.saving || selection.editDirty);
  useEditorLink({
    documentId: doc?.rootId,
    variant: doc?.variantSymbol,
    view,
    node: selection.selectedGraphNode?.id,
    panel: activePanel,
    projectSection,
    designSection: designSectionId,
    verification: verificationWorkspace.target,
    edit: selection.editingNodeId,
    file: referenceEditor.source ? undefined : referenceEditor.file?.path,
    explorer: explorer.drawer ? (explorer.open ? 'open' : undefined) : explorer.open ? undefined : 'closed',
    dialog: startupView
      ? 'startup'
      : context
        ? 'context'
        : newPromptOpen
          ? 'new'
          : adoption.initial !== undefined
            ? adoption.initial
              ? 'adapt'
              : 'adopt'
            : transfer.exportGate
              ? 'export'
              : selection.editingNodeId
                ? 'edit'
                : undefined,
  });
  usePromptSaveShortcut(
    view === 'write' &&
      !activePanel &&
      !newPromptOpen &&
      adoption.initial === undefined &&
      !selection.editingRoot &&
      !selection.editingSection,
    writing,
  );
  function changeView(to: 'write' | 'graph') {
    if (!(to === 'write' ? panels.closePanelKeepingWriting() : closePanel())) return false;
    setView(to);
    return true;
  }
  useStudioShortcuts({
    enabled: adoption.initial === undefined && !newPromptOpen,
    addExisting: project ? () => adoption.open() : undefined,
    explorer: explorer.toggle,
    changeView,
    verify: verificationWorkspace.open,
  });

  if (restoring && !banners.errorMessage) return <p role="status">Restoring your workspace…</p>;

  const isDirty = doc !== null && doc.text !== doc.originalText;
  const explorerPanel = (
    <PromptExplorer open={explorer.open} drawer={explorer.drawer} onClose={explorer.close}>
      <Sidebar
        outline={
          tree && (
            <PromptOutline
              key={`${doc?.rootId}@${doc?.variantSymbol ?? ''}`}
              sections={tree.children}
              selectedNodeId={selection.selectedNodeId}
              onSelect={(id) => {
                selection.selectNode(id);
                if (view === 'write' && !activePanel) {
                  if (explorer.drawer) explorer.close();
                  writer.current?.revealSection(id.replace(/^section:/, ''), explorer.drawer);
                }
              }}
              onEdit={(id) => {
                if (panels.confirmDiscard()) selection.beginEditNode(id);
              }}
              onDesign={selectedRoot?.design ? handleOpenSectionDesign : undefined}
              onAddAfter={(id, name) => {
                if (panels.confirmDiscard()) structure.addSiblingSection(id, name);
              }}
              onAddChild={(id, name) => {
                if (panels.confirmDiscard()) structure.addChildSection(id, name);
              }}
              onMove={(id, direction) => {
                if (panels.confirmDiscard()) structure.moveSection(id, direction);
              }}
              onRemove={(id) => {
                if (panels.confirmDiscard()) handleRemoveSection(id);
              }}
            />
          )
        }
        startup={startup.available ? startup.plan : undefined}
        onStartup={(opener, path) => setStartupView({ opener, path })}
        onOpenContext={(opener) => setContext({ opener })}
        project={project}
        catalog={allRoots}
        selectedRootId={editor.selectedRootId}
        selectedVariantSymbol={doc?.variantSymbol}
        onSelectRoot={(root) => {
          if (handleSelectRoot(root)) recordEditorEvent('document.opened', root.id);
        }}
        onSelectVariant={handleSelectVariant}
        canCreatePrompt={history !== null}
        onCreatePrompt={handleCreatePrompt}
      />
    </PromptExplorer>
  );

  const studio = (
    <div className="flex h-dvh flex-col">
      <div
        inert={workspace.busy || panels.modal}
        className="flex min-h-0 flex-1 flex-col bg-background text-foreground"
      >
        <ProjectSaveStatus
          project={project}
          pending={workspace.pending}
          error={workspace.error}
          requiredTools={selectedRoot?.design?.tools ?? []}
          onRetry={() => {
            void workspace
              .retry({ keepEditor: true })
              .then(async () => {
                if (history) await boot.refreshAuthoredRoots(history.activeProjectId);
              })
              .catch((error) => setErrorMessage(String(error)));
          }}
          onOpenTools={() => openPanel('tools')}
        />
        <TopBar
          paths={
            view === 'graph' &&
            project &&
            doc && <DocumentPaths key={`${project.projectId}/${doc.rootId}`} project={project} id={doc.rootId} />
          }
          view={view}
          activePanel={activePanel}
          onViewChange={changeView}
          onBrowsePrompts={explorer.toggle}
          explorerOpen={explorer.open}
          selectedRoot={selectedRoot}
          isDirty={isDirty}
          persistence={project ? 'workspace' : 'browser'}
          canUndo={editor.canUndo}
          onUndo={() => {
            if (panels.confirmDiscard()) editor.undo();
          }}
          projectPicker={
            <DeveloperProjectPicker
              history={project ? null : history}
              baselines={manifest.baselines}
              actions={projects}
              canChange={closePanel}
            />
          }
          onAddExisting={project && history ? () => adoption.open() : undefined}
          onAdaptDocument={project && doc && selectedRoot?.design ? () => adoption.open(true) : undefined}
          canCreatePrompt={history !== null}
          onCreatePrompt={handleCreatePrompt}
          canOpenDesign={selectedRoot?.design !== undefined}
          onOpenDesign={() => {
            if (activePanel === 'design' && designSectionId === undefined) return;
            if (!panels.confirmDiscard()) return;
            setDesignSectionId(undefined);
            openPanel('design');
          }}
          onOpenRun={project && doc ? () => openPanel('run') : undefined}
          onOpenEvaluations={project && doc ? () => verificationWorkspace.toggleEvaluations() : undefined}
          canOpenFinalPrompt={doc !== null && selectedRoot !== undefined}
          onOpenFinalPrompt={() => openPanel('final-prompt')}
          onOpenTools={() => openPanel('tools')}
          onOpenVariables={() => openPanel('variables')}
          verifyDisabledReason={verifyDisabledReason(selectedRoot)}
          onVerify={() => verificationWorkspace.open()}
          historyDisabledReason={projects.historyDisabledReason()}
          onOpenHistory={drawer.openHistory}
          helpOpen={activePanel === 'help'}
          onOpenHelp={() => (activePanel === 'help' ? closePanel() : openPanel('help'))}
          canExport={project !== null || (doc !== null && tree !== null)}
          onExport={() => {
            if (!panels.confirmDiscard()) return;
            if (project) {
              void workspace
                .exportProject()
                .then((archive) => downloadProjectJson(archive, 'prompt-studio-project.json'))
                .catch((error) => setErrorMessage(String(error)));
            } else transfer.openExport();
          }}
          onImport={
            project
              ? () => {
                  if (openPanel('prompts')) setProjectSection('project');
                }
              : () => {
                  if (closePanel()) transfer.importClick();
                }
          }
          onOpenPrompts={() => {
            if (activePanel === 'prompts') closePanel();
            else if (openPanel('prompts')) setProjectSection('project');
          }}
          onOpenVersions={
            project
              ? () => {
                  if (openPanel('prompts')) setProjectSection('versions');
                }
              : undefined
          }
          onOpenShare={
            project
              ? () => {
                  if (openPanel('prompts')) setProjectSection('share');
                }
              : undefined
          }
        />

        <div className="relative flex min-h-0 flex-1">
          {startupView && project && (
            <StartupGraph
              project={project}
              model={startup}
              onImport={async (folder, paths) => {
                requireIdleEditor();
                await workspace.switchProject('import-startup', {
                  projectId: project.projectId,
                  revision: project.revision,
                  folder,
                  paths,
                });
              }}
              initialPath={startupView.path}
              opener={startupView.opener}
              onClose={() => setStartupView(undefined)}
              onDesign={() => {
                setContext({ opener: startupView.opener });
                setStartupView(undefined);
              }}
            />
          )}
          {context && project && (
            <ContextExplorer
              key={project.projectId}
              project={project}
              opener={context.opener}
              link={context.link}
              startupFiles={
                startup.plan && new Set([...startup.plan.startup, ...startup.plan.later].map((row) => row.path))
              }
              onStartup={
                startup.available
                  ? (path) => {
                      setStartupView({ opener: context.opener, path });
                      setContext(undefined);
                    }
                  : undefined
              }
              onClose={() => setContext(undefined)}
              onSave={(definitions) => workspace.draft({ definitions })}
              catalog={allRoots}
              selectedId={editor.selectedRootId}
              onSelect={(root) => {
                if (handleSelectRoot(root)) recordEditorEvent('document.opened', root.id);
              }}
            />
          )}
          <WorkspaceSplit name="explorer" panel={!explorer.drawer && explorer.open && explorerPanel}>
            <main className="flex h-full min-h-0 min-w-0 flex-col">
              {!doc && (
                <StudioEmptyState
                  onStartup={startup.available ? () => setStartupView({}) : undefined}
                  canCreate={history !== null}
                  onCreate={handleCreatePrompt}
                  onOpenProject={() => openPanel('prompts')}
                />
              )}
              {doc && view === 'write' && !selection.editingSection && !selection.editingRoot && (
                <PromptWriter
                  files={project && <DocumentPathList project={project} id={doc.rootId} />}
                  ref={writer}
                  key={writing.key}
                  sessionKey={documentSessionKey}
                  text={writing.text}
                  dirty={writing.dirty}
                  notesChanged={writing.notesChanged}
                  stale={writing.stale}
                  variables={registry.knownVariables}
                  tools={selectedRoot?.toolNames ?? []}
                  workflow={selectedRoot?.design?.workflow}
                  annotations={writing.notes}
                  onAnnotationsChange={canAnnotate ? writing.changeNotes : undefined}
                  onChange={(text, caretAfter) => {
                    writing.change(text, caretAfter);
                    recordEditorEvent('document.edited');
                  }}
                  onApply={writing.apply}
                  onDiscard={writing.discard}
                />
              )}
              <div className={doc && view === 'graph' ? 'min-h-0 flex-1 overflow-hidden' : 'hidden'}>
                <ProjectGraphWorkspace
                  key={view}
                  visible={view === 'graph'}
                  graphSessionKey={view === 'graph' ? documentSessionKey : undefined}
                  inspectorHidden={activePanel !== null}
                  onCloseInspector={() => selection.selectNode(undefined)}
                  selectedNode={!activePanel ? selection.selectedGraphNode : undefined}
                  selectedRoot={selectedRoot}
                  onDesignSection={selectedRoot?.design ? handleOpenSectionDesign : undefined}
                  fileEditor={referenceEditor}
                  project={project}
                  model={model}
                  selectedNodeId={selection.selectedNodeId}
                  onSelectNode={(id) => {
                    if (
                      (activePanel || referenceEditor.active) &&
                      model.nodes.some((node) => node.id === id && node.kind === 'tool')
                    )
                      return;
                    selection.selectNode(id);
                  }}
                  onInspectTool={(id) => {
                    if (referenceEditor.saving) return;
                    if ((activePanel || referenceEditor.active) && !panels.closePanelKeepingWriting()) return;
                    selection.selectNode(id);
                  }}
                  onEditNode={selection.beginEditNode}
                  notesBySection={notesBySection}
                  openCommentsBySection={commentCounts}
                  verificationByNodeId={attributedVerification?.verificationByNodeId}
                  coverageByNodeId={verificationWorkspace.coverage?.byNodeId}
                  onOpenVerification={verificationWorkspace.open}
                  onAddSiblingSection={structure.addSiblingSection}
                  onAddChildSection={structure.addChildSection}
                  onRemoveSection={handleRemoveSection}
                  onMoveSection={structure.moveSection}
                />
              </div>
            </main>
          </WorkspaceSplit>
          {explorer.drawer && explorerPanel}
        </div>

        <StatusBar
          diagnosticsCount={tree?.diagnostics.length ?? 0}
          nodeCount={model.nodes.length}
          edgeCount={model.edges.length}
          text={doc?.text ?? ''}
          verificationFindingsCount={registry.displayedVerificationResult?.findings.length ?? null}
          undeclaredCount={registry.undeclaredNames.length}
          onOpenUndeclared={() => openPanel('variables')}
          docLevelFindingsCount={attributedVerification?.documentLevelCount ?? 0}
          onOpenVerifyDrawer={() => verificationWorkspace.open()}
        />
      </div>

      <div inert={workspace.busy || panels.modal}>
        <AppBanners
          errorMessage={banners.errorMessage}
          noticeMessage={banners.noticeMessage}
          degradedReason={boot.degradedReason}
          onDismissDegraded={boot.dismissDegradation}
          onDismissNotice={() => banners.setNoticeMessage(null)}
          onDismissError={() => banners.setErrorMessage(null)}
        />
      </div>
      <StudioOverlays
        verificationWorkspace={verificationWorkspace}
        adoption={adoption}
        panels={panels}
        workspace={workspace}
        boot={boot}
        editor={editor}
        registry={registry}
        skills={skills}
        drawer={drawer}
        transfer={transfer}
        banners={banners}
        selection={selection}
        newPromptOpen={newPromptOpen}
        runSource={writing.text}
        runDraft={writing.dirty}
        designSectionId={designSectionId}
        onCreatePrompt={authoring.create}
        onCancelCreate={() => setNewPromptOpen(false)}
        onSaveDesign={authoring.saveDesign}
        onEditorEvent={recordEditorEvent}
        projectSection={projectSection}
        onProjectSectionChange={setProjectSection}
      />
    </div>
  );
  return (
    <ProjectMarkdownLinks workspace={workspace} documentId={doc?.rootId}>
      {studio}
    </ProjectMarkdownLinks>
  );
}
