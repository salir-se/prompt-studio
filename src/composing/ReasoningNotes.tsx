import { ANNOTATION_COLORS, type PromptAnnotation } from '@prompt-studio/prompts';
import { Button } from '@prompt-studio/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@prompt-studio/ui/dialog';
import { Pencil, X } from '@prompt-studio/ui/icons';
import { Textarea } from '@prompt-studio/ui/textarea';
import { useRef, useState } from 'react';
import { attached, type AttachedAnnotation } from '../design/annotations';

export interface AnnotationProps {
  annotations?: readonly PromptAnnotation[];
  onAnnotationsChange?: (notes: readonly PromptAnnotation[]) => void;
}

export function ReasoningDialog({
  note,
  editing,
  close,
  save,
  remove,
}: {
  note: PromptAnnotation;
  editing: boolean;
  close: () => void;
  save: (next: PromptAnnotation) => void;
  remove: () => void;
}) {
  const [color, setColor] = useState(note.color);
  const [reasoning, setReasoning] = useState(note.reasoning);
  const input = useRef<HTMLTextAreaElement>(null);
  function submit() {
    if (reasoning.trim()) save({ ...note, reasoning: reasoning.trim(), color });
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        className="studio sm:w-[min(28rem,90vw)]"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          input.current?.focus();
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          if ((event.ctrlKey || event.metaKey) && (event.key === 'Enter' || event.key.toLowerCase() === 's')) {
            event.preventDefault();
            if (!event.nativeEvent.isComposing && !event.repeat) submit();
          }
        }}
      >
        <DialogTitle>{editing ? 'Edit reasoning' : 'Add reasoning'}</DialogTitle>
        <DialogDescription>
          Saved with the project and used in whole-prompt AI review. Excluded from the final prompt.
        </DialogDescription>
        <blockquote className="studio-note-quote max-h-28 overflow-auto" data-highlight-color={color}>
          {note.quote}
        </blockquote>
        <label className="grid gap-2 text-sm font-medium">
          Reasoning
          <Textarea
            ref={input}
            rows={3}
            className="max-h-44 min-h-24 resize-y font-normal"
            placeholder="Why does this passage matter?"
            value={reasoning}
            onChange={(event) => setReasoning(event.target.value)}
          />
        </label>
        <fieldset className="flex items-center gap-2">
          <legend className="sr-only">Highlight color</legend>
          {ANNOTATION_COLORS.map((value) => (
            <label
              key={value}
              className="cursor-pointer rounded-full p-1 has-checked:ring-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-4"
              title={value}
            >
              <input
                type="radio"
                name="highlight"
                aria-label={value}
                data-highlight-color={value}
                className="block size-6 cursor-pointer appearance-none rounded-full bg-(--ink)"
                checked={color === value}
                onChange={() => setColor(value)}
              />
            </label>
          ))}
          <span className="ml-1 text-xs capitalize text-muted-foreground">{color}</span>
        </fieldset>
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          {editing && (
            <Button variant="ghost" className="mr-auto text-destructive" onClick={remove}>
              Delete note
            </Button>
          )}
          <Button variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button disabled={!reasoning.trim()} onClick={submit}>
            {editing ? 'Update note' : 'Add note'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ReasoningNotes({
  text,
  notes,
  selection,
  close,
  edit,
  jump,
  reattach,
}: {
  text: string;
  notes: readonly PromptAnnotation[];
  selection: boolean;
  close: () => void;
  edit?: (note: PromptAnnotation) => void;
  jump: (note: AttachedAnnotation) => void;
  reattach: (note: PromptAnnotation) => void;
}) {
  return (
    <aside
      aria-label="Reasoning notes"
      className="absolute inset-0 z-10 flex min-h-0 flex-col border-l bg-card md:static md:w-[clamp(16rem,24vw,22rem)]"
    >
      <header className="flex items-center justify-between border-b px-4 py-2">
        <h3 className="font-serif text-xl tracking-tight">
          Reasoning <span className="text-sm text-muted-foreground">{notes.length}</span>
        </h3>
        <Button size="icon" variant="ghost" aria-label="Close notes" onClick={close}>
          <X />
        </Button>
      </header>
      <div className="min-h-0 flex-1 divide-y overflow-auto px-4">
        {!notes.length && (
          <p className="py-4 text-sm leading-6 text-muted-foreground">
            Select text in the editor and choose <strong>Annotate</strong> to explain why it matters.
          </p>
        )}
        {[...notes]
          .sort((a, b) => (a.start ?? -1) - (b.start ?? -1))
          .map((note) => (
            <article key={note.id} className="space-y-2 py-3" data-highlight-color={note.color}>
              <div className="flex items-center justify-between text-xs">
                {attached(note, text) ? (
                  <button
                    type="button"
                    className="cursor-pointer font-medium text-muted-foreground hover:underline"
                    onClick={() => jump(note)}
                  >
                    Go to line {text.slice(0, note.start).split('\n').length}
                  </button>
                ) : (
                  <strong className="text-amber-800 dark:text-amber-300">Text changed</strong>
                )}
                {edit && (
                  <Button size="sm" variant="ghost" onClick={() => edit(note)}>
                    <Pencil className="size-3" />
                    Edit
                  </Button>
                )}
              </div>
              <blockquote className="studio-note-quote line-clamp-3">{note.quote}</blockquote>
              <p className="text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{note.reasoning}</p>
              {edit &&
                !attached(note, text) &&
                (selection ? (
                  <Button variant="outline" size="sm" onClick={() => reattach(note)}>
                    Attach to selection
                  </Button>
                ) : (
                  <p className="text-xs text-muted-foreground">Select new text to reattach this note.</p>
                ))}
            </article>
          ))}
      </div>
    </aside>
  );
}

/** Hit-test the decorative spans behind the native textarea without intercepting text selection. */
export function AnnotatedSheet({ notes, children }: { notes: readonly PromptAnnotation[]; children: React.ReactNode }) {
  const [hover, setHover] = useState<{ indices: string; left: number; top: number; above: boolean }>();
  function clear() {
    setHover(undefined);
  }
  return (
    <div
      className="flex min-h-0 min-w-0 flex-1 flex-col"
      onMouseLeave={clear}
      onMouseDown={clear}
      onScrollCapture={clear}
      onKeyDownCapture={clear}
      onMouseMove={(event) => {
        if (!notes.length || event.buttons) return;
        const { clientX: x, clientY: y } = event;
        for (const span of event.currentTarget.querySelectorAll<HTMLElement>('[data-highlight]')) {
          for (const box of span.getClientRects()) {
            if (x < box.left || x > box.right || y < box.top || y > box.bottom) continue;
            const indices = span.dataset.highlight!;
            const above = box.bottom > window.innerHeight * 0.6;
            const top = above ? box.top - 8 : box.bottom + 8;
            if (hover?.indices !== indices || hover.top !== top)
              setHover({ indices, top, above, left: Math.max(8, Math.min(x - 24, window.innerWidth - 328)) });
            return;
          }
        }
        clear();
      }}
    >
      {children}
      {hover && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-40 w-80 max-w-[95vw] space-y-2 rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-lg"
          style={{ top: hover.top, left: hover.left, transform: hover.above ? 'translateY(-100%)' : undefined }}
        >
          <div className="text-xs font-medium text-muted-foreground">Reasoning</div>
          <div className="max-h-[25vh] space-y-2 overflow-hidden">
            {hover.indices
              .split(' ')
              .map((index) => notes[Number(index)])
              .filter(Boolean)
              .map((note) => (
                <p
                  key={note.id}
                  className="line-clamp-5 border-l-2 border-(--ink) pl-2 whitespace-pre-wrap [overflow-wrap:anywhere]"
                  data-highlight-color={note.color}
                >
                  {note.reasoning}
                </p>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
