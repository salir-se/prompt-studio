import { useInitialLink, useLinkParam } from '../hooks/studio-links';
import { useState } from 'react';
import { schemaProblem } from '../schema-editor/schema-problem';
import {
  type DefinitionImport,
  type DefinitionKind,
  exportDefinitions,
  mergeDefinitionImport,
  readDefinitionImport,
} from './definition-transfer';
import {
  type ProjectDefinitions,
  type LocalProjectTool,
  type LinkedProjectTool,
  type ProjectVariable,
  validateProjectDefinitions,
} from './project-definitions';

export type DefinitionEditor = {
  originalName?: string;
  name: string;
  description: string;
  sample: string;
  required: boolean;
  lifecycle: ProjectVariable['lifecycle'];
  encoding: ProjectVariable['encoding'];
  presentation: ProjectVariable['presentation'];
  schema: LocalProjectTool['inputSchema'];
  schemaError: string | null;
  schemaPending: boolean;
};
const blank: DefinitionEditor = {
  name: '',
  description: '',
  sample: '',
  required: true,
  lifecycle: 'runtime',
  encoding: 'xml-text',
  presentation: 'placeholder',
  schema: { type: 'object', properties: {}, additionalProperties: false },
  schemaError: null,
  schemaPending: false,
};

function editorFor(entry: ProjectVariable | LocalProjectTool): DefinitionEditor {
  return 'purpose' in entry
    ? { ...blank, ...entry, description: entry.purpose, originalName: entry.name }
    : {
        ...blank,
        name: entry.name,
        description: entry.description,
        schema: entry.inputSchema,
        originalName: entry.name,
      };
}

export function useDefinitionsEditor({
  definitions,
  onSave,
  kind,
}: {
  definitions: ProjectDefinitions;
  onSave: (next: ProjectDefinitions) => Promise<void>;
  kind: DefinitionKind;
}) {
  const definition = useInitialLink('definition');
  const [editor, setEditor] = useState<DefinitionEditor | null>(() => {
    if (definition === 'new') return { ...blank };
    const entry = definitions[kind].find((item) => definition === `edit.${item.name}`);
    return entry && !('mcp' in entry) ? editorFor(entry) : null;
  });
  const [initialEditor, setInitialEditor] = useState<DefinitionEditor | null>(editor);
  // A confirmed replacement may reopen the same tool. Reset the schema editor's local text and selection too.
  const [editorSession, setEditorSession] = useState(0);
  useLinkParam('definition', editor ? (editor.originalName ? `edit.${editor.originalName}` : 'new') : undefined);
  const [imported, setImported] = useState<DefinitionImport | null>(null);
  const [conflictChoice, setConflictChoice] = useState<'keep' | 'replace' | ''>('');
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const conflicts =
    imported?.[kind]
      .filter((entry) => definitions[kind].some((current) => current.name === entry.name))
      .map((entry) => entry.name) ?? [];

  const dirty = editor !== null && JSON.stringify(editor) !== JSON.stringify(initialEditor);
  const problem = kind === 'tools' && editor ? schemaProblem(editor.schema) : null;
  const schemaBlocked = !!(editor?.schemaError || editor?.schemaPending || problem);
  function confirmReplaceEditor(): boolean {
    return !dirty || window.confirm('Discard unsaved changes in this panel? Choose Cancel to keep editing.');
  }

  async function save(next: () => ProjectDefinitions, done: () => void) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await onSave(validateProjectDefinitions(next()));
      done();
      setNotice('Saved to this project.');
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save. Your changes are still here; try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }
  function openEditor(next: DefinitionEditor, initial = next) {
    if (!confirmReplaceEditor()) return false;
    setError(null);
    setNotice(null);
    setImported(null);
    setPendingDelete(null);
    setEditor(next);
    setInitialEditor(initial);
    setEditorSession((session) => session + 1);
    return true;
  }
  function saveEditor() {
    if (!editor || busy || schemaBlocked) return;
    return save(
      () => {
        const entry: ProjectVariable | LocalProjectTool =
          kind === 'variables'
            ? {
                name: editor.name.trim(),
                purpose: editor.description.trim(),
                sample: editor.sample,
                required: editor.required,
                lifecycle: editor.lifecycle,
                encoding: editor.encoding,
                presentation: editor.presentation,
              }
            : {
                name: editor.name.trim(),
                description: editor.description.trim(),
                inputSchema: editor.schema,
              };
        const remaining = definitions[kind].filter((item) => item.name !== editor.originalName);
        return { ...definitions, [kind]: [...remaining, entry] };
      },
      () => setEditor(null),
    );
  }
  async function upload(file: File) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (file.size > 2_000_000) throw new Error('Choose a JSON file smaller than 2 MB.');
      const parsed = readDefinitionImport(await file.text(), kind, definitions);
      if (!confirmReplaceEditor()) return;
      setImported(parsed);
      setConflictChoice('');
      setEditor(null);
      setPendingDelete(null);
    } catch (failure) {
      setImported(null);
      setError(
        failure instanceof SyntaxError
          ? `This file is not valid JSON. Choose a ${kind} JSON export and try again.`
          : failure instanceof Error
            ? failure.message
            : 'Could not read that JSON file.',
      );
    } finally {
      setBusy(false);
    }
  }
  function download() {
    setError(null);
    try {
      const url = URL.createObjectURL(new Blob([exportDefinitions(definitions, kind)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${kind}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not export these definitions.');
    }
  }
  return {
    editor,
    editorSession,
    schemaProblem: problem,
    schemaBlocked,
    dirty,
    setEditor,
    imported,
    setImported,
    conflictChoice,
    setConflictChoice,
    pendingDelete,
    setPendingDelete,
    busy,
    error,
    notice,
    conflicts,
    edit: (entry: ProjectVariable | LocalProjectTool) => openEditor(editorFor(entry)),
    saveEditor,
    upload,
    download,
    create: () => openEditor(blank),
    createFromTool: (tool: LocalProjectTool) =>
      openEditor({ ...blank, name: tool.name, description: tool.description, schema: tool.inputSchema }, blank),
    applyImport: () =>
      imported &&
      save(
        () => mergeDefinitionImport(definitions, imported, kind, conflictChoice === 'replace'),
        () => setImported(null),
      ),
    linkTools: (links: readonly LinkedProjectTool[]) => {
      const byName = new Map(links.map((link) => [link.name, link]));
      return save(
        () => ({ ...definitions, tools: definitions.tools.map((tool) => byName.get(tool.name) ?? tool) }),
        () => setPendingDelete(null),
      );
    },
    remove: (name: string) =>
      save(
        () => ({ ...definitions, [kind]: definitions[kind].filter((entry) => entry.name !== name) }),
        () => setPendingDelete(null),
      ),
  };
}
