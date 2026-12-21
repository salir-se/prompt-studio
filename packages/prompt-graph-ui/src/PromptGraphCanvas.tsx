import {
  Background,
  ControlButton,
  Controls,
  type Edge,
  type NodeMouseHandler,
  ReactFlow,
  type ReactFlowInstance,
  ReactFlowProvider,
  type Viewport,
} from '@xyflow/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
/**
 * PromptGraphCanvas — renders a source-owned `PromptGraphModel` (ADR-200).
 *
 * The canvas and its flow adapter own `@xyflow/react` imports;
 * that isolation is deliberate (see `@prompt-studio/prompts/src/tree/types.ts`'s
 * module doc on why the graph projection itself must stay framework-free).
 * Never import `@xyflow/react` from outside this package.
 *
 * Automatic layout and manual positions belong to this view. No data
 * fetching, no filesystem access, and no import of
 * `@prompt-studio/skills`, so this component can never load protected skill content.
 *
 * `'section'` nodes render the existing `FragmentNode` leaf, passed
 * title/delimiter/depth/text/variables/toolMentions straight from the
 * node's `PromptTreeNode` payload. `'root'`/`'variable'`/`'tool'` nodes render
 * the `LabelChip` leaf instead, using the same kind-based colour vocabulary as
 * `FragmentNode`'s chips (variable = violet, tool = sky) so the canvas reads
 * as one system.
 *
 * Dragging arranges the current view; explicit host actions own source edits.
 * Connections remain non-interactive.
 *
 * Section headers drag; selected expanded sections retain resize handles.
 * Fixed node footprints feed automatic layout and label clearance. An empty
 * model renders a centered message rather than a bare pane.
 */
import type { OpenSectionVerification, SectionVerificationCoverage } from './VerificationCoverage';
import {
  ChevronsDownIcon,
  ChevronsUpIcon,
  CONTROLS_THEME_STYLE,
  NODE_TYPES,
  type PromptFlowNode,
  toFlowEdge,
  toFlowNode,
} from './flow-adapter';
import '@xyflow/react/dist/style.css';
import type { PromptGraphModel, PromptVerificationState } from '@prompt-studio/prompts';
import type { FragmentNodeProps } from './FragmentNode';
import { LabelledEdge } from './LabelledEdge';
import { closestFacingHandles } from './facing-handles';
import { layoutGraph, referenceLabelCenter } from './layout';
import { groupTools, TOOL_GROUP_ID } from './group-tools';
import { groupFiles } from './group-files';
import { selectionPath } from './selection-path';
import { useCanvasLayout } from './use-canvas-layout';
import { radialLayout } from './radial-layout';
import { GraphLayoutControl } from './graph-layout-control';
import { type GraphLayout, type GraphSession, useGraphSession } from './use-graph-session';
import { writeSession } from './session-store';

const EDGE_TYPES = { labelled: LabelledEdge };

