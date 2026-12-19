'use client';

import { X } from 'lucide-react';
import { useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconButton } from './icon-button';
import { useClientReady, useOverlayFocus } from './use-overlay-focus';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
}

export function Dialog({ open, onClose, title, description, children, footer }: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const clientReady = useClientReady();
  const active = open && clientReady;

  useOverlayFocus(active, onClose, panelRef);

  if (!active) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-gutter-lg">
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-scrim/50" />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="starting:opacity-0 relative flex max-h-full w-full max-w-lg min-w-0 flex-col gap-gutter-md overflow-y-auto rounded-md border border-line bg-surface p-gutter-lg opacity-100 transition-opacity duration-surface-enter ease-state-change focus:outline-none"
      >
        <div className="flex min-w-0 items-start justify-between gap-gutter-sm">
          <div className="flex min-w-0 flex-col gap-gutter-xs">
            <h2 id={titleId} className="font-display text-headline-md text-ink">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="measure text-body-md text-ink-2">
                {description}
              </p>
            ) : null}
          </div>
          <IconButton label="Cerrar diálogo" onClick={onClose}>
            <X size={20} strokeWidth={1.6} />
          </IconButton>
        </div>
        {children ? <div className="min-w-0 text-body-md text-ink">{children}</div> : null}
        {footer ? <div className="flex min-w-0 flex-wrap gap-gutter-sm">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
