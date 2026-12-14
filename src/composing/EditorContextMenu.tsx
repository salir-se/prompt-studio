import { ContextMenu, ContextMenuItem } from '@prompt-studio/ui/context-menu';
import { ClipboardPaste, Copy, Highlighter, MessageSquareText, Scissors, TextSelect } from '@prompt-studio/ui/icons';
import { type ReactNode, useState } from 'react';
import { toast } from 'sonner';
import { applyNativeEdit } from './native-edit';

function capture(field: HTMLTextAreaElement) {
  const { value, selectionStart: start, selectionEnd: end } = field;
  return { field, value, start, end, selected: value.slice(start, end) };
}

export function EditorContextMenu({
  editor,
  annotate,
  children,
}: {
  editor: () => HTMLTextAreaElement | null;
  annotate?: (comment: boolean) => void;
  children: ReactNode;
}) {
  const [target, setTarget] = useState<ReturnType<typeof capture>>();
  function current() {
    if (
      !target ||
      !target.field.isConnected ||
      editor() !== target.field ||
      target.field.value !== target.value ||
      target.field.selectionStart !== target.start ||
      target.field.selectionEnd !== target.end
    ) {
      toast.error('The selection changed. Select the text again.');
      return false;
    }
    return true;
  }
  async function clipboard(action: 'Copy' | 'Cut' | 'Paste') {
    if (!target || !current()) return;
    const { field, selected, value, start, end } = target;
    let replacement = '';
    try {
      if (action === 'Paste') replacement = (await navigator.clipboard.readText()).replace(/\r\n?/g, '\n');
      else await navigator.clipboard.writeText(selected);
    } catch {
      toast.error(`Clipboard access failed. Use the keyboard shortcut for ${action.toLowerCase()}.`);
      return;
    }
    // Clipboard permission prompts can outlive the selection or even the document.
    if (action === 'Copy' || (action === 'Paste' && !replacement) || !current()) return;
    const caret = start + replacement.length;
    if (
      !applyNativeEdit(field, {
        text: value.slice(0, start) + replacement + value.slice(end),
        selectionStart: caret,
        selectionEnd: caret,
      })
    ) {
      toast.error('The editor could not apply the change. Try the keyboard shortcut.');
    }
  }
  const editable = target && !target.field.readOnly && !target.field.disabled;
  return (
    <ContextMenu.Root
      onOpenChange={(open) => {
        const field = editor();
        setTarget(open && field ? capture(field) : undefined);
      }}
    >
      <ContextMenu.Trigger className="contents">{children}</ContextMenu.Trigger>
      <ContextMenu.Portal container={target?.field.closest<HTMLElement>('[role="dialog"]') ?? undefined}>
        <ContextMenu.Positioner className="z-60">
          <ContextMenu.Popup
            aria-label="Editor actions"
            finalFocus={() => editor()}
            className="max-h-(--available-height) w-48 overflow-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg outline-hidden"
          >
            <ContextMenuItem disabled={!editable || !target?.selected} onClick={() => void clipboard('Cut')}>
              <Scissors />
              Cut
            </ContextMenuItem>
            <ContextMenuItem disabled={!target?.selected} onClick={() => void clipboard('Copy')}>
              <Copy />
              Copy
            </ContextMenuItem>
            <ContextMenuItem disabled={!editable} onClick={() => void clipboard('Paste')}>
              <ClipboardPaste />
              Paste
            </ContextMenuItem>
            <ContextMenuItem disabled={!target?.value} onClick={() => target?.field.select()}>
              <TextSelect />
              Select all
            </ContextMenuItem>
            <ContextMenu.Separator className="my-1 h-px bg-border" />
            <ContextMenuItem
              disabled={!annotate || !target?.selected.trim()}
              onClick={() => current() && annotate?.(false)}
            >
              <Highlighter />
              Annotate
            </ContextMenuItem>
            <ContextMenuItem
              disabled={!annotate || !target?.selected.trim()}
              onClick={() => current() && annotate?.(true)}
            >
              <MessageSquareText />
              Add comment
            </ContextMenuItem>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}
