import { Button } from '@prompt-studio/ui/button';
import { useState } from 'react';
import { RUN_FIELD } from './RunFields';
import type { EvalSuite } from './contracts';
import { runError, runPost } from './run-client';
import type { EvaluationSession } from './use-evaluation-session';
import type { RunScope } from './use-run-session';

type File = { path: string; text: string };
export type SaveSuiteFile = (file: File) => Promise<void>;
type ExportPreview = File & { previous: EvalSuite | null };
type ImportPreview = { suites: EvalSuite[]; invalid: string[] };
type Review = { revision: number } & (
  { mode: 'export'; file: ExportPreview; source: EvalSuite } | { mode: 'import'; list: ImportPreview; index: number }
);

function preview(text: string) {
  return (
    <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted p-3 text-xs">{text}</pre>
  );
}

export function SuiteTransfer({
  scope,
  session,
  saveFile,
}: {
  scope: RunScope;
  session: EvaluationSession;
  saveFile: SaveSuiteFile;
}) {
  const [review, setReview] = useState<Review | null>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const { projectId, promptPath, revision } = scope;
  const identity = { projectId, promptPath, revision };
  const disabled = busy || session.busy || session.dirty || scope.projectPending;
  const selected = review?.mode === 'import' ? review.list.suites[review.index] : undefined;
  const conflict = selected && session.suites.some((item) => item.id === selected.id);
  const stale =
    review && (revision !== review.revision || (review.mode === 'export' && review.source !== session.suite));

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setNotice('');
    try {
      await action();
    } catch (error) {
      setNotice(runError(error));
    } finally {
      setBusy(false);
    }
  }
  async function reviewExport() {
    const source = session.suite;
    if (!source) return;
    const file = await runPost<ExportPreview>('/project-suites', {
      ...identity,
      action: 'preview',
      suiteId: source.id,
    });
    setReview({ mode: 'export', revision, source, file });
  }
  async function reviewImport() {
    const list = await runPost<ImportPreview>('/project-suites', { ...identity, action: 'list' });
    setReview({ mode: 'import', revision, list, index: 0 });
  }
  async function confirm() {
    if (!review || disabled || stale) return;
    if (review.mode === 'export') {
      const { path, text } = review.file;
      await saveFile({ path, text });
      setNotice('Added to the project. Save a version in Project to commit the suite.');
    } else {
      if (!selected || conflict) return;
      await runPost('/project-suites', { ...identity, action: 'import', suiteId: selected.id });
      await session.load(selected.id);
      setNotice('Imported the suite on this computer.');
    }
    setReview(null);
  }
  return (
    <details className="grid min-w-0 rounded-lg border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Share suites through Git</summary>
      <div className="mt-3 grid min-w-0 gap-3">
        <p className="text-muted-foreground">
          Review inputs, messages, expected answers and checks for sensitive text. Tool settings, responses and run
          history stay local.
        </p>
        {session.dirty && <p>Save or discard your edits before sharing suites.</p>}
        {!review ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={disabled || !session.suite}
              onClick={() => void perform(reviewExport)}
            >
              Preview export
            </Button>
            <Button type="button" variant="outline" disabled={disabled} onClick={() => void perform(reviewImport)}>
              Preview import
            </Button>
          </div>
        ) : (
          <>
            {review.mode === 'export' ? (
              <>
                <p className="break-all">Project file · {review.file.path}</p>
                {review.file.previous && (
                  <details>
                    <summary className="cursor-pointer">Review the project copy before replacing it</summary>
                    {preview(JSON.stringify(review.file.previous, null, 2))}
                  </details>
                )}
                {preview(review.file.text)}
              </>
            ) : (
              <>
                {review.list.invalid.length > 0 && (
                  <p role="alert">Skipped invalid or unsafe suite files. {review.list.invalid.join(', ')}</p>
                )}
                {selected ? (
                  <>
                    <select
                      aria-label="Project suite"
                      className={RUN_FIELD}
                      value={review.index}
                      disabled={busy}
                      onChange={(event) => setReview({ ...review, index: Number(event.target.value) })}
                    >
                      {review.list.suites.map((suite, index) => (
                        <option key={suite.id} value={index}>
                          {suite.name} · {suite.cases.length} cases
                        </option>
                      ))}
                    </select>
                    {preview(JSON.stringify(selected, null, 2))}
                    {conflict && <p role="alert">A local suite already uses this ID. Import would overwrite it.</p>}
                  </>
                ) : (
                  <p>No shared suites for this prompt.</p>
                )}
              </>
            )}
            {stale && <p role="alert">The project or selection changed. Cancel and preview again.</p>}
            <div className="flex flex-wrap gap-2">
              {(review.mode === 'export' || selected) && (
                <Button
                  type="button"
                  disabled={!!(disabled || stale || conflict)}
                  onClick={() => void perform(confirm)}
                >
                  {review.mode === 'import'
                    ? 'Import suite'
                    : review.file.previous
                      ? 'Replace project copy'
                      : 'Add to project'}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setReview(null);
                  setNotice('');
                }}
              >
                Cancel
              </Button>
            </div>
          </>
        )}
        {notice && <p role="status">{notice}</p>}
      </div>
    </details>
  );
}
