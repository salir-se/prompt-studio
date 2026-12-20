import { useEffect, useRef, useState } from 'react';
import { Button } from '@prompt-studio/ui/button';
import { Copy } from '@prompt-studio/ui/icons';
import type { ClaudeStartup } from '../prompt-repo/claude-startup';
import { StudioRequestError } from '../prompt-repo/prompt-repo-client';

const actions = {
  discovery: 'Check startup instructions',
  preview: 'Preview file',
  import: 'Import as project',
};

export function StartupError({
  error,
  action,
  plan,
}: {
  error: Error;
  action: keyof typeof actions;
  plan?: ClaudeStartup;
}) {
  const [copied, setCopied] = useState<'done' | 'manual'>();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);
  const request = error instanceof StudioRequestError ? error : undefined;
  const denied = request?.code === 'origin_denied';
  const address = window.location.origin;
  const status = request ? `HTTP ${request.status}` : 'No HTTP status';
  const advice = denied
    ? 'Open the address printed by the Studio server. If you use port forwarding, ask the operator to add this trusted browser address to STUDIO_ALLOWED_ORIGINS, restart Studio and reload the tab.'
    : request?.status === 409
      ? 'Reopen the project and check the latest startup sequence before trying again.'
      : 'Check your Studio connection and reopen the startup sequence. If the problem persists, share the error details.';
  // Build a report from known fields only. Server messages can include private paths or file names.
  const details = [
    `Prompt Studio · Claude Code startup · ${actions[action]}`,
    action === 'import' ? 'POST /__studio/prompt-repo/import-startup' : 'GET /__studio/prompt-repo/claude-startup',
    denied ? `${status} · origin_denied · Browser address not allowed` : status,
    `Browser address: ${address}`,
    ...(plan
      ? [
          `Launch folder: ${plan.folder ? 'nested' : 'project root'}`,
          `Startup instructions: ${plan.startup.length}. Other files: ${plan.later.length}.`,
        ]
      : []),
    `Steps: View startup sequence → ${actions[action]}`,
    advice,
  ].join('\n');
  async function copy() {
    try {
      await navigator.clipboard.writeText(details);
      setCopied('done');
    } catch {
      setCopied('manual');
    }
  }
  return (
    <div
      ref={panel}
      className="space-y-2 rounded-xl border border-destructive/40 bg-card p-4 text-sm [overflow-wrap:anywhere]"
    >
      <div role="alert" className="space-y-1">
        <p className="font-semibold text-destructive">
          {actions[action]} failed{request && ` (${status})`}
        </p>
        <p>
          {denied ? (
            <>
              Studio blocked the request from <code>{address}</code>. This browser address isn’t on the server’s allowed
              list.
            </>
          ) : (
            error.message
          )}
        </p>
        <p className="text-muted-foreground">{advice}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => void copy()}>
          <Copy aria-hidden="true" className="size-4" /> Copy error details
        </Button>
        <span role="status" className="text-xs text-muted-foreground">
          {copied === 'manual'
            ? 'Select the details below and copy them manually.'
            : copied === 'done'
              ? 'Copied.'
              : 'Excludes paths and file contents.'}
        </span>
      </div>
      {copied === 'manual' && (
        <textarea
          readOnly
          aria-label="Error details"
          className="w-full rounded border bg-background p-2 font-mono text-xs"
          rows={6}
          value={details}
          onFocus={(event) => event.target.select()}
        />
      )}
    </div>
  );
}
