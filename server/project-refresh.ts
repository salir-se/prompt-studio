import path from 'node:path';
import { type } from 'arktype';
import { manifestFromPromptRepoFiles } from '../src/prompt-repo/layout';
import type { MemoryRepository } from '../src/prompt-repo/memory-project';
import { isContextMarkdown } from '../src/prompt-repo/project-definitions';
import { ProjectFileConflict } from '../src/prompt-repo/project-files';
import { compareBlocks, reconcileNotes } from '../src/prompt-repo/refresh-blocks';
import type { RefreshDocument, RefreshEntry, RefreshReport } from '../src/prompt-repo/refresh-types';
import { DIR, METADATA_PATH } from '../src/prompt-repo/repository-policy';
import {
  promptDesignPath,
  readWorkspacePrompt,
  workspaceFileForDesign,
  type WorkspaceFile,
} from '../src/prompt-repo/workspace-document';
import { startupChanges } from './startup-refresh';
import { startupDocument } from './import-startup';
import { contentHash, refreshSource } from './refresh-source';
import { createEvalStore, digest, type StoredEvaluation, type StoredSuite } from './run/eval-store';

export const refreshBody = type({
  '+': 'reject',
  projectId: 'string > 0',
  revision: 'number.integer >= 0',
  action: "'preview' | 'apply' | 'rollback'",
  'prefix?': 'string > 0',
  'previous?': /^[a-f0-9]{40}$/,
  'token?': /^[a-f0-9]{64}$/,
  'draft?': { '+': 'reject', id: 'string', text: 'string' },
  'decisions?': type({
    '+': 'reject',
    source: 'string > 0',
    choice: "'source' | 'git' | 'keep' | 'manual' | 'remove'",
    'text?': 'string',
  }).array(),
});
type Request = typeof refreshBody.infer;

