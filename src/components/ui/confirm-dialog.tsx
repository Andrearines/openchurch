'use client';

import { Trash2 } from 'lucide-react';
import { useCallback } from 'react';

import { Button } from './button';
import { Dialog } from './dialog';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  warning?: string;
  confirmLabel?: string;
  confirmVariant?: 'danger' | 'primary';
  cancelLabel?: string;
  pending?: boolean;
  icon?: React.ComponentType<{
    size?: number;
    strokeWidth?: number;
    className?: string;
  }>;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  warning,
  confirmLabel = 'Confirmar',
  confirmVariant = 'danger',
  cancelLabel = 'Cancelar',
  pending = false,
  icon: Icon = Trash2,
}: ConfirmDialogProps) {
  const handleClose = useCallback(() => {
    if (pending) return;
    onClose();
  }, [onClose, pending]);

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title={title}
      description={description}
      footer={
        <div className="flex min-w-0 flex-wrap gap-gutter-sm justify-end">
          <Button
            type="button"
            variant="ghost"
            onClick={handleClose}
            disabled={pending}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={confirmVariant}
            onClick={onConfirm}
            disabled={pending}
            pending={pending}
          >
            {pending ? 'Procesando…' : confirmLabel}
          </Button>
        </div>
      }
    >
      {warning ? (
        <div className="flex min-w-0 items-center gap-gutter-sm">
          <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
          <span className="min-w-0 break-words text-body-md text-ink">{warning}</span>
        </div>
      ) : null}
    </Dialog>
  );
}
