import { type ComponentPropsWithoutRef, isValidElement, type ReactNode, useEffect, useMemo, useState } from 'react';
import { MermaidDiagram } from './MermaidDiagram';
import { codeHighlighter } from './highlight';

type CodeProps = ComponentPropsWithoutRef<'code'> & { numbered?: boolean };
const collapsedLines = 14;

function renderCode(source: string, lang: string, numbered: boolean) {
  const tokens =
    codeHighlighter.normalizeLanguage(lang) === 'plaintext'
      ? [{ value: source, className: '' }]
      : codeHighlighter.tokenize(source, { lang }).tokens;
  const output: ReactNode[] = [];
  let line = 0;
  function marker() {
    line++;
    output.push(<span key={'line-' + line} aria-hidden="true" data-line={line} />);
  }
  if (numbered) marker();
  for (const token of tokens) {
    const parts = numbered ? token.value.split('\n') : [token.value];
    parts.forEach((value, index) => {
      if (index) {
        output.push('\n');
        marker();
      }
      if (!value) return;
      output.push(
        token.className ? (
          <span key={output.length} className={'th-' + token.className}>
            {value}
          </span>
        ) : (
          value
        ),
      );
    });
  }
  return output;
}

export function HighlightedCode({ className, children, numbered = false }: CodeProps) {
  const lang = className?.slice('language-'.length);
  const content = useMemo(
    () => (typeof children === 'string' && lang ? renderCode(children, lang, numbered) : children),
    [children, lang, numbered],
  );
  return <code className={className}>{content}</code>;
}

function CopyCode({ source }: { source: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (status === 'idle') return;
    const timeout = setTimeout(() => setStatus('idle'), status === 'failed' ? 5000 : 2000);
    return () => clearTimeout(timeout);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(source);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <>
      <button type="button" aria-label="Copy code" onClick={copy}>
        <span aria-live="polite">{status === 'copied' ? 'Copied' : 'Copy'}</span>
      </button>
      {status === 'failed' && <span role="status">Clipboard unavailable. Select the code and copy manually.</span>}
    </>
  );
}

type PreProps = ComponentPropsWithoutRef<'pre'> & { 'data-lang'?: string };

export function CodeBlock({ children, ...props }: PreProps) {
  const [numbered, setNumbered] = useState(false);
  const [wrap, setWrap] = useState(false);
  const [expanded, setExpanded] = useState(false);
  if (!isValidElement<CodeProps>(children) || typeof children.props.children !== 'string') {
    return <pre {...props}>{children}</pre>;
  }
  const source = children.props.children;
  const lang = props['data-lang'];
  if (lang?.toLowerCase() === 'mermaid') return <MermaidDiagram code={source} />;

  const label = !lang || lang === 'plaintext' ? 'Plain text' : lang;
  const lines = source.split('\n').length;
  const long = lines > collapsedLines;
  return (
    <div className="markdown-code-block">
      <div className="markdown-code-tools">
        <span title={label}>{label}</span>
        {long && (
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Collapse' : 'Expand'}
          </button>
        )}
        <button
          type="button"
          title="Show line numbers"
          aria-label="Show line numbers"
          aria-pressed={numbered}
          onClick={() => setNumbered(!numbered)}
        >
          #
        </button>
        <button type="button" aria-label="Wrap lines" aria-pressed={wrap} onClick={() => setWrap(!wrap)}>
          Wrap
        </button>
        <CopyCode source={source} />
      </div>
      <pre
        {...props}
        style={{
          whiteSpace: wrap ? 'pre-wrap' : 'pre',
          overflowWrap: wrap ? 'anywhere' : 'normal',
          maxHeight: long && !expanded ? `calc(${collapsedLines}lh + 1.25rem)` : undefined,
          paddingInlineStart: numbered ? String(lines).length + 3 + 'ch' : undefined,
        }}
      >
        <HighlightedCode {...children.props} numbered={numbered} />
      </pre>
    </div>
  );
}
