import { Button } from '@prompt-studio/ui/button';

export type MarkdownMode = 'raw' | 'rendered';

export function MarkdownModeToggle({ mode, onChange }: { mode: MarkdownMode; onChange: (mode: MarkdownMode) => void }) {
  return (
    <div className="ml-auto flex shrink-0 justify-end">
      <div role="group" aria-label="Markdown view" className="inline-flex rounded-md border p-0.5">
        {(['raw', 'rendered'] as const).map((candidate) => (
          <Button
            key={candidate}
            type="button"
            size="sm"
            variant={mode === candidate ? 'secondary' : 'ghost'}
            aria-pressed={mode === candidate}
            className="h-7 px-3 text-xs"
            onClick={() => onChange(candidate)}
          >
            {candidate === 'raw' ? 'Raw' : 'Rendered'}
          </Button>
        ))}
      </div>
    </div>
  );
}
