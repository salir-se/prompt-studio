import { FocusScope } from '@radix-ui/react-focus-scope';
import { PromptGraphCanvas, type PromptGraphCanvasProps } from '@prompt-studio/prompt-graph-ui';
import type { PromptAnnotation, PromptGraphNode } from '@prompt-studio/prompts';
import type { ReactNode } from 'react';
import type { CatalogRoot } from '../catalog/root-catalog';
import { useMediaQuery } from '../hooks/use-media-query';
import type { ProjectTool } from '../prompt-repo/project-definitions';
import { GraphBackHeader } from './GraphBackHeader';
import { WorkspaceSplit } from './WorkspaceSplit';
import { Inspector } from './Inspector';
import { BADGE_OUTLINE_CLASSES, cn } from './ui-classes';

export function GraphWorkspace({
  notesBySection,
  selectedNode,
  selectedRoot,
  projectTools,
  onDesignSection,
  fileEditor,
  fileDetails,
  onCloseInspector,
  inspectorHidden,
  ...canvas
}: PromptGraphCanvasProps & {
  fileEditor?: ReactNode;
  fileDetails?: ReactNode;
  notesBySection?: ReadonlyMap<string, readonly PromptAnnotation[]>;
  selectedNode?: PromptGraphNode;
  selectedRoot?: CatalogRoot;
  projectTools?: readonly ProjectTool[];
  onDesignSection?: (nodeId: string) => void;
  onCloseInspector?: () => void;
  inspectorHidden?: boolean;
}) {
  const narrow = useMediaQuery('(max-width: 767px)');
  const detailsOpen = !inspectorHidden && !!(selectedNode || fileEditor);
  const modalProps = narrow ? { role: 'dialog' as const, 'aria-modal': true as const } : {};
  function closeInspector() {
    onCloseInspector?.();
    const id = selectedNode?.id;
    if (id)
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(id)}"]`)?.focus(),
      );
  }
  const inspector = detailsOpen && (
    <FocusScope
      asChild
      trapped={narrow}
      loop={narrow}
      onMountAutoFocus={(event) => {
        if (!narrow) event.preventDefault();
      }}
      onUnmountAutoFocus={(event) => event.preventDefault()}
    >
      <aside
        {...modalProps}
        aria-label="Graph details"
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.defaultPrevented || fileEditor || !onCloseInspector) return;
          if (event.target instanceof Element && event.target.closest('[role="menu"], [data-slot="dialog-content"]'))
            return;
          event.preventDefault();
          event.stopPropagation();
          closeInspector();
        }}
        className="relative h-full w-full overflow-x-hidden overflow-y-auto bg-card"
        data-testid="prompt-studio-inspector"
      >
        {fileEditor ?? (
          <>
            <GraphBackHeader onBack={onCloseInspector && closeInspector}>
              <span className={cn(BADGE_OUTLINE_CLASSES, 'font-mono uppercase')}>{selectedNode?.kind}</span>
            </GraphBackHeader>
            <Inspector
              notes={selectedNode?.data.kind === 'section' ? notesBySection?.get(selectedNode.data.node.id) : undefined}
              node={selectedNode}
              model={canvas.model}
              projectTools={projectTools}
              selectedRoot={selectedRoot}
              onEditSection={(id) => canvas.onEditNode?.(id)}
              onDesignSection={onDesignSection}
            />
            {fileDetails}
          </>
        )}
      </aside>
    </FocusScope>
  );
  return (
    <WorkspaceSplit name="graph" panel={inspector} modal={narrow && detailsOpen}>
      <div
        className="studio-graph-area @container relative h-full min-w-0 max-xl:absolute max-xl:inset-0"
        inert={narrow && detailsOpen}
      >
        {canvas.model.nodes.length > 0 && (
          <p className="studio-graph-help pointer-events-none absolute top-3 left-3 z-10 max-w-[calc(100%-1.5rem)] rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
            <span className="hidden @min-[460px]:inline">Drag a node header to arrange. </span>Select to inspect.{' '}
            <span className="hidden @min-[680px]:inline">Arrow keys move a selected node.</span>
          </p>
        )}
        <PromptGraphCanvas {...canvas} />
      </div>
    </WorkspaceSplit>
  );
}
