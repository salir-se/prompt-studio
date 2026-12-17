import { ANNOTATION_COLORS, type PromptAnnotation } from '@prompt-studio/prompts';
import { Button } from '@prompt-studio/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@prompt-studio/ui/dialog';
import { Pencil, X } from '@prompt-studio/ui/icons';
import { Textarea } from '@prompt-studio/ui/textarea';
import { useEffect, useRef, useState } from 'react';
import { attached, type AttachedAnnotation } from '../design/annotations';

export interface AnnotationProps {
  annotations?: readonly PromptAnnotation[];
  onAnnotationsChange?: (notes: readonly PromptAnnotation[]) => void;
}

export function ReasoningDialog({
  note,
  editing,
  conflict,
  change,
  close,
  save,
  remove,
}: {
  note: PromptAnnotation;
  editing: boolean;
  conflict: boolean;
  change: (note: PromptAnnotation) => void;
  close: () => void;
  save: (next: PromptAnnotation) => void;
  remove: () => void;
}) {
  const comment = !!note.review;
  const { color, reasoning } = note;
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
        <DialogTitle>
          {editing ? 'Edit' : 'Add'} {comment ? 'comment' : 'reasoning'}
        </DialogTitle>
        <DialogDescription>
          {comment
            ? 'This comment stays private in your draft until you apply the changes. It stays out of the final prompt.'
            : 'Saved with the project and used in whole-prompt AI review. Excluded from the final prompt.'}
        </DialogDescription>
        {conflict && (
          <p role="alert" className="text-sm text-amber-800 dark:text-amber-200">
            The prompt or note changed during this edit. Save a separate copy to keep both versions. If the prompt
            changed, select the passage in the editor and use Notes to reattach the copy.
          </p>
        )}
        <blockquote className="studio-note-quote max-h-28 overflow-auto" data-highlight-color={color}>
          {note.quote}
        </blockquote>
        <label className="grid gap-2 text-sm font-medium">
          {comment ? 'Review comment' : 'Reasoning'}
          <Textarea
            ref={input}
            rows={3}
            className="max-h-44 min-h-24 resize-y font-normal"
            placeholder={comment ? 'What would you like the agent to change?' : 'Why does this passage matter?'}
            value={reasoning}
            onChange={(event) => change({ ...note, reasoning: event.target.value })}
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
                onChange={() => change({ ...note, color: value })}
              />
            </label>
          ))}
          <span className="ml-1 text-xs capitalize text-muted-foreground">{color}</span>
        </fieldset>
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          {editing && !conflict && (
            <Button variant="ghost" className="mr-auto text-destructive" onClick={remove}>
              {comment ? 'Close thread' : 'Delete note'}
            </Button>
          )}
          <Button variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button disabled={!reasoning.trim()} onClick={submit}>
            {conflict ? 'Save a copy' : comment ? 'Save comment' : editing ? 'Update note' : 'Add note'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ReviewReplies({ replies }: Pick<PromptAnnotation, 'replies'>) {
  if (!replies?.length) return null;
  return (
    <ol aria-label="Agent replies" className="ml-2 space-y-3 border-l-2 border-(--ink) pl-3">
      {replies.map(({ before, after, createdAt }, index) => (
        <li key={`${createdAt}-${index}`} className="space-y-1 text-xs">
          <strong className="block text-sm">Changes report</strong>
          <p className="text-muted-foreground">
            Agent · <time dateTime={createdAt}>{new Date(createdAt).toLocaleString()}</time>
          </p>
          <dl className="max-h-60 space-y-1 overflow-auto pt-1 leading-relaxed [overflow-wrap:anywhere]">
            <dt className="font-medium">Before</dt>
            <dd className="rounded bg-rose-500/10 px-2 py-1 whitespace-pre-wrap">{before}</dd>
            <dt className="font-medium">After</dt>
            <dd className="rounded bg-emerald-500/10 px-2 py-1 whitespace-pre-wrap">
              {after || <em>Passage removed.</em>}
            </dd>
          </dl>
        </li>
      ))}
    </ol>
  );
}

type CloseThread = (note: PromptAnnotation) => void;

export function ReviewStatus({ note, closeThread }: { note: PromptAnnotation; closeThread?: CloseThread }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-1">
      <strong
        className={
          note.review === 'open' ? 'text-xs text-amber-800 dark:text-amber-300' : 'text-xs text-muted-foreground'
        }
      >
        {note.review === 'open' ? 'Open comment' : 'Resolved comment'}
      </strong>
      {closeThread && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          title="Remove this comment and all replies when you apply changes"
          onClick={() => closeThread(note)}
        >
          Close
        </Button>
      )}
    </div>
  );
}

