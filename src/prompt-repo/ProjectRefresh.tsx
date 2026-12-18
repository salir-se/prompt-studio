import { Button } from '@prompt-studio/ui/button';
import { diffLines } from 'diff';
import { useEffect, useMemo, useState } from 'react';
import type { WorkspaceProjectController } from '../hooks/use-workspace-project';
import { studioJson } from './prompt-repo-client';
import { isContextMarkdown } from './project-definitions';
import { sourcePrefix } from './document-paths';
import type { RefreshDecision, RefreshDocument, RefreshReport } from './refresh-types';

const field = 'w-full rounded-md border bg-background p-2 text-sm';
const labels = {
  tools: 'Tools',
  graph: 'Graph links',
  checks: 'Checks and criteria',
  detached: 'Notes to reattach',
  suites: 'Test suites',
  evaluations: 'Evaluations',
};
const choices = {
  keep: 'Keep Studio version',
  source: 'Use source text',
  git: 'Use Git version',
  manual: 'Edit merged text',
  remove: 'Remove from Studio',
};

function Changes({ before, after }: { before: string | null; after: string | null }) {
  const parts = useMemo(() => diffLines(before ?? '', after ?? '', { maxEditLength: 1000 }), [before, after]);
  return (
    <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded bg-muted p-2 text-xs">
      {parts
        ? parts.map((part, index) =>
            part.added ? (
              <ins key={index} className="block bg-emerald-500/20 no-underline">
                + {part.value}
              </ins>
            ) : part.removed ? (
              <del key={index} className="block bg-red-500/15">
                − {part.value}
              </del>
            ) : (
              part.value
            ),
          )
        : (after ?? 'Removed')}
    </pre>
  );
}

function DocumentReview({
  item,
  value,
  choose,
  disabled,
}: {
  item: RefreshDocument;
  value?: RefreshDecision;
  choose: (decision: RefreshDecision) => void;
  disabled: boolean;
}) {
  const { source, draft, previous, incoming, review } = item;
  const disk = item.committed !== undefined;
  const kind =
    incoming === null
      ? 'Removed'
      : previous === null
        ? 'Added'
        : previous === incoming
          ? item.gitChanged
            ? 'Git changed'
            : 'Local edits'
          : 'Modified';
  return (
    <section className="grid min-w-0 gap-2 rounded-lg border p-3" aria-label={source}>
      <h4 className="break-all font-medium">{source}</h4>
      <div className="text-muted-foreground">
        {kind}
        {disk && item.gitChanged && previous !== incoming && ' · Git changed'}
        {disk && item.committed !== incoming && ' · Uncommitted on disk'}
        {item.addition && <p>Imports as a standalone document. Add it to the graph when ready.</p>}
        {item.conflict && <strong className="text-destructive"> · Conflicting draft</strong>}
        {item.path !== source && <p>Studio file · {item.path}</p>}
      </div>
      <details>
        <summary className="cursor-pointer">Compare text and SHA-256 digests</summary>
        <div className="mt-2 grid min-w-0 gap-2">
          <strong>Previous source</strong>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words bg-muted p-2 text-xs">
            {previous ?? 'Absent'}
          </pre>
          {disk && item.committed !== incoming && (
            <>
              <strong>Git version at HEAD</strong>
              <Changes before={previous} after={item.committed!} />
            </>
          )}
          <strong>{disk ? 'Current file on disk' : 'Incoming changes'}</strong>
          <Changes before={previous} after={incoming} />
          <strong>Studio draft changes</strong>
          <Changes before={previous} after={draft} />
          {Object.entries(item.hashes).map(([name, hash]) => (
            <p key={name} className="break-all font-mono text-xs">
              {name} · {hash ?? 'Absent'}
            </p>
          ))}
        </div>
      </details>
      {(
        [
          ['Source', item.blocks],
          ['Studio', item.localChanges],
        ] as const
      ).map(
        ([name, blocks]) =>
          blocks.length > 0 && (
            <details key={name}>
              <summary className="cursor-pointer">
                {name} · {blocks.length} block changes
              </summary>
              {blocks.map((block, index) => (
                <div className="mt-2 border-l-2 pl-2" key={index}>
                  <strong className="capitalize">{block.kind}</strong> · {block.before?.line ?? '–'} →{' '}
                  {block.after?.line ?? '–'}
                  <Changes before={block.before?.text ?? null} after={block.after?.text ?? null} />
                </div>
              ))}
            </details>
          ),
      )}
      {Object.values(review).some((items) => items.length > 0) && (
        <details>
          <summary className="cursor-pointer">
            Review dependencies {review.detached.length > 0 && '· ' + review.detached.length + ' notes to reattach'}
          </summary>
          {Object.entries(review).map(
            ([key, items]) =>
              items.length > 0 && (
                <p key={key} className="break-words">
                  <strong>{labels[key as keyof typeof labels]}</strong> · {items.join(', ')}
                </p>
              ),
          )}
        </details>
      )}
      <label>
        Resolution for {item.path}
        <select
          className={field}
          disabled={disabled}
          value={value?.choice ?? ''}
          onChange={(event) => {
            const choice = event.target.value as RefreshDecision['choice'];
            choose({ source, choice, ...(choice === 'manual' ? { text: draft ?? incoming ?? '' } : {}) });
          }}
        >
          <option value="" disabled>
            Choose a resolution
          </option>
          <option value="keep">{item.addition ? 'Skip for now' : choices.keep}</option>
          {incoming !== null && <option value="source">{disk ? 'Use file on disk' : choices.source}</option>}
          {item.committed != null && item.committed !== incoming && <option value="git">{choices.git}</option>}
          {incoming === null && draft !== null && !(disk && review.graph.length) && (
            <option value="remove">{choices.remove}</option>
          )}
          <option value="manual">{choices.manual}</option>
        </select>
      </label>
      {disk && incoming === null && !!review.graph.length && (
        <p>Remove graph links before deleting this document from Studio.</p>
      )}
      {value?.choice === 'manual' && (
        <textarea
          className={field + ' font-mono'}
          aria-label={'Merged text for ' + source}
          rows={7}
          value={value.text}
          onChange={(e) => choose({ ...value, text: e.target.value })}
        />
      )}
    </section>
  );
}

