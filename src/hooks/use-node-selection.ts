/**
 * Canvas node selection + the edit-dialog targeting (ADR-202 §3): which node is selected (the
 * inspector's subject), which node the edit dialog is open for (a SECTION opens the fragment
 * editor; the ROOT opens the whole-document markdown editor), and the dialog's Apply flows — a
 * section apply splices the edited body back into the document text (`spliceSectionBody`); a root
 * apply replaces the text wholesale. Both go through the editor's transactional write path.
 * Extracted verbatim from App.tsx.
 */

import { writeSession } from '@prompt-studio/prompt-graph-ui';
import type { PromptAnnotation } from '@prompt-studio/prompts';
import { useMemo, useState } from 'react';
import type { FormatRange } from '../formatting/prompt';
import { sameAnnotations } from '../design/annotations';
import { mergeSectionNotes, sectionNotes, sectionEditBody, spliceSectionBody } from './section-edit';
import { graphEditKey } from './workspace-session';
import type { Banners } from './use-banners';
import type { DocumentEditor, WorkingDocument } from './use-document-editor';

/** The baseline and private changes travel together, even if the latest parse lost the section. */
export type GraphEdit = {
  nodeId: string;
  source: Pick<WorkingDocument, 'rootId' | 'variantSymbol' | 'text'>;
  notes: readonly PromptAnnotation[];
  draftText?: string;
  draftNotes?: readonly PromptAnnotation[];
} & (
  | { kind: 'root' }
  | { kind: 'section'; section: { title: string }; body: NonNullable<ReturnType<typeof sectionEditBody>> }
);

