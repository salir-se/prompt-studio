import { Button } from '@prompt-studio/ui/button';
import { Textarea } from '@prompt-studio/ui/textarea';
import { MarkdownModeToggle, MarkdownNavigation, type MarkdownMode } from '@prompt-studio/prompt-graph-ui';
import { useInitialLink, useLinkParam } from '../hooks/studio-links';
import { useEffect, useRef, useState } from 'react';
import { ReferencePreview } from './ReferencePreview';
import { GraphBackHeader } from '../components/GraphBackHeader';
import { CopyErrorDetails } from '../components/CopyErrorDetails';
import { ShortcutControl } from '../shortcuts/ShortcutControl';
import type { ProjectFileEditor } from './use-project-file-editor';

export function ReferencedFileEditor({ editor, referencedBy }: { editor: ProjectFileEditor; referencedBy?: string }) {
  const initialPreview = useInitialLink('filePreview') === '1';
  const [mode, setMode] = useState<MarkdownMode>(initialPreview ? 'rendered' : 'raw');
  const field = useRef<HTMLTextAreaElement>(null);
  const path = editor.file?.path;
  const source = editor.source;
  const readError = editor.readError;
  const markdown = !!path && /\.(?:md|markdown|mdx)$/i.test(path);
  const rendered = markdown && mode === 'rendered';
  useLinkParam('filePreview', rendered ? '1' : undefined);
  const previous = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!path) return;
    const target = JSON.stringify([path, source?.path, source?.fragment]);
    if (previous.current && previous.current !== target) setMode('raw');
    previous.current = target;
  }, [path, source?.fragment, source?.path]);
  useEffect(() => {
    if (path && !source && !rendered) field.current?.focus();
  }, [path, source, rendered]);
  return (
    <section
      aria-label="Referenced file editor"
      className="flex h-full min-h-0 flex-col"
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();
          event.stopPropagation();
          if (!source) void editor.save();
        }
        if (event.key === 'Escape' && !event.defaultPrevented) {
          event.preventDefault();
          event.stopPropagation();
          editor.close();
        }
      }}
    >
      <GraphBackHeader onBack={editor.close} disabled={editor.saving}>
        <span className="text-xs font-medium text-muted-foreground">
          {source ? 'Source checkout · Read-only' : 'Referenced project file'}
        </span>
      </GraphBackHeader>
      <MarkdownNavigation surface="file">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
          <header className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="break-all font-mono text-sm font-semibold">
                {path ?? source?.path ?? readError?.path ?? 'Open referenced file'}
              </h2>
              {markdown && <MarkdownModeToggle mode={mode} onChange={setMode} />}
            </div>
            {editor.file && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {source
                  ? 'Import an editable copy into this project. The original file stays unchanged.'
                  : 'Save changes to this file separately from the prompt.'}
              </p>
            )}
          </header>
          {editor.loading && (
            <p role="status" className="text-sm">
              {source ? 'Loading source file…' : 'Loading project file…'}
            </p>
          )}
          {readError && (
            <div className="space-y-3 rounded-xl border border-destructive/40 bg-card p-4 text-sm [overflow-wrap:anywhere]">
              <div role="alert" className="space-y-1">
                <p className="font-semibold text-destructive">{readError.title}</p>
                <p className="text-muted-foreground">
                  {readError.retry
                    ? readError.advice
                    : 'The project changed. Go back to Graph and select the reference again.'}
                </p>
              </div>
              <CopyErrorDetails details={readError.details}>
                {readError.retry && (
                  <Button type="button" size="sm" onClick={readError.retry}>
                    Retry
                  </Button>
                )}
              </CopyErrorDetails>
            </div>
          )}
          {editor.error && (
            <p role="alert" className="text-sm text-destructive">
              {editor.error}
            </p>
          )}
          {source && editor.file && (
            <>
              <ReferencePreview text={editor.file.text} source={{ ...source, referencedBy }} rendered={rendered} />
              <Button type="button" disabled={editor.saving} onClick={() => void editor.importSource()}>
                {editor.saving ? 'Importing…' : 'Import into project'}
              </Button>
            </>
          )}
          {!source && editor.file && (
            <>
              <Textarea
                ref={field}
                aria-label="Referenced file contents"
                value={editor.draft}
                onChange={(event) => editor.change(event.target.value)}
                readOnly={editor.saving}
                hidden={rendered}
                className="min-h-40 flex-1 resize-none rounded-xl bg-muted/10 p-4 font-mono text-sm leading-relaxed [field-sizing:fixed]"
                spellCheck={false}
              />
              {rendered && <ReferencePreview text={editor.draft} path={path} rendered />}
              <div className="flex flex-wrap items-center shrink-0 justify-between gap-3 border-t border-border pt-4">
                <span role="status" className="text-xs text-muted-foreground">
                  {editor.saving
                    ? 'Saving…'
                    : editor.dirty
                      ? 'Unsaved changes'
                      : editor.saved
                        ? 'Saved on this computer'
                        : 'Project file'}{' '}
                  · Ctrl / ⌘ + S
                </span>
                <ShortcutControl id={'saveFile'}>
                  <Button size="sm" disabled={!editor.dirty || editor.saving} onClick={() => void editor.save()}>
                    Save file
                  </Button>
                </ShortcutControl>
              </div>
            </>
          )}
        </div>
      </MarkdownNavigation>
    </section>
  );
}