export interface PromptGraphCanvasProps {
  model: PromptGraphModel;
  fileResolutions?: ReadonlyMap<string, { state: string; path?: string }>;
  /** A stable tab, project and document key, supplied only for a visible graph. */
  graphSessionKey?: string;
  selectedNodeId?: string;
  onSelectNode?: (nodeId: string) => void;
  /** Explicit click or Enter, including on an already selected tool. Selection changes alone never dismiss a drawer. */
  onInspectTool?: (nodeId: string) => void;
  /**
   * Requests that a host open an edit affordance for a section node. Wired straight from
   * `FragmentNode`'s `onEditRequest` (via the `'section'` node type below) through to this prop with
   * the node's id — this canvas never owns a dialog itself (see `FragmentNode`'s doc comment).
   * Omitted (the default) renders no edit button on any card, so every existing caller is unaffected.
   */
  onEditNode?: (nodeId: string) => void;
  /**
   * Per-node verification readout (ADR-202 Stage D), keyed by graph node id — the studio computes
   * `{ state, findingCount }` per node and this canvas forwards each entry straight into that node's
   * `FragmentNode` `verification` prop (border treatment + finding-count chip; see that prop's doc).
   * A node id absent from the record gets NO `verification` prop at all — same "absent means
   * untouched" contract as `collapsedByNodeId`. Section nodes only: `'root'`/`'variable'`/`'tool'`
   * label chips are not sections and never receive an entry's treatment, even if one is keyed by
   * their id. Omitted (the default) renders no verification treatment on any card.
   */
  verificationByNodeId?: Readonly<Record<string, { state: PromptVerificationState; findingCount: number }>>;
  /** Applied, unresolved comments keyed by parsed section ID. */
  openCommentsBySection?: ReadonlyMap<string, number>;
  coverageByNodeId?: Readonly<Record<string, SectionVerificationCoverage>>;
  onOpenVerification?: OpenSectionVerification;
  /**
   * Structure-action requests (ADR-202 §3: the HOST implements each as a text edit and re-parses;
   * this canvas only forwards them into the selected section card's action row — see
   * `FragmentNodeProps.sectionActions`). Each is optional and independently gates its own button.
   * All receive the SECTION graph node id (`section:<treeNodeId>`).
   */
  onAddSiblingSection?: (nodeId: string) => void;
  onAddChildSection?: (nodeId: string) => void;
  onRemoveSection?: (nodeId: string) => void;
  onMoveSection?: (nodeId: string, direction: 'up' | 'down') => void;
}

/**
 * INITIAL-VIEWPORT CROP FIX — screenshot-verified defect: on a tall graph (many stacked section
 * rows — see `layout.ts`'s `LAYOUT_ROW_HEIGHT` column stacking), the first `fitView` render cropped
 * the top card row, which sat half above the visible frame.
 *
 * ROOT CAUSE, traced through xyflow's actual shipped source (`@xyflow/system`'s
 * `fitViewport`/`getViewportForBounds` in `dist/esm/index.mjs`), not a repeat guess: `<ReactFlow>`'s
 * own `minZoom` prop DEFAULTS TO `0.5` when unset, and `fitViewport` clamps the zoom it computes to
 * fit the graph's full bounding box into `clamp(requiredZoom, minZoom, maxZoom)` — it does NOT let
 * the fit zoom out below that floor. Measured directly against the real `RealScoutPrompt` model
 * (`PromptGraphCanvas.stories.tsx`), the laid-out bounding box is ~1460x2116px; fitting that into a
 * typical ~700-900px-tall canvas requires a zoom of roughly 0.26-0.34 — well BELOW the default 0.5
 * floor. `getViewportForBounds` clamps the zoom UP to 0.5 (more zoomed-in than the content actually
 * needs) and then centers the viewport on the bounding box's center at that clamped zoom, so both the
 * top and bottom edges of the now-too-large content overflow the frame equally — the crop is a direct
 * consequence of the clamp, not a centering bug.
 *
 * FIX: lower the canvas's own `minZoom` floor (below, `CANVAS_MIN_ZOOM`) far enough that even a much
 * taller future prompt still computes a fit zoom above the floor, so `fitView` is never forced to
 * clamp up. This is a single `<ReactFlow minZoom>` change (not a `fitViewOptions.minZoom` override)
 * so the INTERACTIVE zoom-out floor a user can reach by scrolling/pinching stays consistent with the
 * initial fitted zoom — overriding only `fitViewOptions.minZoom` would leave the interactive floor at
 * 0.5, which sits ABOVE the fitted zoom and would snap-correct jarringly on the user's very first
 * zoom gesture (`@xyflow/system`'s scale-extent clamp applies to the resulting zoom regardless of the
 * current value, not just to the requested delta).
 *
 * `fitViewOptions.padding` is passed explicitly (rather than left to xyflow's own `0.1` default) so
 * the fixed floor above has a LITTLE extra breathing room on every edge, not just enough to exactly
 * touch the frame.
 */
const CANVAS_MIN_ZOOM = 0.05;
const CANVAS_MAX_ZOOM = 2;
const FIT_VIEW_OPTIONS = { padding: 0.15 } as const;

