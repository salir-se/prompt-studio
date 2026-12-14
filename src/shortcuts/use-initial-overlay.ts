import { useLinkEntry } from '../hooks/studio-links';

/** A link may open one overlay. Never arm a destructive confirmation. */
export function useInitialOverlay() {
  const entry = useLinkEntry();
  if (!entry || entry.has('dialog')) return;
  const settings = entry.get('settings');
  const shortcuts = entry.get('shortcuts');
  const config = entry.get('config');
  const menu = entry.get('menu');
  if (settings === 'appearance' || settings === 'mcp' || settings === 'execution') {
    const workspace = typeof document !== 'undefined' && document.querySelector('meta[name="studio-workspace"]');
    return { kind: 'settings' as const, tab: workspace ? settings : 'appearance' };
  }
  if (shortcuts === 'guide') return { kind: 'guide' as const };
  if (config === 'list' || config === 'create' || config === 'rename' || config === 'duplicate')
    return { kind: 'config' as const, action: config };
  if (menu === 'help' || menu === 'file' || menu === 'more') return { kind: 'menu' as const, menu };
}
