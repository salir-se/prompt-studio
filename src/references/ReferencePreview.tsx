import {
  MarkdownWithMermaid as Markdown,
  type MarkdownWithMermaidProps as MarkdownProps,
} from '@prompt-studio/prompt-graph-ui';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@prompt-studio/ui/tooltip';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { createContext, type ReactNode, useEffect, useMemo, useRef } from 'react';

function linkedHeading(text: string, fragment: string) {
  const occurrences = new Map<string, number>();
  const headings = fromMarkdown(text).children.filter((block) => block.type === 'heading');
  for (const [index, block] of headings.entries()) {
    if (!block.position) continue;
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
    if (slug === fragment) return { start, end, line: block.position.start.line, index, headings };
    occurrences.set(base, count);
    occurrences.set(slug, 0);
  }
}

// The preview parser only recognizes # headings. Convert underlined headings for display
// so the target's position among headings stays the same, keeping the raw file intact.
function previewMarkdown(text: string, heading: ReturnType<typeof linkedHeading>) {
  if (!heading) return text;
  let result = '';
  let offset = 0;
  for (const { position, depth } of heading.headings) {
    if (!position || position.start.line === position.end.line) continue;
    const start = position.start.offset;
    const end = position.end.offset;
    if (start === undefined || end === undefined) continue;
    const title = text.slice(start, end).split(/\r?\n/).slice(0, -1).join(' ');
    result += text.slice(offset, start) + '#'.repeat(depth) + ' ' + title;
    offset = end;
  }
  return result + text.slice(offset);
}

export const ReferencePath = createContext<string | undefined>(undefined);

type Reference = { path: string; fragment?: string; referencedBy?: string; projectCopy?: boolean };

function LinkedHeading({
  path,
  fragment,
  referencedBy,
  line,
  children,
}: Reference & { line: number; children: ReactNode }) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <mark
            tabIndex={0}
            className="cursor-help rounded-sm underline decoration-dotted underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring"
          >
            {children}
          </mark>
        </TooltipTrigger>
        <TooltipContent
          align="start"
          sideOffset={8}
          collisionPadding={10}
          className="max-w-[min(22rem,calc(100vw-1.5rem))]"
        >
          <span className="grid gap-1 [overflow-wrap:anywhere]">
            <span className="font-semibold">Linked heading · Line {line}</span>
            <code>
              {path}#{fragment}
            </code>
            {referencedBy && <span>Referenced by {referencedBy}</span>}
          </span>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// A local preview must not request embedded URLs or navigate away from an unsaved draft.
const previewComponents: MarkdownProps['components'] = {
  img: ({ alt }) => <span className="italic text-muted-foreground">{alt || 'Image'}</span>,
  a: ({ href, children }) =>
    /^https?:\/\//i.test(href ?? '') ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
        {children}
      </a>
    ) : (
      <span title={href} className="underline decoration-dotted underline-offset-2">
        {children}
      </span>
    ),
};

export function ReferencePreview({
  text,
  source,
  rendered,
  path,
}: {
  text: string;
  source?: Reference;
  rendered: boolean;
  path?: string;
}) {
  const preview = useRef<HTMLDivElement>(null);
  const fragment = source?.fragment;
  const heading = useMemo(() => (fragment ? linkedHeading(text, fragment) : undefined), [fragment, text]);
  useEffect(() => {
    if (source?.path) preview.current?.focus();
  }, [source?.path]);
  useEffect(() => {
    preview.current?.querySelector('mark')?.scrollIntoView({ block: 'center' });
  }, [heading, rendered]);
  // Use the source heading order. The two parsers number duplicate slugs differently.
  const extensions = useMemo<MarkdownProps['extensions']>(
    () =>
      heading
        ? [
            {
              name: 'linked-heading',
              transformDocument(document) {
                const target = document.children.filter((block) => block.type === 'heading')[heading.index];
                if (target)
                  target.children = [
                    {
                      type: 'inlineComponent',
                      name: 'linked-heading',
                      tagName: 'mark',
                      attributes: {},
                      children: target.children,
                    },
                  ];
              },
            },
          ]
        : undefined,
    [heading],
  );
  return (
    <div
      ref={preview}
      role="region"
      aria-label={
        source?.projectCopy ? 'Project file contents' : source ? 'Source file contents' : 'Rendered file contents'
      }
      tabIndex={0}
      className="min-h-32 flex-1 overflow-auto rounded-xl border border-border bg-muted/10 p-4 text-sm leading-relaxed [overflow-wrap:anywhere]"
    >
      {rendered ? (
        <ReferencePath value={source?.path ?? path}>
          <Markdown
            text={previewMarkdown(text, heading)}
            extensions={extensions}
            components={{
              ...previewComponents,
              mark: ({ children }) =>
                source && heading ? (
                  <LinkedHeading {...source} line={heading.line}>
                    {children}
                  </LinkedHeading>
                ) : (
                  <mark>{children}</mark>
                ),
            }}
          />
        </ReferencePath>
      ) : (
        <pre className="whitespace-pre-wrap font-mono">
          {source && heading ? (
            <>
              {text.slice(0, heading.start)}
              <LinkedHeading {...source} line={heading.line}>
                {text.slice(heading.start, heading.end)}
              </LinkedHeading>
              {text.slice(heading.end)}
            </>
          ) : (
            text
          )}
        </pre>
      )}
    </div>
  );
}
