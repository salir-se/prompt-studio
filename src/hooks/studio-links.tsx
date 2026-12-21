import { readLink, formatLink, type LinkKey } from './link-schema';
import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';

type ReaderKey = 'readPrompt' | 'readFile' | 'readFinal';

// Only a single reader trail can change in place. All other transitions still
// go through the editor's normal unsaved-change guards.
function readerChange(previous: string, next: string) {
  const before = new URL(previous);
  const after = new URL(next);
  const left = readLink(before.hash);
  const right = readLink(after.hash);
  before.hash = after.hash = '';
  if (before.href !== after.href) return;
  for (const key of ['readPrompt', 'readFile', 'readFinal'] as const) {
    const from = left.get(key);
    const to = right.get(key);
    if (from === to) continue;
    left.delete(key);
    right.delete(key);
    if (left.toString() === right.toString()) return { key, from, to };
    return;
  }
}

/** Only values explicitly published by mounted views go into a link. Never serialize application state. */
function createRoute() {
  const values = new Map<symbol, [string, string]>();
  const blockers = new Set<symbol>();
  const readers = new Map<ReaderKey, (value: string | null) => boolean>();
  let url = location.href;
  let index = history.state?.studioIndex ?? 0;
  let tab = history.state?.studioTab;
  let returning = false;
  let queued = false;
  let first = true;
  const route = {
    params: readLink(location.hash),
    ready: false,
    active: false,
    values,
    blockers,
    readers,
    replaceReader: false,
    pending: new Set<symbol>(),
    publish() {
      if (queued) return;
      queued = true;
      // Child tabs and their enclosing panel change in the same commit.
      queueMicrotask(() => {
        queued = false;
        if (route.pending.size || !route.ready || !route.active || location.href !== url) return;
        const params = new URLSearchParams([...values.values()]);
        // Restoring a checkpoint remounts the project panel. Retain the
        // current versions selection without replaying unrelated dialogs.
        route.params = new URLSearchParams();
        if (params.get('projectTab') === 'versions') {
          for (const key of ['versions', 'versionDocument']) {
            const value = params.get(key);
            if (value) route.params.set(key, value);
          }
        }
        const next = new URL(url);
        next.hash = formatLink(params);
        if (!first && next.href === url) return;
        const change = readerChange(url, next.href);
        const replacing = first || (route.replaceReader && !!change);
        route.replaceReader = false;
        if (!replacing) index++;
        tab = history.state?.studioTab;
        const studioParent =
          first && next.href === url ? history.state?.studioParent : !replacing && change ? change.from : undefined;
        const state = { ...history.state, studioIndex: index, studioParent };
        if (replacing) history.replaceState(state, '', next);
        else history.pushState(state, '', next);
        first = false;
        url = next.href;
      });
    },
    navigate(replace: () => void) {
      if (!route.active) return;
      if (location.href === url) {
        returning = false;
        index = history.state?.studioIndex ?? index;
        return;
      }
      if (returning) return;
      // Entering a fragment manually creates a history entry without state.
      if (history.state?.studioIndex === undefined) {
        history.replaceState({ ...history.state, studioTab: tab, studioIndex: index + 1 }, '');
      }
      const change = readerChange(url, location.href);
      if (change && readers.get(change.key)?.(change.to)) {
        url = location.href;
        index = history.state.studioIndex;
        return;
      }
      if (blockers.size) {
        const delta = index - history.state?.studioIndex;
        if (Number.isSafeInteger(delta) && delta) {
          returning = true;
          history.go(delta);
        } else history.replaceState({ ...history.state, studioIndex: index }, '', url);
        toast.error('Finish the open edit or save your changes before navigating.');
        return;
      }
      route.active = false;
      replace();
    },
  };
  return route;
}
const Context = createContext<ReturnType<typeof createRoute> | null>(null);

export function StudioLinks({ children }: { children: ReactNode }) {
  const [{ route, key }, setEntry] = useState(() => ({ route: createRoute(), key: 0 }));
  useLayoutEffect(() => {
    route.active = true;
    const navigate = () => route.navigate(() => setEntry({ route: createRoute(), key: key + 1 }));
    window.addEventListener('popstate', navigate);
    window.addEventListener('hashchange', navigate);
    return () => {
      route.active = false;
      window.removeEventListener('popstate', navigate);
      window.removeEventListener('hashchange', navigate);
    };
  }, [route, key]);
  return (
    <Context.Provider key={key} value={route}>
      {children}
    </Context.Provider>
  );
}

export function useInitialLink(name: LinkKey) {
  const route = useContext(Context);
  return useState(() => route?.params.get(name) || undefined)[0];
}

export function useReaderLink(name: ReaderKey, value: string | undefined, restore: (value: string | null) => boolean) {
  const route = useContext(Context);
  useLinkParam(name, value);
  useLayoutEffect(() => {
    if (!route) return;
    route.readers.set(name, restore);
    return () => {
      route.readers.delete(name);
    };
  }, [route, name, restore]);
  return (parent: string | null) => {
    if (!route || !value) return false;
    // A pasted link has no parent in this tab. Shorten it without leaving
    // Studio or adding a duplicate entry that would trap browser Back.
    if (history.state?.studioParent === parent && readLink(location.hash).get(name) === value) {
      history.back();
      return true;
    }
    route.replaceReader = true;
    return false;
  };
}

export function useLinkParam(name: LinkKey, value: string | undefined) {
  const route = useContext(Context);
  useLayoutEffect(() => {
    if (!route || !value) return;
    const id = Symbol();
    route.values.set(id, [name, value]);
    route.publish();
    return () => {
      route.values.delete(id);
      route.publish();
    };
  }, [route, name, value]);
}

/**
 * Keep the original URL until the panel can validate its selection against loaded data.
 * Publishing defaults before then would add an intermediate entry on every Back.
 */
export function useLinkPending(pending: boolean) {
  const route = useContext(Context);
  useLayoutEffect(() => {
    if (!route || !pending) return;
    const id = Symbol();
    route.pending.add(id);
    return () => {
      route.pending.delete(id);
      route.publish();
    };
  }, [route, pending]);
}

export function useLinkGuard(blocked: boolean) {
  const route = useContext(Context);
  useLayoutEffect(() => {
    if (!route || !blocked) return;
    const id = Symbol();
    route.blockers.add(id);
    return () => {
      route.blockers.delete(id);
    };
  }, [route, blocked]);
}

export function useLinkReady(ready: boolean) {
  const route = useContext(Context);
  useLayoutEffect(() => {
    if (!route || !ready) return;
    route.ready = true;
    route.publish();
    return () => {
      route.ready = false;
    };
  }, [route, ready]);
}

export function useLinkEntry() {
  const route = useContext(Context);
  return useState(() => route?.params)[0];
}

export async function copyStudioLink() {
  const link = new URL(location.href);
  link.search = '';
  const params = readLink(location.hash);
  params.delete('menu');
  link.hash = formatLink(params);
  try {
    await navigator.clipboard.writeText(link.href);
    toast.success('Link copied');
  } catch {
    toast.error('Copy the link from the browser address bar.');
  }
}
