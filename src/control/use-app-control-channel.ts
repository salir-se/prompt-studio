/**
 * Control channel wiring (ADR-236; docs/remote-control.md): exposes the editor to CLI/MCP clients through
 * the app's REAL handlers — one source of truth. The command map is rebuilt every render into a ref (fresh
 * closures over live state); the CHANNEL connects once and resolves through the ref, so no reconnect churn.
 * The tab's state (ready, project, open document, view) is published to the gateway whenever it changes.
 * Silent without a server token (vitest) — see ws-control-channel.ts.
 */

import { ControlCommandError } from '@prompt-studio/control-protocol';
import { useEffect, useMemo, useRef } from 'react';
import { type AppCommandSurface, browserStateOf, buildAppCommands } from './app-commands';
import { projectReviews } from './editor-resource';
import { type ControlChannelHandle, connectWsControlChannel } from './ws-control-channel';

/**
 * Registers the App's live command surface on the control channel for the component's lifetime.
 * Pass a freshly built surface every render (it closes over live state) — the command map is
 * rebuilt into a ref here, and the once-connected channel resolves each incoming command through
 * that ref, so it always answers with current state and never reconnects.
 */
export function useAppControlChannel(surface: AppCommandSurface): () => void {
  const commandsRef = useRef<ReturnType<typeof buildAppCommands>>({} as ReturnType<typeof buildAppCommands>);
  commandsRef.current = buildAppCommands(surface);
  const restoring = useRef(surface.restoringDraft);
  restoring.current = surface.restoringDraft;
  const state = browserStateOf(surface);
  const stateRef = useRef(state);
  stateRef.current = state;
  const channelRef = useRef<ControlChannelHandle | null>(null);

  useEffect(() => {
    const channel = connectWsControlChannel(
      (command) => {
        if (!restoring.current?.()) return commandsRef.current[command];
        // An agent can send its next command immediately after openDocument,
        // before IndexedDB has told us whether this tab has unfinished work.
        const { projectId, documentId } = stateRef.current;
        return async (params) => {
          const deadline = Date.now() + 2000;
          while (restoring.current?.() && Date.now() < deadline) {
            await new Promise((resolve) => setTimeout(resolve, 16));
          }
          if (
            channelRef.current !== channel ||
            restoring.current?.() ||
            projectId !== stateRef.current.projectId ||
            documentId !== stateRef.current.documentId
          ) {
            throw new ControlCommandError(
              'not_ready',
              'Wait for Studio to restore the draft and recheck the active document.',
            );
          }
          return commandsRef.current[command](params);
        };
      },
      () => stateRef.current,
    );
    channelRef.current = channel;
    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, []);

  const { ready, projectId, projectName, documentId, view, unresolvedComments } = state;
  useEffect(() => {
    channelRef.current?.publishState({ ready, projectId, projectName, documentId, view, unresolvedComments });
  }, [ready, projectId, projectName, documentId, view, unresolvedComments]);

  const text = surface.editorDraft?.text ?? surface.loadedDocument?.text;
  const draft = surface.editorDraft?.dirty;
  const variant = surface.loadedDocument?.variantSymbol;
  useEffect(() => {
    channelRef.current?.publishResources(['document', 'sections']);
  }, [projectId, documentId, variant, text, draft]);

  const findings = surface.verification?.latest?.result;
  const freshness = surface.verification?.latest?.freshness;
  const semantic = JSON.stringify(surface.verification?.semantic.statusBySectionId);
  useEffect(() => {
    channelRef.current?.publishResources(['findings']);
  }, [projectId, documentId, variant, findings, freshness, semantic]);

  const { roots, loadedDocument, sections } = surface;
  const reviews = useMemo(
    () => JSON.stringify(projectReviews(roots, loadedDocument, sections?.tree)),
    [roots, loadedDocument, sections?.tree],
  );
  useEffect(() => {
    channelRef.current?.publishResources(['reviews']);
  }, [projectId, reviews]);

  const events = surface.editorEvents;
  useEffect(() => {
    channelRef.current?.publishResources(['events']);
  }, [events]);

  // A project switch replaces this channel. Clear readiness before acknowledging
  // the command so an immediate targets query cannot select the outgoing editor.
  return () => channelRef.current?.publishState({ ...stateRef.current, ready: false });
}
