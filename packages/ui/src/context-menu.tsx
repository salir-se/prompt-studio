import { ContextMenu } from '@base-ui/react/context-menu';
import type { ComponentProps } from 'react';
import { cn } from './utils';

export { ContextMenu };

export function ContextMenuItem({ className, ...props }: ComponentProps<typeof ContextMenu.Item>) {
  return (
    <ContextMenu.Item
      className={cn(
        'flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:opacity-50 [&_svg]:size-4',
        className,
      )}
      {...props}
    />
  );
}
