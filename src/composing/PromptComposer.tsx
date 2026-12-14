import { HighlightedPromptText, readSession, writeSession } from '@prompt-studio/prompt-graph-ui';
import {
  ANNOTATION_COLORS,
  type PromptAnnotation,
  type PromptTreeNode,
  tokenizePromptText,
} from '@prompt-studio/prompts';
import { Button } from '@prompt-studio/ui/button';
import { Combobox, ComboboxInput, ComboboxItem, ComboboxList } from '@prompt-studio/ui/combobox';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@prompt-studio/ui/dialog';
import { Highlighter, MessageSquareText, ListOrdered, ListTree, Plus, Workflow } from '@prompt-studio/ui/icons';
import { Input } from '@prompt-studio/ui/input';
import { Label } from '@prompt-studio/ui/label';
import { Popover } from '@prompt-studio/ui/popover';
import { type ReactNode, type Ref, useEffect, useImperativeHandle, useMemo, useState } from 'react';
import { sameAnnotations, validReplies } from '../design/annotations';
import { matchesShortcut } from '../shortcuts/shortcuts';
import { ShortcutControl } from '../shortcuts/ShortcutControl';
import { useInitialLink, useLinkParam, useLinkGuard } from '../hooks/studio-links';
import { useWritingPosition } from '../hooks/use-writing-position';
import { ToolbarButton } from '../shortcuts/ToolbarButton';
import { useShortcutEducation } from '../shortcuts/shortcut-context';
import { CompletionMenu } from './CompletionMenu';
import { EditorContextMenu } from './EditorContextMenu';
import { highlightTokens } from './highlights';
import { applyNativeEdit } from './native-edit';
import { AnnotatedSheet, type AnnotationProps, ReasoningDialog, ReasoningNotes } from './ReasoningNotes';
import { useComposing } from './use-composing';

const NO_NOTES: readonly PromptAnnotation[] = [];

interface AnnotationDraft {
  source: string;
  original?: PromptAnnotation;
  note: PromptAnnotation;
}

function validNote(note: PromptAnnotation | undefined) {
  return (
    !!note &&
    typeof note.id === 'string' &&
    typeof note.quote === 'string' &&
    typeof note.reasoning === 'string' &&
    ANNOTATION_COLORS.includes(note.color) &&
    validReplies(note.replies) &&
    (note.start === null || Number.isSafeInteger(note.start)) &&
    (note.review === undefined || note.review === 'open' || note.review === 'resolved')
  );
}

function newAnnotation(text: string, range: { start: number; quote: string }, comment: boolean): AnnotationDraft {
  return {
    source: text,
    note: {
      ...range,
      id: crypto.randomUUID(),
      color: comment ? 'sky' : 'amber',
      reasoning: '',
      ...(comment && { review: 'open' }),
    },
  };
}

/** A link supplies coordinates only. Never accept quoted text or a review body from a URL. */
function linkedAnnotation(
  text: string,
  compose?: string,
  note?: PromptAnnotation,
  selection?: string,
): AnnotationDraft | undefined {
  if (compose === 'edit' && note) return { source: text, original: note, note };
  if (compose !== 'comment' && compose !== 'annotate') return;
  const match = /^(\d+)-(\d+)$/.exec(selection ?? '');
  if (!match) return;
  const start = Number(match[1]);
  const end = Number(match[2]);
  if (start >= end || end > text.length) return;
  const quote = text.slice(start, end);
  if (quote.trim()) return newAnnotation(text, { start, quote }, compose === 'comment');
}

