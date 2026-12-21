import type { ReactNode } from 'react';
import { CloseButton } from './CloseButton';

export function GraphBackHeader({
  children,
  onBack,
  disabled,
}: {
  children: ReactNode;
  onBack?: () => void;
  disabled?: boolean;
}) {
  return (
    <header className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-2 border-b border-border bg-card py-1.5 pr-2 pl-5">
      {children}
      {onBack && <CloseButton onClick={onBack} label="Back to graph" disabled={disabled} />}
    </header>
  );
}
