import type { LinkKey } from '../hooks/link-schema';
import { type ComponentProps, useState } from 'react';
import { useInitialLink, useLinkParam } from '../hooks/studio-links';

/** A disclosure that can be shared without serializing any of its form fields. */
export function LinkedDetails({
  param,
  active = true,
  initiallyOpen = false,
  ...props
}: Omit<ComponentProps<'details'>, 'open' | 'onToggle'> & {
  param: LinkKey;
  active?: boolean;
  initiallyOpen?: boolean;
}) {
  const linked = useInitialLink(param);
  const [open, setOpen] = useState(!active ? initiallyOpen : initiallyOpen ? linked !== 'closed' : linked === 'open');
  useLinkParam(param, active && open !== initiallyOpen ? (open ? 'open' : 'closed') : undefined);
  return <details {...props} open={open} onToggle={(event) => setOpen(event.currentTarget.open)} />;
}
