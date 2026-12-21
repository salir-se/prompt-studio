import { posix } from 'node:path';
import { createBlankPromptDesign } from '@prompt-studio/prompts';
import { importDependencies } from './import-dependencies';
import { claudeStartup } from './claude-startup';
import { startupImportFiles } from '../src/prompt-repo/claude-startup';
import { replaceSequence } from '../src/prompt-repo/context-graph';
import { MemoryRepository } from '../src/prompt-repo/memory-repository';
import { emptyProjectDefinitions, type DocumentGroup } from '../src/prompt-repo/project-definitions';
import { readProjectFile } from '../src/prompt-repo/project-files';
import { MAX_BYTES, MAX_FILES } from '../src/prompt-repo/repository-policy';
import { workspaceFileForDesign, type WorkspaceFile } from '../src/prompt-repo/workspace-document';

function uniqueId(name: string, used: Set<string>) {
  const stem =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 70)
      .replace(/^-|-$/g, '') || 'instruction';
  let id = stem;
  for (let i = 2; used.has(id) || Object.hasOwn(Object.prototype, id); i++) id = stem + '-' + i;
  used.add(id);
  return id;
}

export function startupTarget(path: string, used: Set<string>) {
  const skill = /(?:^|\/)\.claude\/skills\/([^/]+)\/SKILL\.md$/.exec(path);
  const id = uniqueId(skill?.[1] ?? posix.parse(path).name, used);
  return { id, path: skill ? 'skills/' + id + '/SKILL.md' : 'prompts/' + id + '.md' };
}

export function startupDocument(source: string, target: string, text: string) {
  const title = target.startsWith('skills/') ? posix.basename(posix.dirname(source)) : posix.basename(source);
  const id = target.split('/')[1].replace(/\.md$/, '');
  const { design } = createBlankPromptDesign({ id, title });
  return { ...workspaceFileForDesign(design, text, 'Default'), path: target };
}

// Build a separate project. Only a complete, validated import can become the active workspace.
export async function importStartup(
  source: MemoryRepository,
  localAccess: boolean,
  folder: string,
  expected: string[],
) {
  const plan = await claudeStartup(source, localAccess, folder, null);
  const { startup, later } = startupImportFiles(plan);
  const files = [...startup, ...later];
  if (folder !== plan.folder || files.length !== expected.length || files.some((file, i) => file.path !== expected[i]))
    throw new Error('The startup sequence changed. Reopen the preview and try again.');
  if (!files.length) throw new Error('No project instructions are available to import.');
  if (2 * files.length + 1 > MAX_FILES) throw new Error('Too many files to import. Choose a narrower launch folder.');

  const name = source.name + ' · Claude Code' + (folder ? ' · ' + folder.slice(0, -1) : '');
  const project = new MemoryRepository(name);
  const documents: WorkspaceFile[] = [];
  const sources: Record<string, string[]> = {};
  const used = new Set<string>();
  const ids = new Map<string, string>();
  let bytes = 0;
  for (const { path } of files) {
    const { id, path: target } = startupTarget(path, used);
    const { text } = await readProjectFile(source, path);
    bytes += Buffer.byteLength(text);
    if (bytes > MAX_BYTES) throw new Error('Startup files exceed 32 MiB. Choose a narrower launch folder.');
    ids.set(path, id);
    sources[id] = [path];
    documents.push(startupDocument(path, target, text));
  }
  const groups: DocumentGroup[] = [];
  function group(label: string, rows: typeof files) {
    const documentIds = rows.map((row) => ids.get(row.path)!);
    if (documentIds.length) groups.push({ label, documentIds });
    return documentIds;
  }
  const steps = group('At session start', startup);
  group(
    'Discovered at startup',
    later.filter((row) => row.metadata),
  );
  group(
    'On demand',
    later.filter((row) => !row.metadata),
  );
  // A skills-only project has no automatic first step. Never promote a skill body to startup.
  const from = steps.at(-1);
  const graph = from ? replaceSequence({ entryPoints: [], edges: [] }, [], steps) : undefined;
  if (graph && from) {
    for (const row of later) {
      graph.edges.push({
        from,
        to: ids.get(row.path)!,
        kind: row.delegated ? 'delegated' : 'conditional',
        trigger: row.reason,
        source: 'Claude Code startup',
        ...(row.fork && { session: 'fresh' as const }),
      });
    }
  }
  const mapping = documents.map(({ path, text }, i) => ({
    source: files[i].path,
    path,
    text,
    importDepth: files[i].importDepth,
  }));
  if (localAccess && source.openedWorktree && source.sourcePath && source.baseCommit) {
    project.sourcePath = source.sourcePath;
    project.startupSource = {
      folder,
      commit: source.baseCommit,
      files: mapping,
    };
  }
  await project.initialize();
  await project.patch(documents, {
    ...emptyProjectDefinitions(name),
    documentGroups: groups,
    documentSources: sources,
    ...(graph && { contextGraph: graph }),
  });
  await importDependencies(project, { initial: { source, mapping } });
  await project.commit('Import Claude Code startup');
  return project;
}
