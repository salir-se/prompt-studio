import type { WorkspaceProjectController } from '../hooks/use-workspace-project';
import { startupImportFiles } from '../prompt-repo/claude-startup';
import {
  canEditSequence,
  contextFiles,
  contextMap,
  loadingSequences,
  replaceSequence,
} from '../prompt-repo/context-graph';
import { loadStartup, studioJson, type WorkspaceProject } from '../prompt-repo/prompt-repo-client';
import type { ControlHandler } from './control-channel';

type Snapshot = Pick<WorkspaceProject, 'projectId' | 'revision'>;
type ProjectInfo = Snapshot & Pick<WorkspaceProject, 'name' | 'branch'>;

function snapshot({ projectId, revision }: WorkspaceProject) {
  return { projectId, revision };
}

function savedGraph(project: WorkspaceProject) {
  const graph = project.definitions.contextGraph ?? { entryPoints: [], edges: [] };
  const sequences = loadingSequences(graph).map((steps) => ({
    entryPoint: steps[0],
    steps,
    editable: canEditSequence(graph, steps),
  }));
  return { ...snapshot(project), graph, sequences };
}

export function workspaceCommands(
  workspace: WorkspaceProjectController,
  guard: () => void,
  suspendTab: () => void,
  create?: (rootId: string, title: string) => Promise<void>,
): Record<string, ControlHandler> {
  if (!workspace.enabled) return {};
  const { project } = workspace;
  function active(expected?: Snapshot) {
    if (!project) throw new Error('Open a local checkout or resume a saved project first.');
    if (expected && (project.projectId !== expected.projectId || project.revision !== expected.revision))
      throw new Error('The saved project changed. Read the current project and revision again.');
    return project;
  }

  async function activate(command: 'open-local' | 'resume' | 'import-startup', input: unknown) {
    guard();
    let result: ProjectInfo | undefined;
    await workspace.switchProject(command, input, (next) => {
      suspendTab();
      result = { ...snapshot(next), name: next.name, branch: next.branch };
    });
    return result;
  }

  return {
    listProjects: async () => {
      const { projects } = await studioJson<{ projects: Omit<ProjectInfo, 'revision'>[] }>(
        '/__studio/prompt-repo/recent',
      );
      return projects.map(({ projectId, name, branch }) => ({
        projectId,
        name,
        branch,
        active: projectId === project?.projectId,
      }));
    },
    openLocalProject: (raw) => activate('open-local', raw),
    resumeProject: (raw) => activate('resume', raw),
    previewClaudeStartup: async (raw) => {
      const current = active();
      const folder = (raw as { folder?: string })?.folder ?? '';
      const plan = await loadStartup(current.projectId, current.revision, folder);
      if (folder !== plan.folder) throw new Error('Choose a launch folder from the default preview.');
      const files = startupImportFiles(plan);
      const paths = [...files.startup, ...files.later].map((file) => file.path);
      return { ...files, folders: plan.folders, importParams: { ...snapshot(current), folder: plan.folder, paths } };
    },
    importClaudeStartup: (raw) => {
      active(raw as Snapshot);
      return activate('import-startup', raw);
    },
    createPrompt: async (raw) => {
      guard();
      const current = active();
      const { rootId, title } = raw as { rootId: string; title: string };
      if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,80}$/.test(rootId) || Object.hasOwn(Object.prototype, rootId) || !title.trim())
        throw new Error('Supply a title and an alphanumeric prompt id with optional hyphens or underscores.');
      if (current.documents.some((doc) => doc.id === rootId)) throw new Error('That prompt id already exists.');
      if (!create) throw new Error('Wait for the project to open.');
      await create(rootId, title.trim());
      return { rootId };
    },
    getContextGraph: () => savedGraph(active()),
    addContextStep: async (raw) => {
      guard();
      const { rootId, entryPoint, ...expected } = raw as Snapshot & { rootId: string; entryPoint?: string };
      const current = active(expected);
      // A second command can arrive before React renders the first queued write.
      const recovery = workspace.exportRecovery();
      if (recovery.patches.length || recovery.revision !== current.revision)
        throw new Error('Wait for pending writes and read the saved graph again.');
      const { graph, sequences } = savedGraph(current);
      if (!current.documents.some((doc) => doc.id === rootId))
        throw new Error('Choose a project document from listDocuments.');
      if (graph.entryPoints.includes(rootId) || graph.edges.some((edge) => edge.from === rootId || edge.to === rootId))
        throw new Error('This document already belongs to the graph.');
      const previous = sequences.find((seq) => seq.entryPoint === entryPoint);
      if (entryPoint !== undefined && !previous?.editable)
        throw new Error('Choose an editable entry point from the saved graph.');
      const steps = previous?.steps ?? [];
      const next = replaceSequence(graph, steps, [...steps, rootId]);
      const { issues } = contextMap(next, contextFiles(current.documents, current.files));
      if (issues.length) throw new Error(issues.join(' '));
      await workspace.draft({ definitions: { ...current.definitions, contextGraph: next } });
      return { entryPoint: entryPoint ?? rootId, steps: [...steps, rootId] };
    },
  };
}
