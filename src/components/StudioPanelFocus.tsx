import { FocusScope } from '@radix-ui/react-focus-scope';
import type { ReactNode } from 'react';
import type { PanelName } from '../hooks/use-panel-state';
import { WorkspaceSplit } from './WorkspaceSplit';

/** Keep the same panel instance across resizing so trapping focus never resets a draft. */
export function StudioPanelFocus({
  modal,
  children,
  panel,
}: {
  panel?: PanelName | null;
  modal: boolean;
  children: ReactNode;
}) {
  const modalProps = modal
    ? { role: 'dialog' as const, 'aria-modal': true as const, 'aria-label': 'Prompt workspace' }
    : {};
  const drawer = panel && panel !== 'evaluate' ? panel : undefined;
  const content = (
    <FocusScope
      asChild
      trapped={modal}
      loop={modal}
      onMountAutoFocus={(event) => event.preventDefault()}
      onUnmountAutoFocus={(event) => event.preventDefault()}
    >
      <div data-studio-panels data-drawer={drawer} {...modalProps}>
        {children}
      </div>
    </FocusScope>
  );
  return drawer ? <WorkspaceSplit key={drawer} name={drawer} modal={modal} panel={content} /> : content;
}