export function ProjectRefresh({
  workspace,
  busy,
  run,
  draft,
}: {
  workspace: WorkspaceProjectController;
  busy: boolean;
  run: (action: () => Promise<void>) => Promise<void>;
  draft?: { id: string; text: string };
}) {
  const [prefix, setPrefix] = useState('');
  const [previous, setPrevious] = useState('');
  const [report, setReport] = useState<RefreshReport>();
  const [decisions, setDecisions] = useState<Record<string, RefreshDecision>>({});
  const project = workspace.project;
  const refresh = workspace.refresh;
  const [prefixes, setPrefixes] = useState<string[]>([]);
  useEffect(() => {
    if (!project?.refresh || project.refresh.startup) return;
    const query = new URLSearchParams({ projectId: project.projectId, revision: String(project.revision) });
    const mapped = Object.values(project.definitions.documentSources ?? {})
      .flat()
      .filter(isContextMarkdown)
      .map(sourcePrefix);
    if (!mapped.length) return;
    let active = true;
    void studioJson<{ roots?: Record<string, string> }>('/__studio/prompt-repo/source-paths?' + query)
      .then((result) => {
        if (active) setPrefixes(Object.keys(result.roots ?? {}).filter((key) => mapped.includes(key)));
      })
      .catch(() => {
        if (active) setPrefixes([]);
      });
    return () => {
      active = false;
    };
  }, [project]);
  if (!project?.refresh || !refresh) return null;
  const startup = project.refresh.startup;
  const latest = project.refresh.history.at(-1);
  const source = { ...(prefix ? { prefix } : {}), ...(previous ? { previous } : {}) };
  const blocked = busy || !!draft || !!report?.unsaved || report?.revision !== project.revision;
  return (
    <details className="min-w-0 break-words rounded-lg border p-3 text-sm">
      <summary className="cursor-pointer font-medium">
        {startup ? 'Refresh from Git and disk' : 'Refresh from Git'}
      </summary>
      <div className="mt-3 grid min-w-0 gap-3">
        <p>
          {startup
            ? 'Compare the last import or refresh with the latest Git commit, files on disk and your Studio edits. Changes apply only to Studio.'
            : 'Compare committed Markdown with the Studio draft. Changes stay in Studio. Review checks and dependencies separately.'}
        </p>
        {!!prefixes.length && (
          <label>
            Source folder
            <select
              className={field}
              value={prefix}
              onChange={(e) => {
                setPrefix(e.target.value);
                setPrevious('');
                setReport(undefined);
              }}
            >
              <option value="">Project checkout</option>
              {prefixes.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        )}
        {!startup && (
          <label>
            Previous commit
            <input
              className={field}
              placeholder={prefix ? 'Full SHA for the first refresh' : 'Defaults to the last refresh or import'}
              value={previous}
              onChange={(e) => {
                setPrevious(e.target.value.trim());
                setReport(undefined);
              }}
            />
          </label>
        )}
        <Button
          variant="outline"
          type="button"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const result = await refresh({ action: 'preview', ...source }, draft);
              if ('token' in result) setReport(result);
              setDecisions({});
            })
          }
        >
          Preview changes
        </Button>
        {report && (
          <>
            <div className="break-all font-mono text-xs">
              From {report.previous}
              <br />
              To {report.incoming}
              <br />
              Studio revision {report.revision}
            </div>
            <p role="status">
              {report.documents.length} {report.documents.length === 1 ? 'document' : 'documents'} to review. Only
              unique, unchanged paragraphs keep their notes.
            </p>
            {report.unmatched.map((file) => (
              <p key={file.path}>
                {file.previous === null ? 'Added' : file.incoming === null ? 'Removed' : 'Modified'} outside the mapping
                · {file.path}. Review separately.
              </p>
            ))}
            {!!report.dependencies.length && (
              <details>
                <summary className="cursor-pointer">
                  Metadata and suite differences ({report.dependencies.length})
                </summary>
                {report.dependencies.map((file) => (
                  <div key={file.path} className="mt-2 break-all text-xs">
                    <strong>{file.path}</strong>
                    <br />
                    Previous · {file.previous ?? 'Absent'}
                    <br />
                    Incoming · {file.incoming ?? 'Absent'}
                    <br />
                    Studio · {file.draft ?? 'Absent'}
                  </div>
                ))}
              </details>
            )}
            {report.documents.map((item) => (
              <DocumentReview
                key={item.source}
                item={item}
                value={decisions[item.source]}
                disabled={busy}
                choose={(d) => setDecisions({ ...decisions, [item.source]: d })}
              />
            ))}
            {(draft || report.unsaved) && <p>Apply or discard your unsaved editor draft, then preview again.</p>}
            {report.revision !== project.revision && <p>The project changed. Preview again.</p>}
            {!!report.documents.length && (
              <Button
                type="button"
                disabled={blocked || Object.keys(decisions).length !== report.documents.length}
                onClick={() =>
                  void run(async () => {
                    await refresh(
                      { action: 'apply', ...source, token: report.token, decisions: Object.values(decisions) },
                      draft,
                    );
                  })
                }
              >
                Apply reviewed changes
              </Button>
            )}
          </>
        )}
        {latest && (
          <details>
            <summary className="cursor-pointer">Refresh history</summary>
            {[...project.refresh.history].reverse().map((entry) => (
              <div key={entry.revision} className="mt-2 break-all border-t pt-2">
                <strong>
                  Revision {entry.revision} · {entry.rolledBack ? 'Rolled back' : 'Applied'}
                </strong>
                <p>
                  {entry.previous.slice(0, 10)} → {entry.incoming.slice(0, 10)}
                </p>
                {entry.decisions.map((d) => (
                  <p key={d.source}>
                    {d.source} · {startup && d.choice === 'source' ? 'Use file on disk' : choices[d.choice]}
                  </p>
                ))}
              </div>
            ))}
            {!latest.rolledBack && latest.revision === project.revision && (
              <Button
                type="button"
                variant="outline"
                disabled={busy || !!draft}
                onClick={() =>
                  void run(async () => {
                    await refresh({ action: 'rollback', token: latest.token }, draft);
                  })
                }
              >
                Roll back last refresh
              </Button>
            )}
          </details>
        )}
      </div>
    </details>
  );
}
