import { useState, type ReactNode } from 'react';
import { Button } from '@prompt-studio/ui/button';
import { Copy } from '@prompt-studio/ui/icons';

export function CopyErrorDetails({ details, children }: { details: string; children?: ReactNode }) {
  const [copied, setCopied] = useState<'done' | 'manual'>();
  async function copy() {
    try {
      await navigator.clipboard.writeText(details);
      setCopied('done');
    } catch {
      setCopied('manual');
    }
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {children}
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
    </>
  );
}
