import { Markdown as TanStackMarkdown, type MarkdownComponents } from '@tanstack/markdown/react';
import { type ComponentPropsWithoutRef, useMemo } from 'react';
import { CodeBlock, HighlightedCode } from './CodeBlock';
import { type MarkdownDocument, type MarkdownOptions, parseMarkdown, streamingExtensions } from './document';

export type { MarkdownComponents } from '@tanstack/markdown/react';

export function MarkdownLink(props: ComponentPropsWithoutRef<'a'>) {
  const external = /^https?:\/\//i.test(props.href ?? '');
  return <a {...props} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined} />;
}

function MarkdownTable(props: ComponentPropsWithoutRef<'table'>) {
  return (
    <div className="markdown-table-scroll">
      <table {...props} />
    </div>
  );
}

interface MarkdownProps extends MarkdownOptions {
  /** Markdown text or a trusted document returned by parseMarkdown. */
  source: string | MarkdownDocument;
  components?: MarkdownComponents;
}

export function Markdown({ source, streaming, headingIds, extensions, components }: MarkdownProps) {
  const document = useMemo(
    () => (typeof source === 'string' ? parseMarkdown(source, { streaming, headingIds, extensions }) : source),
    [source, streaming, headingIds, extensions],
  );
  return (
    <TanStackMarkdown
      extensions={streaming ? streamingExtensions : undefined}
      components={{
        a: MarkdownLink,
        table: MarkdownTable,
        ...components,
        code: HighlightedCode,
        pre: streaming ? 'pre' : CodeBlock,
      }}
    >
      {document}
    </TanStackMarkdown>
  );
}
