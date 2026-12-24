import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';

/** A full-height sheet over the phone: a Radix dialog, so focus stays inside and Escape closes it. */
export function Sheet({ open, onOpenChange, title, description, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Read out with the title, and shown under it. */
  description: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content className="sheet">
          <header className="sheet-head">
            <Dialog.Title className="card-title">{title}</Dialog.Title>
            <Dialog.Close className="btn small">Tutup</Dialog.Close>
          </header>
          <Dialog.Description>{description}</Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
