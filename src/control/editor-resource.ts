import { ControlCommandError, EDITOR_RESOURCES, type EditorResource } from '@prompt-studio/control-protocol';
import { parsePromptTree, projectCanonicalPromptTree, type PromptTree } from '@prompt-studio/prompts';
import { ensureSectionedTree } from '../catalog/prose-tree';
import { describeAnnotation } from '../design/annotations';
import type { AppCommandSurface } from './app-commands';
import { describeSections } from './section-commands';

export interface EditorEvent {
  readonly action: 'document.opened' | 'document.edited' | 'document.applied' | 'check.saved' | 'version.saved';
  readonly rootId: string | null;
  readonly at: string;
}

/** Only applied comments are shared. Detached comments remain actionable until resolved. */
export function projectReviews(
  roots: AppCommandSurface['roots'],
  loadedDocument: AppCommandSurface['loadedDocument'],
  activeTree?: PromptTree | null,
) {
  const comments = roots.flatMap((root) => {
    const open = root.design?.annotations?.filter((note) => note.review === 'open');
    if (!open?.length) return [];
    const current = loadedDocument?.rootId === root.id;
    const text = current ? loadedDocument.text : (root.text ?? '');
    let tree = current ? activeTree : undefined;
    if (!tree || tree.text !== text) {
      const parsed = parsePromptTree({ key: root.id, text, toolNames: root.toolNames });
      const canonical = root.verification && projectCanonicalPromptTree(parsed, root.verification.sections);
      tree = canonical?.children.length ? canonical : ensureSectionedTree(parsed);
    }
    return open.map((note) => ({ rootId: root.id, ...describeAnnotation(note, text, tree) }));
  });
  return { comments };
}

export function readEditorResource(
  surface: AppCommandSurface,
  raw: unknown,
  getFindings?: (params: unknown) => unknown,
) {
  const resource = (raw as { resource?: EditorResource } | null)?.resource;
  if (resource === undefined || !EDITOR_RESOURCES.includes(resource)) {
    throw new ControlCommandError(
      'invalid_input',
      'Choose a document, sections, findings, reviews or events resource.',
    );
  }
  if (resource === 'reviews') return projectReviews(surface.roots, surface.loadedDocument, surface.sections?.tree);
  if (resource === 'events') return surface.editorEvents ?? [];
  const document = surface.loadedDocument;
  if (!document) return resource === 'sections' ? [] : null;
  if (resource === 'findings') {
    return surface.verification?.root?.verification && getFindings
      ? getFindings({ rootId: document.rootId, variantSymbol: document.variantSymbol })
      : null;
  }
  const text = surface.editorDraft?.text ?? document.text;
  const draft = surface.editorDraft?.dirty ?? false;
  if (resource === 'document') return { ...document, text, draft };
  const tree = draft
    ? ensureSectionedTree(
        parsePromptTree({
          key: document.rootId,
          text,
          toolNames: surface.roots.find((root) => root.id === document.rootId)?.toolNames,
        }),
      )
    : surface.sections?.tree;
  return tree ? describeSections(tree) : [];
}