export function useNodeSelection({
  editor,
  banners,
  sessionKey,
  initialEdit,
}: {
  editor: DocumentEditor;
  banners: Banners;
  sessionKey?: string;
  initialEdit?: GraphEdit;
}) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | undefined>(undefined);
  const [editingTarget, setEditingTarget] = useState(initialEdit);
  const [error, setError] = useState<string>();
  const [editDirty, setEditDirty] = useState(
    !!initialEdit && (initialEdit.draftText !== undefined || initialEdit.draftNotes !== undefined),
  );
  const [saving, setSaving] = useState(false);
  const key = sessionKey && editingTarget ? graphEditKey(sessionKey, editingTarget.source.rootId) : undefined;
  const stale = Boolean(
    !saving &&
    editingTarget &&
    editor.doc &&
    (editor.doc.rootId !== editingTarget.source.rootId ||
      editor.doc.variantSymbol !== editingTarget.source.variantSymbol ||
      editor.doc.text !== editingTarget.source.text ||
      !sameAnnotations(editingTarget.notes, editor.selectedRoot?.design?.annotations ?? [])),
  );
  const staleMessage =
    editingTarget?.kind === 'section'
      ? 'The prompt changed while this section was open. Copy your edits, then cancel and reopen the section.'
      : 'The prompt changed while this editor was open. Copy your edits, then cancel and reopen the prompt.';
  const editingNodeId = editingTarget?.nodeId;

  const selectedGraphNode = useMemo(
    () => editor.model.nodes.find((node) => node.id === selectedNodeId),
    [editor.model, selectedNodeId],
  );

  const editingSection = editingTarget?.kind === 'section' ? editingTarget.section : null;
  const editingSectionText = editingTarget?.kind === 'section' ? editingTarget.body.text : '';
  const editingSectionNotes = useMemo(
    () => (editingTarget?.kind === 'section' ? sectionNotes(editingTarget.notes, editingTarget.body) : []),
    [editingTarget],
  );

  /** Whether the edit dialog targets the ROOT node — i.e. the whole document (ADR-202 §3). */
  const editingRoot = editingTarget?.kind === 'root';

  function beginEditNode(nodeId: string): void {
    const node = editor.model.nodes.find((candidate) => candidate.id === nodeId);
    // Sections open the fragment editor; the ROOT opens the whole-document markdown editor
    // (ADR-202 §3: the root IS the markdown source the sections are extracted from).
    if (node?.data.kind !== 'section' && node?.data.kind !== 'root') return;
    if (!editor.doc || editingTarget) return;
    banners.setErrorMessage(null);
    setError(undefined);
    const { rootId, variantSymbol, text } = editor.doc;
    const base = {
      nodeId,
      source: { rootId, variantSymbol, text },
      notes: editor.selectedRoot?.design?.annotations ?? [],
    };
    let target: GraphEdit;
    if (node.data.kind === 'root') {
      target = { ...base, kind: 'root' };
    } else {
      const body = sectionEditBody(text, node.data.node);
      if (!body) {
        banners.setErrorMessage('Could not locate the section in the current prompt. Reopen it and try again.');
        return;
      }
      target = { ...base, kind: 'section', section: { title: node.data.node.title }, body };
    }
    setEditingTarget(target);
    if (sessionKey) void writeSession(graphEditKey(sessionKey, rootId), target);
  }

  function stageEdit(draftText: string, draftNotes?: readonly PromptAnnotation[]): void {
    setEditDirty(true);
    // The dialog owns the live values. Persist directly without rerendering the entire graph on every keystroke.
    if (key && editingTarget) void writeSession(key, { ...editingTarget, draftText, draftNotes });
  }

  function cancelEdit(): void {
    if (key) void writeSession(key, undefined);
    setEditingTarget(undefined);
    setEditDirty(false);
    setError(undefined);
  }

  function fail(message: string) {
    banners.setErrorMessage(message);
    setError(message);
  }

  async function commit(
    text: string,
    message: string,
    notes?: readonly PromptAnnotation[],
    format: FormatRange | 'document' = 'document',
  ) {
    setSaving(true);
    try {
      await editor.commitUndoableEdit(text, message, notes, format);
      cancelEdit();
    } catch {
      fail('Could not save your changes. Your draft is still here. Copy it before closing this editor.');
    } finally {
      setSaving(false);
    }
  }

  function applySectionEdit(newBody: string, localNotes?: readonly PromptAnnotation[]): void {
    if (!editor.doc || editingTarget?.kind !== 'section' || saving) return;
    if (stale) return fail(staleMessage);
    // Recompute the range from the current parse. Never splice using offsets read from storage.
    const node = editor.model.nodes.find((candidate) => candidate.id === editingTarget.nodeId);
    const section = node?.data.kind === 'section' ? node.data.node : undefined;
    const body = section && sectionEditBody(editor.doc.text, section);
    if (!section || !body || body.start !== editingTarget.body.start || body.text !== editingTarget.body.text) {
      return fail(
        `Could not locate "${editingTarget.section.title}" in the current prompt. Copy your edits, then cancel and reopen the section.`,
      );
    }
    const nextText = newBody === body.text ? editor.doc.text : spliceSectionBody(editor.doc.text, section, newBody);
    if (nextText === null) return fail(staleMessage);
    const notes = localNotes && mergeSectionNotes(editingTarget.notes, body, localNotes, editor.doc.text, nextText);
    void commit(nextText, `edit ${section.title}`, notes, {
      start: body.start,
      end: body.end + nextText.length - editor.doc.text.length,
    });
  }

  function applyRootEdit(newText: string): void {
    if (!editor.doc || !editingRoot || saving) return;
    if (stale) return fail(staleMessage);
    void commit(newText, 'edit full prompt markdown');
  }

  /** Clears selection + dialog state — the selection half of the working-state reset. */
  function resetSelection(): void {
    setSelectedNodeId(undefined);
    setEditingTarget(undefined);
    setEditDirty(false);
  }

  /** The node is gone from the next parse — drop any selection/edit state that pointed at it. */
  function handleNodeRemoved(nodeId: string): void {
    if (selectedNodeId === nodeId) setSelectedNodeId(undefined);
    if (editingNodeId === nodeId) setEditingTarget(undefined);
  }

  return {
    selectedNodeId,
    selectNode: setSelectedNodeId,
    editingNodeId,
    editDirty: !!editingTarget && editDirty,
    editingSection,
    editingSectionText,
    editingSectionNotes,
    editingError: error ?? (stale ? staleMessage : undefined),
    restoredText: editingTarget?.draftText,
    restoredNotes: editingTarget?.draftNotes,
    editingRootText: editingTarget?.source.text ?? '',
    annotationSessionKey:
      key && editingTarget ? JSON.stringify([key, editingTarget.source.variantSymbol, editingNodeId]) : undefined,
    stageEdit,
    saving,
    stale,
    editingRoot,
    selectedGraphNode,
    beginEditNode,
    cancelEdit,
    applySectionEdit,
    applyRootEdit,
    resetSelection,
    handleNodeRemoved,
  };
}

export type NodeSelection = ReturnType<typeof useNodeSelection>;