async function preview(repo: MemoryRepository, body: Request, directory: string): Promise<RefreshReport> {
  const prefix = body.prefix ?? '';
  if (repo.startupSource && (prefix || body.previous))
    throw new Error('Use the saved import baseline for this project.');
  const git = await refreshSource(repo, prefix, repo.startupSource?.commit ?? body.previous);
  const { previous, incoming, base, head } = git;
  const { documents: local, definitions } = await repo.describe();
  const current = new Map(local.map((doc) => [doc.path, doc]));
  const paths = new Map<string, string>();
  const all = new Set([...base.files.keys(), ...head.files.keys()]);
  // Join on full paths only. A matching filename in another folder is never an identity.
  const startup = repo.startupSource && (await startupChanges(repo, git, new Set(local.map((doc) => doc.id))));
  if (startup) {
    for (const [source, item] of startup) paths.set(source, item.path);
  } else if (prefix) {
    for (const doc of local) {
      const pathsForDocument = definitions.documentSources?.[doc.id];
      if (!Array.isArray(pathsForDocument)) continue;
      const sources = pathsForDocument.filter((file) => file.startsWith(prefix + '/') && isContextMarkdown(file));
      if (sources.length > 1) throw new Error('Choose a single Markdown source per document in this mapped folder.');
      if (sources.length) {
        const key = sources[0].slice(prefix.length + 1);
        if (paths.has(key)) throw new Error('A source must map to only one document.');
        paths.set(key, doc.path);
      }
    }
    if (!paths.size) throw new Error('No mapped Markdown documents in that folder.');
  } else {
    const layout = manifestFromPromptRepoFiles(repo.name, [...all]);
    if (!layout.ok) throw new Error('Source document IDs conflict. Review the paths before refreshing.');
    for (const doc of layout.documents) paths.set(doc.path, doc.path);
  }
  const names = new Set([...paths.keys()].map((file) => path.posix.basename(file)));
  const unmatched = startup
    ? []
    : [...all]
        .filter(
          (file) =>
            !paths.has(file) &&
            isContextMarkdown(file) &&
            (names.has(path.posix.basename(file)) || file.startsWith('prompts/')) &&
            head.files.get(file) !== base.files.get(file),
        )
        .sort()
        .map((file) => ({
          path: file,
          previous: base.files.get(file) ?? null,
          incoming: head.files.get(file) ?? null,
        }));
  const evalStore = createEvalStore(path.join(directory, 'run-data'));
  const suites = await evalStore.list<StoredSuite>(repo.projectId, 'suites');
  const results = await evalStore.list<StoredEvaluation>(repo.projectId, 'evaluations');
  const files = new Set(await repo.allFiles());
  const dependencies: RefreshReport['dependencies'] = [];
  const metadata = (file: string) =>
    file === METADATA_PATH || file.startsWith('.prompt-studio/suites/') || file.endsWith('.design.json');
  if (!prefix && !startup)
    for (const file of [...new Set([...all, ...files])].filter(metadata).sort()) {
      const old = contentHash(await base.read(file));
      const next = contentHash(await head.read(file));
      const draft = files.has(file) ? contentHash(await repo.read(file)) : null;
      if (old !== next || old !== draft) dependencies.push({ path: file, previous: old, incoming: next, draft });
    }
  const suiteFiles = [...new Set([...files, ...all])].filter((file) => file.startsWith('.prompt-studio/suites/'));
  const documents: RefreshDocument[] = [];
  for (const [source, target] of [...paths].sort(([a], [b]) => a.localeCompare(b))) {
    const doc = current.get(target);
    const change = startup?.get(source);
    const before = change ? change.previous : await base.read(source);
    const after = change ? change.incoming : await head.read(source);
    const draft = body.draft && doc?.id === body.draft.id ? body.draft.text : (doc?.text ?? null);
    if (
      !change &&
      before === after &&
      draft === before &&
      !dependencies.some(
        (item) =>
          item.path === promptDesignPath(target) ||
          item.path === METADATA_PATH ||
          item.path.startsWith('.prompt-studio/suites/' + target.slice(0, -3) + '/'),
      )
    )
      continue;
    const design = doc && readWorkspacePrompt(doc.text, doc.designText)?.design;
    const id = doc?.id ?? target.split('/')[1].replace(/\.md$/, '');
    const parser = design ?? { id, tools: [] };
    const graph = definitions.contextGraph;
    const ids = new Set([id, 'file:' + target, 'file:' + source]);
    for (const [key, effect] of Object.entries(graph?.effects ?? {}))
      if (effect.path === target || effect.path === source) ids.add(key);
    const folder = '.prompt-studio/suites/' + target.slice(0, -3) + '/';
    const notes = design && doc ? reconcileNotes(design, before ?? '', doc.text, after ?? '') : [];
    documents.push({
      ...(change && { committed: change.committed, gitChanged: change.gitChanged, addition: change.addition }),
      source,
      path: target,
      previous: before,
      incoming: after,
      draft,
      hashes: {
        previous: contentHash(before),
        incoming: contentHash(after),
        draft: contentHash(draft),
        metadata: contentHash(doc?.designText ?? null),
      },
      conflict:
        draft !== before &&
        ((draft !== after && before !== after) ||
          !!(change?.gitChanged && draft !== change.committed && before !== change.committed)),
      blocks: compareBlocks(parser, before ?? '', after ?? ''),
      localChanges: compareBlocks(parser, before ?? '', draft ?? ''),
      review: {
        detached: notes?.filter((note) => note.start === null).map((note) => note.id) ?? [],
        checks:
          design?.verificationProfiles.flatMap((profile) =>
            [...profile.principles, ...profile.deterministicRules].map((rule) => profile.id + '/' + rule.id),
          ) ?? [],
        tools: [
          ...new Set([
            ...(design?.tools ?? []),
            ...definitions.tools
              .filter((tool) => [before, after, draft].some((t) => t?.includes(tool.name)))
              .map((tool) => tool.name),
          ]),
        ],
        graph: [
          ...(graph?.entryPoints.filter((key) => ids.has(key)) ?? []),
          ...(graph?.edges
            .filter((edge) => ids.has(edge.from) || ids.has(edge.to) || edge.path === source)
            .map((edge) => edge.from + ' → ' + edge.to) ?? []),
        ],
        suites: [
          ...suites.filter((item) => item.suite.promptPath === target).map((item) => item.suite.id),
          ...suiteFiles.filter((file) => file.startsWith(folder)),
        ].sort(),
        evaluations: results
          .filter((item) => item.evaluation.suite.promptPath === target)
          .map((item) => item.evaluation.id)
          .sort(),
      },
    });
  }
  const report = {
    previous,
    incoming,
    prefix,
    revision: repo.revision,
    documents,
    dependencies,
    unmatched,
    unsaved: !!body.draft,
  };
  const token = digest([
    repo.projectId,
    repo.localSourceRoots,
    report,
    digest(definitions),
    suites.map((item) => digest(item)).sort(),
    results.map((item) => digest(item)).sort(),
  ]);
  return { ...report, token };
}

