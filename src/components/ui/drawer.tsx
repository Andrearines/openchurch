'use client';

import { X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconButton } from './icon-button';
import { useClientReady, useOverlayFocus } from './use-overlay-focus';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  /** Habilita arrastrar el panel hacia la derecha para cerrarlo (solo sin reduced motion). */
  dragToClose?: boolean;
}

const DISMISS_OFFSET_PX = 120;
const DISMISS_VELOCITY_PX = 600;

/** Umbral puro para decidir si un arrastre cierra el panel. */
export function shouldCloseOnDrag(offsetX: number, velocityX: number): boolean {
  return offsetX > DISMISS_OFFSET_PX || velocityX > DISMISS_VELOCITY_PX;
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  dragToClose = false,
}: DrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const clientReady = useClientReady();
  const reduceMotion = useReducedMotion() ?? false;
  const active = open && clientReady;

  useOverlayFocus(active, onClose, panelRef);

  if (!active) return null;

  const canDrag = dragToClose && !reduceMotion;
  const dragProps = canDrag
    ? {
        drag: 'x' as const,
        dragConstraints: { left: 0, right: 0 },
        dragElastic: { left: 0, right: 0.5 },
        onDragEnd: (_event: unknown, info: { offset: { x: number }; velocity: { x: number } }) => {
          if (shouldCloseOnDrag(info.offset.x, info.velocity.x)) onClose();
        },
      }
    : {};

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-scrim/50" />
      <motion.div
        {...dragProps}
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="starting:opacity-0 relative flex h-full w-full max-w-sm min-w-0 flex-col gap-gutter-md overflow-y-auto border-l border-line bg-surface p-gutter-lg opacity-100 transition-opacity duration-surface-enter ease-state-change focus:outline-none"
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
          <IconButton label="Cerrar panel" onClick={onClose}>
            <X size={20} strokeWidth={1.6} />
          </IconButton>
        </div>
        {children ? <div className="min-w-0 flex-1 text-body-md text-ink">{children}</div> : null}
        {footer ? <div className="flex min-w-0 flex-wrap gap-gutter-sm">{footer}</div> : null}
      </motion.div>
    </div>,
    document.body,
  );
}
