import type { ComponentProps } from 'react';
import { useMemo } from 'react';
import { GraphWorkspace } from '../components/GraphWorkspace';
import type { WorkspaceProject } from '../prompt-repo/prompt-repo-client';
import type { ReferenceResolution } from '../references-resolver';
import { documentResolver } from './document-resolver';
import { useSourceReferences } from './use-source-references';
import { FileReferenceDetails } from './FileReferenceDetails';
import { ReferencedFileEditor } from './ReferencedFileEditor';
import { referencingSections } from './referencing-sections';
import type { ProjectFileEditor } from './use-project-file-editor';

export function ProjectGraphWorkspace({
  project,
  visible,
  fileEditor,
  ...props
}: Omit<ComponentProps<typeof GraphWorkspace>, 'fileEditor' | 'fileDetails'> & {
  project: WorkspaceProject | null;
  visible: boolean;
  fileEditor: ProjectFileEditor;
}) {
  const doc = project?.documents.find((file) => file.id === props.selectedRoot?.id);
  const lookup = visible && props.model.nodes.some((node) => node.kind === 'file');
  const { index, status, retry } = useSourceReferences(project, lookup ? doc?.id : undefined);
  const resolutions = useMemo(() => {
    const result = new Map<string, ReferenceResolution>();
    const resolve = documentResolver(project, doc?.path ?? '', index, status);
    for (const node of props.model.nodes) {
      if (node.data.kind !== 'file') continue;
      result.set(node.id, resolve(node.data.path, node.data.loadBeforeBody));
    }
    return result;
  }, [props.model, project, doc, index, status]);
  const model = useMemo(
    () => ({
      ...props.model,
      nodes: props.model.nodes.map((node) =>
        resolutions.has(node.id) ? { ...node, label: `${resolutions.get(node.id)?.state}: ${node.label}` } : node,
      ),
    }),
    [props.model, resolutions],
  );
  const selected = resolutions.get(props.selectedNode?.id ?? '');
  const sections =
    fileEditor.source?.fragment && props.selectedNode?.data.kind === 'file'
      ? referencingSections(props.model, props.selectedNode.id).map((section) => section.label)
      : [];
  function openFile(path: string, nodeId = props.selectedNode?.id ?? '') {
    const opener = document.querySelector<HTMLElement>(`[data-id="${CSS.escape(nodeId)}"]`);
    const match = resolutions.get(nodeId);
    if (doc && (match?.state === 'Source' || (match?.state === 'Ambiguous' && match.source))) {
      const node = props.model.nodes.find((candidate) => candidate.id === nodeId);
      const fragment = node?.data.kind === 'file' ? node.data.path.split('#')[1] : undefined;
      return fileEditor.openSource(doc.id, path, opener, fragment);
    }
    return fileEditor.open(path, opener);
  }
  return (
    <GraphWorkspace
      {...props}
      model={model}
      fileResolutions={resolutions}
      projectTools={project?.definitions.tools}
      fileEditor={
        fileEditor.active ? (
          <ReferencedFileEditor
            editor={fileEditor}
            referencedBy={[index?.source ?? doc?.path, sections.join(', ')].filter(Boolean).join(' → ')}
          />
        ) : undefined
      }
      fileDetails={
        selected ? (
          <FileReferenceDetails resolution={selected} onOpen={openFile} onRetry={retry} checkedSource={!!index} />
        ) : undefined
      }
      onEditNode={(id) => {
        const file = resolutions.get(id);
        if (file?.state === 'Found' || file?.state === 'Source') void openFile(file.path, id);
        else props.onEditNode?.(id);
      }}
    />
  );
}