export function ReasoningNotes({
  text,
  notes,
  unresolved,
  selectedId,
  closeThread,
  selection,
  close,
  edit,
  jump,
  reattach,
}: {
  text: string;
  notes: readonly PromptAnnotation[];
  unresolved: number;
  selectedId?: string;
  closeThread?: CloseThread;
  selection: boolean;
  close: () => void;
  edit?: (note: PromptAnnotation) => void;
  jump: (note: AttachedAnnotation) => void;
  reattach: (note: PromptAnnotation) => void;
}) {
  const selected = useRef<HTMLElement>(null);
  useEffect(() => {
    selected.current?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedId]);
  return (
    <aside
      aria-label="Reasoning notes"
      className="absolute inset-0 z-10 flex min-h-0 flex-col border-l bg-card md:static md:w-[clamp(16rem,24vw,22rem)]"
    >
      <header className="flex items-center justify-between border-b px-4 py-2">
        <h3 className="font-serif text-xl tracking-tight">
          {notes.some((note) => note.review) ? 'Notes' : 'Reasoning'}{' '}
          <span className="text-sm text-muted-foreground">{notes.length}</span>
          {unresolved > 0 && (
            <span className="ml-2 font-sans text-xs text-muted-foreground">{unresolved} unresolved</span>
          )}
        </h3>
        <Button size="icon" variant="ghost" aria-label="Close notes" onClick={close}>
          <X />
        </Button>
      </header>
      <div className="min-h-0 flex-1 divide-y overflow-auto px-4">
        {!notes.length && (
          <p className="py-4 text-sm leading-6 text-muted-foreground">
            Select text and choose <strong>Annotate</strong> to explain it or <strong>Add comment</strong> to request a
            change.
          </p>
        )}
        {[...notes]
          .sort((a, b) => (a.start ?? -1) - (b.start ?? -1))
          .map((note) => (
            <article
              key={note.id}
              ref={note.id === selectedId ? selected : undefined}
              aria-current={note.id === selectedId ? true : undefined}
              className="space-y-2 py-3"
              data-highlight-color={note.color}
            >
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
              {note.review && <ReviewStatus note={note} closeThread={closeThread} />}
              <blockquote className="studio-note-quote line-clamp-3">{note.quote}</blockquote>
              <p className="text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{note.reasoning}</p>
              {note.review && <ReviewReplies replies={note.replies} />}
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
export function AnnotatedSheet({
  notes,
  closeThread,
  children,
}: {
  notes: readonly PromptAnnotation[];
  closeThread?: CloseThread;
  children: React.ReactNode;
}) {
  const [hover, setHover] = useState<{
    ids: string[];
    left: number;
    top: number;
    above: boolean;
    height: number;
    width: number;
  }>();
  const popup = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  function keepOpen() {
    window.clearTimeout(timer.current);
  }
  useEffect(() => keepOpen, []);
  function clear() {
    keepOpen();
    setHover(undefined);
  }
  const visible = notes.filter((note) => hover?.ids.includes(note.id));
  const review = visible.some((note) => note.review);
  return (
    <div
      className="relative flex min-h-0 min-w-0 flex-1 flex-col"
      onMouseLeave={clear}
      onMouseDown={(event) => {
        if (!popup.current?.contains(event.target as Node)) clear();
      }}
      onScrollCapture={(event) => {
        if (!popup.current?.contains(event.target as Node)) clear();
      }}
      onKeyDownCapture={(event) => {
        if (hover && event.key === 'Escape') {
          event.stopPropagation();
          event.preventDefault();
          clear();
        } else if (!popup.current?.contains(event.target as Node)) clear();
      }}
      onMouseMove={(event) => {
        if (!notes.length || event.buttons) return;
        keepOpen();
        if (popup.current?.contains(event.target as Node)) return;
        const { clientX: x, clientY: y } = event;
        for (const span of event.currentTarget.querySelectorAll<HTMLElement>('[data-highlight]')) {
          for (const box of span.getClientRects()) {
            if (x < box.left || x > box.right || y < box.top || y > box.bottom) continue;
            const ids = span.dataset.highlight!.split(' ').map((index) => notes[Number(index)].id);
            // Measure in the editor's coordinate system, including inside translated dialogs.
            const sheet = event.currentTarget.getBoundingClientRect();
            const above = box.top - sheet.top > sheet.bottom - box.bottom;
            const top = (above ? box.top : box.bottom) - sheet.top;
            const width = Math.min(400, sheet.width - 16);
            const left = Math.max(8, Math.min(x - sheet.left - 48, sheet.width - width - 8));
            const height = (above ? top : sheet.height - top) - 8;
            if (hover?.top !== top || ids.length !== hover.ids.length || ids.some((id, i) => hover.ids[i] !== id))
              setHover({ ids, top, above, left, height, width });
            return;
          }
        }
        // Allow a short diagonal crossing from a small highlight into the panel.
        if (hover) timer.current = window.setTimeout(clear, 180);
      }}
    >
      {children}
      {hover && visible.length > 0 && (
        <div
          ref={popup}
          role={review ? 'group' : 'tooltip'}
          aria-label={review ? 'Highlighted comments' : undefined}
          className="absolute z-40 py-1.5"
          style={{
            top: hover.top,
            left: hover.left,
            width: hover.width,
            transform: hover.above ? 'translateY(-100%)' : undefined,
          }}
        >
          <div
            className="space-y-3 overflow-auto overscroll-contain rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-lg"
            style={{ maxHeight: hover.height - 12 }}
          >
            {visible.map((note) => (
              <div
                key={note.id}
                className="space-y-2 border-l-2 border-(--ink) pl-2 [overflow-wrap:anywhere]"
                data-highlight-color={note.color}
              >
                {note.review ? (
                  <ReviewStatus
                    note={note}
                    closeThread={
                      closeThread &&
                      ((item) => {
                        clear();
                        closeThread(item);
                      })
                    }
                  />
                ) : (
                  <span className="block text-xs font-medium text-muted-foreground">Reasoning</span>
                )}
                <p className="whitespace-pre-wrap">{note.reasoning}</p>
                {note.review && <ReviewReplies replies={note.replies} />}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
