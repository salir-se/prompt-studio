import { Button } from '@prompt-studio/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
} from '@prompt-studio/ui/dropdown-menu';
import { Ellipsis, FolderOpen, ListOrdered, Workflow } from '@prompt-studio/ui/icons';
import { Popover } from '@prompt-studio/ui/popover';
import { type ReactNode, useRef, useState } from 'react';
import { ShortcutControl } from '../shortcuts/ShortcutControl';
import { ShortcutKeys } from '../shortcuts/ShortcutKeys';
import { useShortcutEducation } from '../shortcuts/shortcut-context';
import type { useComposing } from './use-composing';

const popupClass =
  'studio max-h-[min(70dvh,var(--available-height))] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border bg-popover p-4 text-popover-foreground shadow-lg';

export function WritingTools({ composer, files }: { composer: ReturnType<typeof useComposing>; files?: ReactNode }) {
  const { lineNumbers, setLineNumbers } = useShortcutEducation();
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef<'files' | 'workflow' | null>(null);
  const [filesOpen, setFilesOpen] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            ref={trigger}
            variant="ghost"
            size="icon"
            aria-label="More writing tools"
            title="More writing tools"
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className="studio w-56"
          collisionPadding={12}
          onCloseAutoFocus={(event) => {
            const selected = pending.current;
            pending.current = null;
            if (!selected) return;
            event.preventDefault();
            trigger.current?.focus();
            if (selected === 'files') setFilesOpen(true);
            else composer.setStepsOpen(true);
          }}
        >
          {files && (
            <DropdownMenuItem
              className="py-2"
              onSelect={() => {
                pending.current = 'files';
              }}
            >
              <FolderOpen /> Files on disk
            </DropdownMenuItem>
          )}
          <ShortcutControl id="workflow">
            <DropdownMenuItem
              className="py-2"
              aria-label="Workflow steps"
              onSelect={() => {
                pending.current = 'workflow';
              }}
            >
              <Workflow />
              <span className="flex-1">Workflow steps</span>
              <ShortcutKeys id="workflow" />
            </DropdownMenuItem>
          </ShortcutControl>
          <DropdownMenuCheckboxItem className="py-2" checked={lineNumbers} onCheckedChange={setLineNumbers}>
            <ListOrdered /> Line numbers
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {files && (
        <Popover.Root open={filesOpen} onOpenChange={setFilesOpen}>
          <Popover.Portal>
            <Popover.Positioner anchor={trigger} align="start" sideOffset={6} collisionPadding={12} className="z-52">
              <Popover.Popup className={popupClass} finalFocus={trigger}>
                {files}
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )}
      <Popover.Root open={composer.stepsOpen} onOpenChange={composer.setStepsOpen}>
        <Popover.Portal>
          <Popover.Positioner anchor={trigger} align="start" sideOffset={6} collisionPadding={12} className="z-52">
            <Popover.Popup className={popupClass} finalFocus={() => composer.editor()}>
              <Popover.Title className="text-sm font-semibold">
                {composer.guide?.pattern.name ?? 'Workflow instructions'}
              </Popover.Title>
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
  );
}
