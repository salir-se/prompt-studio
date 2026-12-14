import { readLink, formatLink, type LinkKey } from './link-schema';
import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';

/** Only values explicitly published by mounted views go into a link. Never serialize application state. */
function createRoute() {
  const values = new Map<symbol, [string, string]>();
  const blockers = new Set<symbol>();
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
        if (!first) index++;
        tab = history.state?.studioTab;
        const state = { ...history.state, studioIndex: index };
        if (first) history.replaceState(state, '', next);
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
