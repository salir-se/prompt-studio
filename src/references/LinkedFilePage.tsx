import { MarkdownModeToggle, type MarkdownMode } from '@prompt-studio/prompt-graph-ui';
import { Button } from '@prompt-studio/ui/button';
import { ArrowLeft, Link2 } from '@prompt-studio/ui/icons';
import { useEffect, useRef, useState } from 'react';
import { CopyErrorDetails } from '../components/CopyErrorDetails';
import { copyStudioLink } from '../hooks/studio-links';
import type { WorkspaceProjectController } from '../hooks/use-workspace-project';
import type { WorkspaceProject } from '../prompt-repo/prompt-repo-client';
import { documentResolver } from './document-resolver';
import { FileReferenceDetails } from './FileReferenceDetails';
import { fileReadError } from './file-read-error';
import { readReferencedFile, type OpenFile } from './read-referenced-file';
import { ReferencePreview } from './ReferencePreview';
import { useSourceReferences } from './use-source-references';
import type { Visit } from './reader-trail';

export function LinkedFilePage({
  project,
  visit,
  importReference,
  importing,
  setImporting,
  onBack,
  shareable,
}: {
  project: WorkspaceProject;
  visit: Visit;
  importReference: WorkspaceProjectController['importReference'];
  importing: boolean;
  setImporting: (value: boolean) => void;
  onBack: () => void;
  shareable: boolean;
}) {
  const { href, from, documentId, via } = visit;
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus({ preventScroll: true }), []);
  // Keep the visited revision stable while another page imports a copy.
  const [snapshot, setSnapshot] = useState(project);
  const { index, status, retry } = useSourceReferences(snapshot, documentId, via);
  const explicit = href.startsWith('@');
  const raw = explicit ? href.slice(1) : href;
  const fragment = raw.split('#')[1];
  const match = documentResolver(snapshot, from, index, status)(raw, explicit);
  const [choice, setChoice] = useState<string>();
  const path =
    match.state === 'Found' || match.state === 'Source'
      ? match.path
      : match.state === 'Ambiguous' && choice && match.candidates.includes(choice)
        ? choice
        : undefined;
  const sourceId = match.state === 'Source' || (match.state === 'Ambiguous' && match.source) ? documentId : undefined;
  const [mode, setMode] = useState<MarkdownMode>('rendered');
  const [file, setFile] = useState<OpenFile>();
  const [failure, setFailure] = useState<ReturnType<typeof fileReadError>>();
  const [attempt, setAttempt] = useState(0);
  const [importError, setImportError] = useState<string>();
  const source = sourceId && !project.files?.includes(path ?? '');
  useEffect(() => {
    if (!path) return;
    let active = true;
    setFailure(undefined);
    setFile(undefined);
    void readReferencedFile(snapshot, path, sourceId, via).then(
      (next) => {
        if (active) setFile(next);
      },
      (error) => {
        if (active) setFailure(fileReadError(error, sourceId ? { fragment } : undefined, 'Rendered Markdown'));
      },
    );
    return () => {
      active = false;
    };
  }, [snapshot, path, sourceId, fragment, attempt, via]);

  async function importFile() {
    if (!sourceId || !file || !importReference || importing) return;
    setImporting(true);
    setImportError(undefined);
    try {
      await importReference({ id: sourceId, path: file.path, expectedHash: file.hash, ...(via.length && { via }) });
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Reopen this preview and try importing again.');
    } finally {
      setImporting(false);
    }
  }

  const markdown = path && /\.(?:md|markdown|mdx)$/i.test(path);
  return (
    <section
      aria-label={path ?? raw}
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-3 text-sm [overflow-wrap:anywhere]"
    >
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b pb-3 pr-7">
        <Button
          ref={back}
          type="button"
          size="sm"
          variant="outline"
          disabled={importing}
          onClick={onBack}
          title={`Back to ${from}`}
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back
        </Button>
        <h2 className="min-w-0 flex-1 font-mono text-sm font-semibold">{path ?? raw}</h2>
        {shareable && (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Copy link to file"
            title="Copy link to file"
            onClick={() => void copyStudioLink()}
          >
            <Link2 aria-hidden="true" className="size-4" />
          </Button>
        )}
      </header>
      {!path ? (
        <FileReferenceDetails
          resolution={match}
          checkedSource={!!index}
          onOpen={setChoice}
          onRetry={() => {
            setSnapshot(project);
            retry();
          }}
        />
      ) : failure ? (
        <div className="space-y-3">
          <p role="alert">
            {failure.title}. {failure.advice}
          </p>
          <CopyErrorDetails details={failure.details}>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setSnapshot(project);
                setAttempt((value) => value + 1);
              }}
            >
              Retry
            </Button>
          </CopyErrorDetails>
        </div>
      ) : file?.path === path ? (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{source ? 'Source checkout · Read-only' : 'Project copy · Read-only'}</span>
            {markdown && <MarkdownModeToggle mode={mode} onChange={setMode} />}
          </div>
          <ReferencePreview
            text={file.text}
            source={{ path, fragment, referencedBy: index?.source ?? from, projectCopy: !source }}
            rendered={!!markdown && mode === 'rendered'}
          />
          {importError && (
            <p role="alert" className="text-sm text-destructive">
              {importError}
            </p>
          )}
          {source && importReference && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                Import an editable copy. The original stays unchanged.
              </span>
              <Button type="button" disabled={importing} onClick={() => void importFile()}>
                {importing ? 'Importing…' : 'Import into project'}
              </Button>
            </div>
          )}
        </>
      ) : (
        <p role="status">Opening file…</p>
      )}
    </section>
  );
}
