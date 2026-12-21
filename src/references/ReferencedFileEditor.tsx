import { Button } from '@prompt-studio/ui/button';
import { Textarea } from '@prompt-studio/ui/textarea';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@prompt-studio/ui/tooltip';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { useEffect, useMemo, useRef } from 'react';
import { GraphBackHeader } from '../components/GraphBackHeader';
import { ShortcutControl } from '../shortcuts/ShortcutControl';
import type { ProjectFileEditor } from './use-project-file-editor';

function linkedHeading(text: string, fragment: string) {
  const occurrences = new Map<string, number>();
  for (const block of fromMarkdown(text).children) {
    if (block.type !== 'heading' || !block.position) continue;
    const start = block.position.start.offset;
    const end = block.position.end.offset;
    if (start === undefined || end === undefined) continue;
    const base = text
      .slice(start, end)
      .split('\n', 1)[0]
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '')
      .trim()
      .replaceAll(' ', '-');
    let count = occurrences.get(base) ?? 0;
    let slug = base;
    while (occurrences.has(slug)) slug = `${base}-${++count}`;
    if (slug === fragment) return { start, end, line: block.position.start.line };
    occurrences.set(base, count);
    occurrences.set(slug, 0);
  }
}

function SourcePreview({
  text,
  path,
  fragment,
  referencedBy,
}: {
  text: string;
  path: string;
  fragment?: string;
  referencedBy?: string;
}) {
  const preview = useRef<HTMLPreElement>(null);
  const heading = useMemo(() => (fragment ? linkedHeading(text, fragment) : undefined), [fragment, text]);
  useEffect(() => {
    preview.current?.focus();
    preview.current?.querySelector('mark')?.scrollIntoView({ block: 'center' });
  }, [heading]);
  return (
    <pre
      ref={preview}
      role="region"
      aria-label="Source file contents"
      tabIndex={0}
      className="min-h-32 flex-1 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-muted/10 p-4 font-mono text-sm leading-relaxed"
    >
      {heading ? (
        <>
          {text.slice(0, heading.start)}
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <mark
                  tabIndex={0}
                  className="cursor-help rounded-sm underline decoration-dotted underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {text.slice(heading.start, heading.end)}
                </mark>
              </TooltipTrigger>
              <TooltipContent
                align="start"
                sideOffset={8}
                collisionPadding={10}
                className="max-w-[min(22rem,calc(100vw-1.5rem))]"
              >
                <span className="grid gap-1 [overflow-wrap:anywhere]">
                  <span className="font-semibold">Linked heading · Line {heading.line}</span>
                  <code>
                    {path}#{fragment}
                  </code>
                  {referencedBy && <span>Referenced by {referencedBy}</span>}
                </span>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          {text.slice(heading.end)}
        </>
      ) : (
        text
      )}
    </pre>
  );
}

export function ReferencedFileEditor({ editor, referencedBy }: { editor: ProjectFileEditor; referencedBy?: string }) {
  const field = useRef<HTMLTextAreaElement>(null);
  const path = editor.file?.path;
  const source = editor.source;
  useEffect(() => {
    if (path && !source) field.current?.focus();
  }, [path, source]);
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
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
        <header className="min-w-0 space-y-2">
          <h2 className="break-all font-mono text-sm font-semibold">
            {path ?? source?.path ?? 'Open referenced file'}
          </h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {source
              ? 'Import an editable copy into this project. The original file stays unchanged.'
              : 'Save changes to this file separately from the prompt.'}
          </p>
        </header>
        {editor.loading && (
          <p role="status" className="text-sm">
            {source ? 'Loading source file…' : 'Loading project file…'}
          </p>
        )}
        {editor.error && (
          <p role="alert" className="text-sm text-destructive">
            {editor.error}
          </p>
        )}
        {source && editor.file && (
          <>
            <SourcePreview
              text={editor.file.text}
              path={source.path}
              fragment={source.fragment}
              referencedBy={referencedBy}
            />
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
              className="min-h-40 flex-1 resize-none rounded-xl bg-muted/10 p-4 font-mono text-sm leading-relaxed [field-sizing:fixed]"
              spellCheck={false}
            />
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
    </section>
  );
}
