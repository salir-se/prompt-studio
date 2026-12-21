import type { DiagramRenderer } from './diagram-renderer';

// Isolated SVG images inherit color-scheme but cannot read Studio's CSS variables.
// Mirror the Atelier tokens for each scheme and let the host supply the canvas.
const studioTheme = [
  'color-scheme:light dark',
  '--pele-bg:light-dark(#fdfdfd,#242424)',
  '--pele-fg:light-dark(#292929,#ededed)',
  '--pele-muted:light-dark(#606060,#b9b9b9)',
  '--pele-surface:light-dark(#fdfdfd,#303030)',
  '--pele-surface-alt:light-dark(#e8e8e8,#3a3a3a)',
  '--pele-line:light-dark(#606060,#b9b9b9)',
  '--pele-border:light-dark(#7d7d7d,#8c8c8c)',
  '--pele-accent:light-dark(#282828,#cccccc)',
  '--pele-radius:8px',
  '--pele-font:system-ui,sans-serif',
].join(';');

export const peleRenderer: DiagramRenderer = async (source) => {
  const { renderAsync } = await import('pele/lazy');
  const { svg } = await renderAsync(source, { links: false, images: false, now: 0 });
  return svg.replace(/^(<svg\b[^>]*\bstyle=")/, '$1' + studioTheme + ';');
};