/** The open dialog is private until Save. Keep it separate from changes already staged for Apply. */
function useAnnotationDraft(sessionKey?: string, initial?: AnnotationDraft) {
  const key = sessionKey && 'annotation:' + sessionKey;
  const [state, setState] = useState<{ key?: string; draft?: AnnotationDraft }>(key ? {} : { draft: initial });
  const restoring = !!key && state?.key !== key;
  useEffect(() => {
    if (!key || !restoring) return;
    let cancelled = false;
    void readSession<AnnotationDraft>(key).then((draft) => {
      if (cancelled) return;
      const valid =
        typeof draft?.source === 'string' &&
        validNote(draft.note) &&
        (!draft.original || (validNote(draft.original) && draft.original.id === draft.note.id));
      // A private draft always wins, even when a link points at a different note.
      setState({ key, draft: valid ? draft : initial });
    });
    return () => {
      cancelled = true;
    };
  }, [key, restoring, initial]);
  return {
    restoring,
    draft: state?.key === key ? state?.draft : undefined,
    setDraft(draft?: AnnotationDraft) {
      setState({ key, draft });
      if (key) void writeSession(key, draft);
    },
  };
}

/** Native textarea offsets count CRLF as a single newline. */
function sourceOffset(text: string, position: number) {
  let offset = position;
  for (let i = text.indexOf('\r\n'); i >= 0 && i < offset; i = text.indexOf('\r\n', i + 2)) offset++;
  return offset;
}

export interface PromptComposerHandle {
  editingAnnotation: () => boolean;
  restoringAnnotation?: () => boolean;
  revealSection: (id: string, focus?: boolean) => void;
}

