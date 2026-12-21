import { Markdown, type MarkdownProps } from '@prompt-studio/help-system';
import { createContext, useContext, type ComponentType, type ReactNode } from 'react';

export type { MarkdownProps as MarkdownWithMermaidProps } from '@prompt-studio/help-system';
export { MermaidDiagram, type MermaidDiagramProps, validateMermaidDiagram } from '@prompt-studio/markdown/diagram';

/** Hosts can resolve links in prompt previews without changing help or other Markdown surfaces. */
export const PromptLinkContext = createContext<NonNullable<MarkdownProps['components']>['a']>(undefined);

export function MarkdownWithMermaid({ components, ...props }: MarkdownProps) {
  const link = useContext(PromptLinkContext);
  return <Markdown {...props} components={link ? { ...components, a: link } : components} />;
}

type NavigationProps = { children: ReactNode; surface?: 'file' | 'final' };
export const MarkdownNavigationContext = createContext<ComponentType<NavigationProps> | null>(null);

/** Keep the host editor mounted while browsing links in its own reading area. */
export function MarkdownNavigation(props: NavigationProps) {
  const Navigation = useContext(MarkdownNavigationContext);
  return Navigation ? <Navigation {...props} /> : props.children;
}