export async function refreshProject(repo: MemoryRepository, body: Request, directory: string) {
  if (body.action !== 'preview' && body.draft)
    throw new ProjectFileConflict('Apply or discard the editor draft, then preview again.');
  if (body.action === 'rollback') {
    await repo.rollbackRefresh(body.token ?? '');
    return;
  }
  const report = await preview(repo, body, directory);
  if (body.action === 'preview') return report;
  if (body.token !== report.token)
    throw new ProjectFileConflict('The source, draft or dependencies changed. Preview again.');
  const choices = new Map(body.decisions?.map((item) => [item.source, item]));
  if (!choices.size || choices.size !== body.decisions?.length || choices.size !== report.documents.length)
    throw new Error('Resolve every document exactly once.');
  const changes: WorkspaceFile[] = [];
  const decisions: RefreshEntry['decisions'] = [];
  const checkpoint = await repo.checkpoint();
  const { documents, definitions } = await repo.describe();
  const sources = { ...definitions.documentSources };
  const removed = new Set<string>();
  const baseline = repo.startupSource && structuredClone(repo.startupSource);
  const files = new Set(await repo.allFiles());
  for (const item of report.documents) {
    const decision = choices.get(item.source);
    if (!decision) throw new Error('Choose a resolution for each document.');
    const { choice } = decision;
    const file = item.path;
    const doc = documents.find((d) => d.path === file);
    const text =
      choice === 'keep'
        ? item.draft
        : choice === 'manual'
          ? decision.text
          : choice === 'git'
            ? item.committed
            : item.incoming;
    if (baseline) {
      const current = baseline.files.find((entry) => entry.source === item.source);
      if (current) current.text = item.incoming;
      else if (choice !== 'keep') baseline.files.push({ source: item.source, path: file, text: item.incoming });
      if (choice === 'remove' && item.review.graph.length)
        throw new Error('Remove the graph links before deleting ' + file + ' or keep the Studio copy.');
    }
    if (
      text === undefined ||
      (choice === 'remove' && (item.incoming !== null || !doc)) ||
      (choice !== 'remove' && choice !== 'keep' && text === null)
    )
      throw new Error('Invalid resolution for ' + file);
    decisions.push({ source: item.source, path: file, choice, digest: contentHash(text) });
    if (choice === 'keep' || (doc && doc.text === text && item.previous === text)) continue;
    if (choice === 'remove') {
      if (baseline && doc) {
        baseline.files = baseline.files.filter((entry) => entry.source !== item.source);
        delete sources[doc.id];
        removed.add(doc.id);
      }
      await repo.fs.promises.unlink(DIR + '/' + file);
      if (doc?.designText !== undefined) await repo.fs.promises.unlink(DIR + '/' + promptDesignPath(file));
      continue;
    }
    if (text === null || text.includes('\0') || text.includes('<!-- prompt-studio-design:'))
      throw new Error('Choose clean Markdown without embedded metadata.');
    if (!doc && files.has(promptDesignPath(file)))
      throw new Error('Review the existing design before importing ' + file);
    const saved = doc && readWorkspacePrompt(doc.text, doc.designText);
    if (baseline && !doc) {
      const id = file.split('/')[1].replace(/\.md$/, '');
      if (documents.some((existing) => existing.id === id))
        throw new Error('Document ID already in use. Review ' + file + '.');
      sources[id] = [item.source];
      changes.push(startupDocument(item.source, file, text));
    } else if (!saved) changes.push({ path: file, text });
    else {
      const annotations = reconcileNotes(saved.design, item.previous ?? '', saved.text, text);
      changes.push({
        ...workspaceFileForDesign({ ...saved.design, annotations }, text, saved.configuration),
        path: file,
      });
    }
  }
  const groups = definitions.documentGroups
    ?.map((group) => ({ ...group, documentIds: group.documentIds.filter((id) => !removed.has(id)) }))
    .filter((group) => group.documentIds.length);
  await repo.patch(
    changes,
    baseline
      ? { ...definitions, documentSources: sources, ...(removed.size && groups && { documentGroups: groups }) }
      : undefined,
  );
  if (baseline) {
    baseline.commit = report.incoming;
    repo.previousStartup = repo.startupSource;
    repo.startupSource = baseline;
  }
  const { prefix, previous, incoming, token } = report;
  repo.refreshHistory.push({ prefix, previous, incoming, token, revision: repo.revision, decisions, checkpoint });
}