export function PromptGraphCanvas(props: PromptGraphCanvasProps): React.JSX.Element {
  const key = props.graphSessionKey && props.model.nodes.length ? 'graph:' + props.graphSessionKey : undefined;
  const session = useGraphSession(key, props.model);
  if (!session) return <div role="status">Restoring graph…</div>;
  return <Canvas key={key} {...props} initial={session} graphSessionKey={key} />;
}

function Canvas(props: PromptGraphCanvasProps & { initial: GraphSession }) {
  const {
    initial,
    graphSessionKey,
    model: sourceModel,
    fileResolutions,
    selectedNodeId: sourceSelection,
    onSelectNode,
    onInspectTool,
    onEditNode,
    verificationByNodeId,
    openCommentsBySection,
    coverageByNodeId,
    onOpenVerification,
    onAddSiblingSection,
    onAddChildSection,
    onRemoveSection,
    onMoveSection,
  } = props;
  const [mode, setMode] = useState<GraphLayout>(initial.layout ?? 'columns');
  const radial = mode === 'radial';
  const [toolsGrouped, setToolsGrouped] = useState(initial.toolsGrouped ?? false);
  const [expandedFileGroups, setExpandedFileGroups] = useState(initial.expandedFileGroups);
  const toolModel = useMemo(() => (toolsGrouped ? groupTools(sourceModel) : sourceModel), [toolsGrouped, sourceModel]);
  const { model, groups, groupByMember } = useMemo(
    () => groupFiles(toolModel, expandedFileGroups, fileResolutions),
    [toolModel, expandedFileGroups, fileResolutions],
  );
  const showingTools = toolModel !== sourceModel;
  const selectedNodeId =
    showingTools && sourceSelection?.startsWith('tool:')
      ? TOOL_GROUP_ID
      : sourceSelection && (groupByMember.get(sourceSelection) ?? sourceSelection);
  const compactReferences = expandedFileGroups !== undefined && sourceModel.nodes.some((node) => node.kind === 'file');
  const controlledSelection = Object.hasOwn(props, 'selectedNodeId');
  // Ancestor-path highlight (left-to-right selection readout): `selectionPath` (pure, no React/xyflow
  // — see its own module doc) walks `selectedNodeId`'s ancestry back to the root(s) it descends from.
  // Recomputed only when `model`/`selectedNodeId` actually change, then consulted below by both the
  // `nodes` memo (`onPath` per node, `toFlowNode`) and the `edges` memo (`toFlowEdge`) so neither
  // recomputes the walk itself. `selectedNodeId === undefined` yields empty sets (`selectionPath`'s
  // own contract), which both memos already treat as "no highlight at all" — the same as before this
  // feature existed.
  const container = useRef<HTMLDivElement>(null);
  const layoutTrigger = useRef<HTMLButtonElement>(null);
  const flow = useRef<ReactFlowInstance<PromptFlowNode> | null>(null);
  const fitGraph = useCallback(() => {
    const instance = flow.current;
    const canvas = container.current;
    if (!instance || !canvas) return;
    if (!radial) {
      void instance.fitView(FIT_VIEW_OPTIONS);
      return;
    }
    const bounds = instance.getNodesBounds(instance.getNodes());
    if (!bounds.width || !bounds.height || !canvas.clientWidth || !canvas.clientHeight) return;
    // Reserve the left control rail and the top row for hints.
    const left = 52;
    const top = 64;
    const zoom = Math.max(
      CANVAS_MIN_ZOOM,
      Math.min(
        CANVAS_MAX_ZOOM,
        (canvas.clientWidth - left - 24) / bounds.width,
        (canvas.clientHeight - top - 28) / bounds.height,
      ),
    );
    void instance.setViewport({ x: left - bounds.x * zoom, y: top - bounds.y * zoom, zoom });
  }, [radial]);
  // Refit only when switching projections. Preserve a restored or manually adjusted viewport.
  const projection = `${showingTools}:${compactReferences}:${groups.size}`;
  const previousProjection = useRef(projection);
  useEffect(() => {
    if (previousProjection.current === projection) return;
    previousProjection.current = projection;
    const frame = requestAnimationFrame(fitGraph);
    return () => cancelAnimationFrame(frame);
  }, [projection, fitGraph]);
  const [edgeLabelWidths, setEdgeLabelWidths] = useState<ReadonlyMap<string, number>>(new Map());
  const onLabelWidth = useCallback((id: string, width: number) => {
    setEdgeLabelWidths((previous) => (previous.get(id) === width ? previous : new Map(previous).set(id, width)));
  }, []);
  const viewports = useRef<Record<GraphLayout, Viewport | undefined>>({
    columns: initial.viewport,
    radial: initial.radial?.viewport,
  });
  const viewport = viewports.current[mode];
  const [arranging, setArranging] = useState(false);
  const [resizedNodes, setResizedNodes] = useState(initial.resized);
  const nodeMeasurements = useMemo(
    () => ({
      nodeWidths: new Map([...resizedNodes].map(([id, size]) => [id, size.width])),
      nodeHeights: new Map([...resizedNodes].map(([id, size]) => [id, size.height])),
    }),
    [resizedNodes],
  );
  const hasNodes = model.nodes.length > 0;
  useEffect(() => {
    const canvas = container.current;
    if (!hasNodes || !canvas) return;
    // Opening the inspector narrows the canvas. Keep the user's scale and pan
    // only as far as necessary to reveal a selection clipped by the new edge.
    let width = canvas.clientWidth;
    const resize = new ResizeObserver(() => {
      const previousWidth = width;
      width = canvas.clientWidth;
      const instance = flow.current;
      if (!instance || !width || width >= previousWidth) return;
      const selected = canvas.querySelector('.react-flow__node.selected');
      if (!selected) return;
      const bounds = selected.getBoundingClientRect();
      const frame = canvas.getBoundingClientRect();
      if (bounds.right <= frame.right || bounds.left >= frame.left + previousWidth) return;
      const margin = 12;
      const shift = Math.min(bounds.right - frame.right + margin, bounds.left - frame.left - margin);
      if (shift <= 0) return;
      const current = instance.getViewport();
      void instance.setViewport({ ...current, x: current.x - shift });
    });
    resize.observe(canvas);
    return () => resize.disconnect();
  }, [hasNodes]);
  const selectionHighlight = useMemo(() => selectionPath(model, selectedNodeId), [model, selectedNodeId]);

  // Collapse changes automatic spacing and the bounds used by native edge handles.
  // Bulk actions replace the map, so later per-card toggles always flip the current state.
  const [collapsedByNodeId, setCollapsedByNodeId] = useState(initial.collapsed);

  const handleToggleCollapse = useCallback((nodeId: string) => {
    setCollapsedByNodeId((prev) => {
      const next = new Map(prev);
      next.set(nodeId, !(prev.get(nodeId) ?? false));
      return next;
    });
  }, []);

  const handleCollapseAll = useCallback(() => {
    setToolsGrouped(true);
    setExpandedFileGroups(new Set());
    const sectionNodeIds = model.nodes.filter((node) => node.kind === 'section').map((node) => node.id);
    setCollapsedByNodeId(new Map(sectionNodeIds.map((nodeId) => [nodeId, true])));
  }, [model]);

  const handleExpandAll = useCallback(() => {
    setToolsGrouped(false);
    setExpandedFileGroups(undefined);
    setCollapsedByNodeId(new Map());
  }, []);

  // The collapsed set `layoutGraph` compacts around (see its `collapsedNodeIds` doc). Derived as its
  // own memo (ids whose map entry is `true`, not just present — a chevron toggled twice leaves a
  // `false` entry behind) so `positions` only recomputes when collapse state actually changes.
  const collapsedNodeIds = useMemo(() => {
    const ids = new Set<string>();
    for (const [nodeId, collapsed] of collapsedByNodeId) {
      if (collapsed) {
        ids.add(nodeId);
      }
    }
    return ids;
  }, [collapsedByNodeId]);

  const automaticPositions = useMemo(
    () =>
      radial
        ? radialLayout(model, collapsedNodeIds, nodeMeasurements)
        : layoutGraph(model, collapsedNodeIds, { ...nodeMeasurements, edgeLabelWidths, compactReferences }),
    [radial, model, collapsedNodeIds, nodeMeasurements, edgeLabelWidths, compactReferences],
  );
  // Hidden tools and files still own their manual positions.
  const layout = useCanvasLayout(sourceModel, automaticPositions, initial, mode);
  // Programmatic zoom updates the visible transform before React can commit a
  // second render. Enqueue the snapshot from the gesture itself for immediate reloads.
  const saveGraph = useCallback(() => {
    if (!graphSessionKey || arranging || !container.current?.clientWidth) return;
    void writeSession(graphSessionKey, {
      viewport: viewports.current.columns,
      positions: layout.columns,
      ...(radial && { layout: mode }),
      ...((radial || viewports.current.radial || layout.radial.size) && {
        radial: { positions: layout.radial, viewport: viewports.current.radial },
      }),
      resized: resizedNodes,
      collapsed: collapsedByNodeId,
      ...(toolsGrouped && { toolsGrouped }),
      ...(expandedFileGroups && { expandedFileGroups }),
    } satisfies GraphSession);
  }, [
    graphSessionKey,
    arranging,
    layout.columns,
    layout.radial,
    mode,
    radial,
    resizedNodes,
    collapsedByNodeId,
    toolsGrouped,
    expandedFileGroups,
  ]);
  useEffect(saveGraph, [saveGraph]);
  const positions = layout.positions;
  const labelX = radial ? undefined : referenceLabelCenter(model, automaticPositions, nodeMeasurements.nodeWidths);

  const sectionAnchorById = useMemo(() => {
    const ids = model.nodes.filter((node) => node.kind === 'section').map((node) => node.id);
    if (ids.length === 1 && ids[0]) return new Map([[ids[0], 'both' as const]]);
    const anchors = new Map<string, 'opening' | 'closing'>();
    if (ids[0]) anchors.set(ids[0], 'opening');
    if (ids.at(-1)) anchors.set(ids.at(-1) as string, 'closing');
    return anchors;
  }, [model]);

  // One bound action object per section node, only when the host provided ANY structure callback —
  // `undefined` otherwise so `FragmentNode` renders no action row (see its `sectionActions` doc).
  const sectionActionsFor = useCallback(
    (nodeId: string): FragmentNodeProps['sectionActions'] => {
      if (!onAddSiblingSection && !onAddChildSection && !onRemoveSection && !onMoveSection) return undefined;
      return {
        onAddSiblingSection: onAddSiblingSection ? () => onAddSiblingSection(nodeId) : undefined,
        onAddChildSection: onAddChildSection ? () => onAddChildSection(nodeId) : undefined,
        onRemoveSection: onRemoveSection ? () => onRemoveSection(nodeId) : undefined,
        onMoveUp: onMoveSection ? () => onMoveSection(nodeId, 'up') : undefined,
        onMoveDown: onMoveSection ? () => onMoveSection(nodeId, 'down') : undefined,
      };
    },
    [onAddSiblingSection, onAddChildSection, onRemoveSection, onMoveSection],
  );

  const nodes = useMemo<PromptFlowNode[]>(
    () =>
      model.nodes.map((node) => {
        const flowNode = toFlowNode(
          node,
          positions.get(node.id) ?? { x: 0, y: 0 },
          controlledSelection ? selectedNodeId : layout.selected.has(node.id) ? node.id : undefined,
          selectionHighlight.nodeIds,
          sectionAnchorById.get(node.id),
          collapsedByNodeId,
          handleToggleCollapse,
          onEditNode,
          verificationByNodeId,
          sectionActionsFor,
          coverageByNodeId,
          onOpenVerification,
          openCommentsBySection,
        );
        if (radial && node.kind === 'root') return { ...flowNode, draggable: false };
        const group = groups.get(node.id);
        if (group && flowNode.type === 'label') flowNode.data.fileGroup = group;
        if (node.id === TOOL_GROUP_ID || group)
          return {
            ...flowNode,
            draggable: false,
            selectable: false,
            focusable: true,
            ariaRole: 'button' as const,
            ariaLabel: group
              ? [`Expand ${node.label}`, group.state, ...group.paths].filter(Boolean).join(', ')
              : node.label,
            className: 'cursor-pointer',
          };
        const resized = resizedNodes.get(node.id);
        const sized = resized
          ? {
              ...flowNode,
              width: resized.width,
              height: collapsedByNodeId.get(node.id) ? flowNode.height : resized.height,
            }
          : flowNode;
        return sized;
      }),
    [
      model,
      radial,
      groups,
      positions,
      selectedNodeId,
      selectionHighlight,
      sectionAnchorById,
      collapsedByNodeId,
      handleToggleCollapse,
      onEditNode,
      verificationByNodeId,
      sectionActionsFor,
      coverageByNodeId,
      onOpenVerification,
      openCommentsBySection,
      resizedNodes,
      controlledSelection,
      layout.selected,
    ],
  );

  const hasSelection = selectedNodeId !== undefined;
  const boundsById = useMemo(
    () =>
      new Map(nodes.map((node) => [node.id, { ...node.position, width: node.width ?? 0, height: node.height ?? 0 }])),
    [nodes],
  );
  const nodeBounds = useMemo(() => [...boundsById.values()], [boundsById]);
  const edges = useMemo<Edge[]>(
    () =>
      model.edges.map((edge) => {
        const source = boundsById.get(edge.source);
        const target = boundsById.get(edge.target);
        return {
          ...toFlowEdge(edge, selectionHighlight.edgeIds.has(edge.id), hasSelection),
          ...(source && target ? closestFacingHandles(source, target) : {}),
          data: {
            labelX: layout.moved ? undefined : labelX,
            compact: radial || layout.moved,
            curved: radial,
            onLabelWidth: radial ? undefined : onLabelWidth,
            nodeBounds,
          },
        };
      }),
    [model, selectionHighlight, hasSelection, labelX, onLabelWidth, nodeBounds, boundsById, layout.moved, radial],
  );

  function expandFiles(id: string, focus = false) {
    const group = groups.get(id);
    if (!group) return;
    setExpandedFileGroups((previous) => new Set(previous).add(id));
    if (focus) {
      const target =
        sourceSelection && group.memberIds.includes(sourceSelection) ? sourceSelection : group.memberIds[0];
      requestAnimationFrame(() =>
        container.current?.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(target)}"]`)?.focus(),
      );
    }
  }

  const handleNodeClick: NodeMouseHandler<PromptFlowNode> = (_event, node) => {
    if (node.id === TOOL_GROUP_ID) return setToolsGrouped(false);
    if (groups.has(node.id)) return expandFiles(node.id);
    if (node.type === 'label' && node.data.kind === 'tool' && onInspectTool) return onInspectTool(node.id);
    onSelectNode?.(node.id);
    if (node.type === 'label' && node.data.kind === 'file') onEditNode?.(node.id);
  };

  // Double-clicking a section card toggles its collapse state — the same flip as the card's own
  // chevron, just with a bigger hit target (the whole card). Double-clicking the ROOT chip opens
  // the host's edit affordance for the whole prompt document (the studio's full-markdown editor —
  // ADR-202 §3's "root is a markdown editor from which the sections are extracted"). Variable/tool
  // chips have neither a collapsed form nor an editable document, so a double-click on one is
  // ignored. Pairs with `zoomOnDoubleClick={false}` on `<ReactFlow>` below: xyflow's default
  // double-click zoom would fire on the SAME gesture (its d3-zoom listener sits on the pane
  // wrapper the node event bubbles through), making every toggle also lurch the viewport a zoom
  // step.
  const handleNodeDoubleClick: NodeMouseHandler<PromptFlowNode> = (_event, node) => {
    if (groups.has(node.id)) return;
    if (node.type === 'section') {
      handleToggleCollapse(node.id);
    } else if (node.type === 'label' && (node.data.kind === 'root' || node.data.kind === 'file')) {
      onEditNode?.(node.id);
    }
  };

  if (model.nodes.length === 0) {
    return (
      <div className="h-full w-full" data-testid="prompt-graph-canvas">
        <div
          className="flex h-full w-full items-center justify-center text-sm text-muted-foreground"
          data-testid="prompt-graph-empty-state"
        >
          No prompt sections to display.
        </div>
      </div>
    );
  }

  return (
    <div
      ref={container}
      onKeyDownCapture={(event) => {
        if (!(event.target instanceof Element) || !event.target.matches('.react-flow__node')) return;
        const id = event.target.getAttribute('data-id');
        if (event.key !== 'Enter' && !(event.key === ' ' && id && (id === TOOL_GROUP_ID || groups.has(id)))) return;
        const node = model.nodes.find((node) => node.id === id);
        if (!node) return;
        event.preventDefault();
        event.stopPropagation();
        if (id === TOOL_GROUP_ID) return setToolsGrouped(false);
        if (groups.has(node.id)) return expandFiles(node.id, true);
        if (node.kind === 'tool' && onInspectTool) return onInspectTool(node.id);
        onSelectNode?.(node.id);
        if (node.kind === 'file') onEditNode?.(node.id);
      }}
      className="relative h-full w-full"
      data-testid="prompt-graph-canvas"
      style={CONTROLS_THEME_STYLE}
    >
      <ReactFlowProvider key={mode}>
        <ReactFlow
          onViewportChange={({ zoom }) => container.current?.toggleAttribute('data-zoomed-out', zoom < 1)}
          onInit={(instance) => {
            flow.current = instance;
            if (radial && !viewport) fitGraph();
            container.current?.toggleAttribute('data-zoomed-out', instance.getZoom() < 1);
          }}
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          onNodeClick={handleNodeClick}
          onNodesChange={(changes) => {
            if (graphSessionKey)
              setArranging(
                changes.some(
                  (change) =>
                    (change.type === 'position' && change.dragging) ||
                    (change.type === 'dimensions' && change.resizing),
                ),
              );
            for (const change of changes) {
              if (change.type === 'position' && change.position) layout.move(change.id, change.position);
              if (change.type === 'select') {
                if (!controlledSelection) layout.select(change.id, change.selected);
                if (change.selected) onSelectNode?.(change.id);
              }
              if (change.type === 'dimensions' && change.resizing !== undefined && change.dimensions) {
                const dimensions = change.dimensions;
                setResizedNodes((previous) => {
                  const existing = previous.get(change.id);
                  return existing?.width === dimensions.width && existing.height === dimensions.height
                    ? previous
                    : new Map(previous).set(change.id, dimensions);
                });
              }
            }
          }}
          onNodeDoubleClick={handleNodeDoubleClick}
          zoomOnDoubleClick={false}
          selectNodesOnDrag={false}
          nodesConnectable={false}
          elementsSelectable
          minZoom={CANVAS_MIN_ZOOM}
          maxZoom={CANVAS_MAX_ZOOM}
          defaultViewport={viewport}
          onMove={(event, next) => {
            viewports.current[mode] = next;
            if (!event) saveGraph();
          }}
          onMoveEnd={
            graphSessionKey
              ? (event) => {
                  // The end event can arrive late. Persist the latest transform, never a previous gesture.
                  if (event) saveGraph();
                }
              : undefined
          }
          fitView={!radial && !viewport}
          fitViewOptions={FIT_VIEW_OPTIONS}
        >
          <Background />
          <Controls showInteractive={false} showFitView={!radial}>
            {radial && (
              <ControlButton
                className="react-flow__controls-fitview"
                onClick={fitGraph}
                title="Fit view"
                aria-label="Fit view"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15" />
                </svg>
              </ControlButton>
            )}
            <GraphLayoutControl
              triggerRef={layoutTrigger}
              mode={mode}
              moved={layout.moved}
              onArrange={layout.arrange}
              onChange={(next) => {
                viewports.current[mode] = flow.current?.getViewport() ?? viewports.current[mode];
                setMode(next);
              }}
            />
            <ControlButton onClick={handleCollapseAll} title="Collapse all sections" aria-label="Collapse all sections">
              <ChevronsUpIcon />
            </ControlButton>
            <ControlButton onClick={handleExpandAll} title="Expand all sections" aria-label="Expand all sections">
              <ChevronsDownIcon />
            </ControlButton>
          </Controls>
        </ReactFlow>
      </ReactFlowProvider>
    </div>
  );
}
