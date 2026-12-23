import { MarkdownNavigationContext, PromptLinkContext } from '@prompt-studio/prompt-graph-ui';
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react';
import type { WorkspaceProjectController } from '../hooks/use-workspace-project';
import { useInitialLink, useLinkGuard, useReaderLink } from '../hooks/studio-links';
import { decodeTrail, encodeTrail, nextVisit, type Visit } from './reader-trail';
import { LinkedFilePage } from './LinkedFilePage';
import { ReferencePath } from './ReferencePreview';

type LinkWorkspace = Pick<WorkspaceProjectController, 'project' | 'importReference'>;
const Workspace = createContext<LinkWorkspace | null>(null);
const OpenLink = createContext<((from: string, href: string, opener: HTMLElement) => void) | null>(null);

export function ProjectMarkdownLinks({
  workspace,
  documentId,
  children,
}: {
  workspace: LinkWorkspace;
  documentId?: string;
  children: ReactNode;
}) {
  const document = workspace.project?.documents.find((doc) => doc.id === documentId);
  return (
    <Workspace value={workspace}>
      <ReferencePath value={document?.path}>
        <PromptLinkContext value={ProjectLink}>
          <MarkdownNavigationContext value={MarkdownBrowser}>{children}</MarkdownNavigationContext>
        </PromptLinkContext>
      </ReferencePath>
    </Workspace>
  );
}

function ProjectLink({ href, children, title }: ComponentPropsWithoutRef<'a'>) {
  const from = useContext(ReferencePath);
  const open = useContext(OpenLink);
  const style = 'underline underline-offset-2';
  if (/^https?:\/\//i.test(href ?? ''))
    return (
      <a className={style} href={href} title={title} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  if (!open || !from || !href || /^(?:[a-z][\w+.-]*:|\/\/|#)/i.test(href)) return <span title={href}>{children}</span>;
  return (
    <button
      type="button"
      role="link"
      data-reader-href={href}
      title={title ?? href}
      className={`${style} cursor-pointer text-left`}
      onClick={(event) => {
        event.stopPropagation();
        open(from, href, event.currentTarget);
      }}
    >
      {children}
    </button>
  );
}

// Keep the originating editor and earlier pages mounted so Back can restore
// the draft, mode, scroll position and focused link in the same DOM.
function MarkdownBrowser({ children, surface }: { children: ReactNode; surface?: 'file' | 'final' }) {
  const workspace = useContext(Workspace);
  const project = workspace?.project;
  const root = useContext(ReferencePath);
  const name = surface === 'file' ? 'readFile' : surface === 'final' ? 'readFinal' : 'readPrompt';
  const initial = useInitialLink(name);
  const [history, setHistory] = useState<Visit[]>(() =>
    project && root ? (decodeTrail(initial, project, root) ?? []) : [],
  );
  const current = history.at(-1);
  const [importing, setImporting] = useState(false);
  useLinkGuard(importing);
  const pages = useRef<HTMLDivElement>(null);
  const origin = useRef<HTMLDivElement>(null);
  const trail = encodeTrail(history);
  const goBack = useReaderLink(name, trail, (value) => {
    if (!project || !root || importing) return false;
    const next = decodeTrail(value, project, root, history);
    if (!next) return false;
    setHistory(next);
    return true;
  });

  // Restore focus as the previous page becomes visible. Waiting a frame lets
  // an immediate Escape reach the editor instead of the active reader.
  const previous = useRef(history);
  useLayoutEffect(() => {
    const closed = previous.current[history.length];
    previous.current = history;
    if (!closed) return;
    const container = history.length ? pages.current?.children[history.length - 1] : origin.current;
    const target = closed.opener?.isConnected
      ? closed.opener
      : container?.querySelector<HTMLElement>(`[data-reader-href="${CSS.escape(closed.href)}"]`);
    (target ?? container?.querySelector('button'))?.focus({ preventScroll: true });
  }, [history]);

  function back() {
    if (!current || importing) return;
    const parent = history.slice(0, -1);
    if (!goBack(encodeTrail(parent) ?? null)) setHistory(parent);
  }
  useLayoutEffect(() => {
    if (!current) return;
    // Escape must go back before the surrounding editor's dialog handles dismissal.
    function escape(event: KeyboardEvent) {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        !(event.target instanceof Node) ||
        !pages.current?.contains(event.target)
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      back();
    }
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  });

  if (!project || !workspace || !root) return children;
  function open(from: string, href: string, opener: HTMLElement) {
    if (!project || !root || importing) return;
    const visit = nextVisit(project, root, current, from, href, opener);
    if (visit) setHistory([...history, visit]);
  }
  return (
    <OpenLink value={open}>
      <div ref={origin} className={current ? 'hidden' : 'contents'}>
        {children}
      </div>
      <div ref={pages} className={current ? 'contents' : 'hidden'}>
        {history.map((visit, i) => (
          <div key={JSON.stringify([i, visit.from, visit.href])} className={current === visit ? 'contents' : 'hidden'}>
            <LinkedFilePage
              project={project}
              visit={visit}
              importReference={workspace.importReference}
              importing={importing}
              setImporting={setImporting}
              onBack={back}
              shareable={!!trail}
            />
          </div>
        ))}
      </div>
    </OpenLink>
  );
}