export function PromptComposer({
  sectionEditor,
  sessionKey,
  annotationSessionKey = sessionKey,
  text,
  variables,
  tools,
  workflow,
  annotations = NO_NOTES,
  onAnnotationsChange,
  onChange,
  ref,
}: AnnotationProps & {
  sectionEditor?: { ariaLabel: string; modeToggle: ReactNode };
  sessionKey?: string;
  annotationSessionKey?: string;
  text: string;
  variables: readonly string[];
  tools: readonly string[];
  workflow?: string;
  onChange: (text: string, caretAfter?: number) => void;
  ref?: Ref<PromptComposerHandle>;
}) {
  const { lineNumbers, setLineNumbers } = useShortcutEducation();
  const compose = useInitialLink('compose');
  const linkedId = useInitialLink('note');
  const linkedSelection = useInitialLink('selection');
  const [seed] = useState(() =>
    onAnnotationsChange
      ? linkedAnnotation(
          text,
          compose,
          annotations.find((note) => note.id === linkedId),
          linkedSelection,
        )
      : undefined,
  );
  const composer = useComposing(
    text,
    variables,
    workflow,
    onChange,
    sectionEditor ? 'section' : 'document',
    sectionEditor ? undefined : compose,
  );
  const { draft, restoring, setDraft } = useAnnotationDraft(
    onAnnotationsChange ? annotationSessionKey : undefined,
    seed,
  );
  const current = draft && annotations.find((item) => item.id === draft.note.id);
  const conflict =
    draft &&
    (draft.source !== text ||
      (draft.original && current ? !sameAnnotations([draft.original], [current]) : draft.original !== current));
  useImperativeHandle(ref, () => ({
    restoringAnnotation: () => restoring,
    editingAnnotation: () => draft !== undefined,
    revealSection(id, focus = true) {
      const previousFocus = document.activeElement;
      const section = composer.sections.find((item) => item.id === id);
      if (section) composer.jump(section);
      if (!focus && previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    },
  }));
  const matches = composer.sections.filter((section) =>
    section.title.toLowerCase().includes(composer.query.toLowerCase()),
  );
  const [name, setName] = useState('');
  const [selectedId, setSelectedId] = useState(linkedId);
  const [notesOpen, setNotesOpen] = useState(useInitialLink('notes') === '1' || !!linkedId);
  const noteId = notesOpen ? annotations.find((note) => note.id === selectedId)?.id : undefined;
  const dialog = restoring ? seed : draft;
  const mode = dialog?.original
    ? 'edit'
    : dialog
      ? dialog.note.review
        ? 'comment'
        : 'annotate'
      : composer.jumpOpen
        ? 'jump'
        : composer.insertOpen
          ? 'insert'
          : composer.stepsOpen
            ? 'workflow'
            : undefined;
  useLinkParam('compose', mode);
  useLinkParam('notes', notesOpen ? '1' : undefined);
  useLinkParam('note', dialog?.original?.id ?? noteId);
  const range = dialog && !dialog.original ? dialog.note : undefined;
  useLinkParam(
    'selection',
    range && range.start !== null ? `${range.start}-${range.start + range.quote.length}` : undefined,
  );
  const dirtyNote = draft?.original ? !sameAnnotations([draft.original], [draft.note]) : !!draft?.note.reasoning;
  useLinkGuard((composer.insertOpen && !!name) || dirtyNote);
  const unresolved = annotations.filter((note) => note.review === 'open').length;
  const notesLabel = annotations.length ? `Notes ${annotations.length}` : 'Notes';
  const [selected, setSelected] = useState(false);
  const tokens = useMemo(
    () => highlightTokens(tokenizePromptText(text, { variables, tools }), text, annotations),
    [text, variables, tools, annotations],
  );
  const container = composer.container;
  useWritingPosition(container, sessionKey);
  useEffect(() => {
    const field = container.current?.querySelector('textarea');
    if (!field) return;
    const trackSelection = () => setSelected(!!field.value.slice(field.selectionStart, field.selectionEnd).trim());
    field.addEventListener('selectionchange', trackSelection);
    return () => field.removeEventListener('selectionchange', trackSelection);
  }, [container]);
  function selection() {
    const field = composer.editor();
    if (!field || field.selectionStart === field.selectionEnd) return;
    const start = sourceOffset(text, field.selectionStart);
    const quote = text.slice(start, sourceOffset(text, field.selectionEnd));
    if (quote.trim()) return { start, quote };
  }
  function annotate(comment = false) {
    const range = selection();
    if (!range || restoring) return;
    setDraft(newAnnotation(text, range, comment));
  }
  function saveNote(note: PromptAnnotation) {
    const existing = annotations.some((item) => item.id === note.id);
    onAnnotationsChange?.(
      existing ? annotations.map((item) => (item.id === note.id ? note : item)) : [...annotations, note],
    );
    setDraft(undefined);
    setSelectedId(note.id);
    setNotesOpen(true);
  }
  function removeNote(note: PromptAnnotation) {
    onAnnotationsChange?.(annotations.filter((item) => item.id !== note.id));
    setDraft(undefined);
  }
  function closeNotes() {
    setNotesOpen(false);
    composer.editor()?.focus();
  }
  const validName = /^[A-Za-z][A-Za-z0-9_]*$/.test(name);
  const step = composer.guide?.steps.find((item) => item.tag === composer.active?.tag);
  function insert(child: boolean) {
    composer.insert(name, child);
    composer.setInsertOpen(false);
    setName('');
  }
  return (
    <fieldset
      ref={composer.container}
      aria-label="Prompt composing"
      onBlur={(event) => {
        if (event.target instanceof HTMLTextAreaElement) composer.blur();
      }}
      onFocus={(event) => {
        if (event.target instanceof HTMLTextAreaElement && event.target === composer.editor()) {
          composer.track();
        }
      }}
      className="relative flex min-h-0 min-w-0 flex-1 flex-col"
      onKeyDown={(event) => {
        if (
          event.target instanceof HTMLTextAreaElement &&
          onAnnotationsChange &&
          matchesShortcut(event, 'annotate') &&
          !event.nativeEvent.isComposing
        ) {
          event.preventDefault();
          if (selection()) annotate();
          else setNotesOpen(true);
          return;
        }
        composer.keyDown(event);
      }}
      onSelect={(event) => {
        if (event.target instanceof HTMLTextAreaElement && event.target === composer.editor()) {
          composer.track();
        }
      }}
      onCompositionStart={composer.startComposition}
      onCompositionEnd={composer.endComposition}
    >
      <fieldset
        className="flex min-w-0 shrink-0 flex-wrap items-center gap-1 border-b px-3 py-1.5 sm:px-5"
        aria-label="Composing tools"
      >
        {!sectionEditor && (
          <>
            <ToolbarButton
              type="button"
              variant="ghost"
              label="Sections"
              count={composer.sections.length}
              icon={<ListTree className="size-4" />}
              shortcut="jump"
              onClick={composer.openJump}
            />
            <Popover.Root open={composer.insertOpen} onOpenChange={composer.setInsertOpen}>
              <Popover.Trigger
                render={
                  <ToolbarButton
                    type="button"
                    variant="ghost"
                    label="+ Section"
                    icon={<Plus className="size-4" />}
                    shortcut="addSection"
                  />
                }
              />
              <Popover.Portal>
                <Popover.Positioner align="start" sideOffset={6} className="z-52">
                  <Popover.Popup
                    className="studio rounded-lg border bg-popover p-4 text-popover-foreground shadow-lg w-[min(22rem,calc(100vw-2rem))] space-y-3"
                    finalFocus={() => composer.container.current?.querySelector('textarea') ?? false}
                  >
                    <form
                      onKeyDown={(event) => {
                        if (
                          !event.nativeEvent.isComposing &&
                          !event.repeat &&
                          (event.ctrlKey || event.metaKey) &&
                          event.key === 'Enter'
                        ) {
                          event.preventDefault();
                          event.stopPropagation();
                          if (validName && composer.active) insert(true);
                        }
                      }}
                      onSubmit={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        if (validName) insert(false);
                      }}
                    >
                      <Label htmlFor={`${composer.listId}-name`}>Section name</Label>
                      <Input
                        id={`${composer.listId}-name`}
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="e.g. constraints"
                        autoComplete="off"
                        className="mt-2"
                      />
                      <p className="mt-2 text-xs text-muted-foreground">
                        Letters, numbers and underscores. Enter adds a section; Ctrl / ⌘ + Enter adds a subsection.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button type="submit" size="sm" disabled={!validName}>
                          Add section
                        </Button>
                        <ShortcutControl id="addSubsection">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={!validName || !composer.active}
                            aria-keyshortcuts="Control+Enter Meta+Enter"
                            onClick={() => insert(true)}
                          >
                            Add subsection
                          </Button>
                        </ShortcutControl>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {composer.active ? `Beside or inside ${composer.active.title}` : 'At the end of this prompt'}
                      </p>
                    </form>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
            <Popover.Root open={composer.stepsOpen} onOpenChange={composer.setStepsOpen}>
              <Popover.Trigger
                render={
                  <ToolbarButton
                    type="button"
                    variant="ghost"
                    label="Workflow steps"
                    icon={<Workflow className="size-4" />}
                    shortcut="workflow"
                  />
                }
              />
              <Popover.Portal>
                <Popover.Positioner align="start" sideOffset={6} className="z-52">
                  <Popover.Popup
                    className="studio rounded-lg border bg-popover p-4 text-popover-foreground shadow-lg max-h-[65dvh] w-[min(25rem,calc(100vw-2rem))] overflow-y-auto"
                    finalFocus={() => composer.container.current?.querySelector('textarea') ?? false}
                  >
                    <h3 className="text-sm font-semibold">{composer.guide?.pattern.name ?? 'Workflow instructions'}</h3>
                    <p className="my-2 text-xs text-muted-foreground">
                      {composer.guide
                        ? 'Add or open each step in your prompt. Your instructions are saved with the source; this does not run agents.'
                        : 'Choose a built-in pattern in Design to get step guidance. For a custom workflow, add sections with your own step instructions.'}
                    </p>
                    <div className="space-y-1">
                      {composer.guide?.steps.map((item) => {
                        const exists = composer.sections.some((section) => section.tag === item.tag);
                        return (
                          <Button
                            key={item.id}
                            type="button"
                            variant="ghost"
                            className="h-auto w-full items-start justify-start whitespace-normal px-2 py-3 text-left"
                            onClick={() => {
                              composer.fillStep(item.id);
                              composer.setStepsOpen(false);
                            }}
                          >
                            <span>
                              <span className="block font-medium">
                                {item.title}{' '}
                                <span className="font-normal text-muted-foreground">
                                  · {exists ? 'Open instructions' : 'Add instructions'}
                                </span>
                              </span>
                              <span className="mt-1 block text-xs font-normal text-muted-foreground">{item.hint}</span>
                            </span>
                          </Button>
                        );
                      })}
                    </div>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </>
        )}
        <ToolbarButton
          type="button"
          variant={lineNumbers ? 'secondary' : 'ghost'}
          label="Line numbers"
          icon={<ListOrdered className="size-4" />}
          aria-pressed={lineNumbers}
          onClick={() => setLineNumbers(!lineNumbers)}
        />
        {(onAnnotationsChange || annotations.length > 0) && (
          <>
            <span className="mx-1 h-4 border-l" aria-hidden="true" />
            {onAnnotationsChange && (
              <ShortcutControl id="annotate">
                <Button
                  size="sm"
                  type="button"
                  className="px-2"
                  variant={selected ? 'default' : 'ghost'}
                  disabled={!selected || restoring}
                  onClick={() => annotate()}
                >
                  <Highlighter /> <span className="max-sm:sr-only">Annotate</span>
                </Button>
              </ShortcutControl>
            )}
            {onAnnotationsChange && (
              <Button
                size="sm"
                type="button"
                className="px-2"
                variant={selected ? 'outline' : 'ghost'}
                disabled={!selected || restoring}
                onClick={() => annotate(true)}
              >
                <MessageSquareText /> <span className="max-sm:sr-only">Add comment</span>
              </Button>
            )}
            <Button
              size="sm"
              type="button"
              className="px-2"
              aria-label={notesLabel}
              aria-describedby={unresolved ? `${composer.listId}-open-comments` : undefined}
              variant={notesOpen ? 'secondary' : 'ghost'}
              aria-expanded={notesOpen}
              onClick={() => setNotesOpen(!notesOpen)}
            >
              {notesLabel}
              {unresolved > 0 && (
                <span
                  id={`${composer.listId}-open-comments`}
                  className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900 dark:bg-amber-900/60 dark:text-amber-100"
                >
                  {unresolved} open
                </span>
              )}
            </Button>
          </>
        )}
        {sectionEditor?.modeToggle ?? (
          <span
            className="ml-auto hidden truncate text-xs text-muted-foreground lg:block"
            title={composer.active?.title}
          >
            {step ? `${step.title}: ${step.hint}` : 'Ctrl + Space · suggestions'}
          </span>
        )}
      </fieldset>
      {step && (
        <p className="studio-composing-hint shrink-0 border-b bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{step.title}: </span>
          {step.hint}
        </p>
      )}
      {composer.error && (
        <p role="alert" className="px-4 py-2 text-xs text-destructive">
          {composer.error}
        </p>
      )}
      <div className="relative flex min-h-0 flex-1">
        <AnnotatedSheet notes={annotations} closeThread={onAnnotationsChange && removeNote}>
          <EditorContextMenu
            editor={composer.editor}
            annotate={onAnnotationsChange && !restoring ? annotate : undefined}
          >
            <HighlightedPromptText
              value={text}
              onChange={(value) => {
                onChange(value, composer.editor()?.selectionEnd);
                setSelected(false);
                composer.track();
              }}
              tokens={tokens}
              lineNumbers={lineNumbers}
              rows={20}
              ariaLabel={sectionEditor?.ariaLabel ?? 'Prompt markdown'}
              containerClassName="studio-writing-sheet m-4 min-h-0 flex-1 sm:m-6"
              className="h-full min-h-0 resize-none overflow-auto"
            />
          </EditorContextMenu>
        </AnnotatedSheet>
        {notesOpen && !restoring && (
          <ReasoningNotes
            text={text}
            notes={annotations}
            selectedId={noteId}
            unresolved={unresolved}
            closeThread={onAnnotationsChange && removeNote}
            selection={selected}
            close={closeNotes}
            edit={
              onAnnotationsChange && !restoring ? (note) => setDraft({ source: text, original: note, note }) : undefined
            }
            jump={(note) => {
              setSelectedId(note.id);
              const field = composer.editor();
              if (!field) return;
              if (window.matchMedia('(max-width: 767px)').matches) setNotesOpen(false);
              const start = text.slice(0, note.start).replaceAll('\r\n', '\n').length;
              applyNativeEdit(field, {
                text: field.value,
                selectionStart: start,
                selectionEnd: start + note.quote.replaceAll('\r\n', '\n').length,
              });
              setSelected(true);
            }}
            reattach={(note) => {
              const range = selection();
              if (range) saveNote({ ...note, ...range });
            }}
          />
        )}
      </div>
      {draft && onAnnotationsChange && (
        <ReasoningDialog
          note={draft.note}
          editing={!!draft.original}
          conflict={!!conflict}
          change={(note) => setDraft({ ...draft, note })}
          close={() => setDraft(undefined)}
          save={(note) =>
            saveNote(
              conflict ? { ...note, id: crypto.randomUUID(), start: draft.source === text ? note.start : null } : note,
            )
          }
          remove={() => {
            onAnnotationsChange?.(annotations.filter((item) => item.id !== draft.note.id));
            setDraft(undefined);
          }}
        />
      )}
      <p className="studio-editor-key-hint shrink-0 px-4 pb-2 text-xs text-muted-foreground sm:px-6">
        Tab indents · Shift+Tab outdents · Esc then Tab leaves the editor
      </p>
      {composer.suggestions.length > 0 && (
        <CompletionMenu
          getEditor={composer.editor}
          text={text}
          caret={composer.caret}
          id={composer.listId}
          suggestions={composer.suggestions}
          selected={composer.selected}
          accept={composer.accept}
          dismiss={composer.blur}
        />
      )}
      <Dialog open={composer.jumpOpen} onOpenChange={composer.setJumpOpen}>
        <DialogContent
          className="studio overflow-hidden p-0 sm:max-w-lg"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            composer.container.current?.querySelector('textarea')?.focus();
          }}
        >
          <DialogTitle className="px-4 pt-4">Jump to section</DialogTitle>
          <DialogDescription className="px-4 text-xs">
            Search the current draft. Alt + ↑ / ↓ moves between sections in the editor.
          </DialogDescription>
          <Combobox<PromptTreeNode>
            inline
            open
            items={matches}
            filter={null}
            autoHighlight
            itemToStringLabel={(section) => section.title}
            onInputValueChange={composer.setQuery}
            onValueChange={(section) => {
              if (section) composer.jump(section);
            }}
          >
            <ComboboxInput placeholder="Find section…" aria-label="Find section" showTrigger={false} className="mx-4" />
            <ComboboxList className="max-h-[50dvh]">
              {(section) => (
                <ComboboxItem key={section.id} value={section}>
                  <span style={{ paddingLeft: Math.min(section.depth - 1, 5) * 12 }} className="truncate">
                    {section.title}
                  </span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    Line {text.slice(0, section.range.start).split('\n').length}
                  </span>
                </ComboboxItem>
              )}
            </ComboboxList>
            {matches.length === 0 && (
              <p role="status" className="p-4 text-sm text-muted-foreground">
                No sections match. Add a section to organize this prompt.
              </p>
            )}
          </Combobox>
        </DialogContent>
      </Dialog>
    </fieldset>
  );
}
