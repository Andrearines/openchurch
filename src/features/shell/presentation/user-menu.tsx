'use client';

import { ChevronDown } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { UserAvatar } from '@/components/ui/user-avatar';
import { useOverlayFocus } from '@/components/ui/use-overlay-focus';
import { LogoutButton } from '@/features/auth/presentation/logout-button';

interface UserMenuProps {
  userName: string;
}

/** Menú de cuenta: avatar, tema y cierre de sesión sobre las acciones existentes. */
export function UserMenu({ userName }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  useOverlayFocus(open, () => setOpen(false), panelRef);

  return (
    <div className="relative min-w-0 shrink-0">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`Menú de usuario de ${userName}`}
        onClick={() => setOpen((value) => !value)}
        className="pressable inline-flex min-h-11 min-w-0 items-center gap-gutter-xs rounded border border-line bg-surface px-2 text-body-sm text-ink transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span className="hidden max-w-[10rem] truncate sm:inline-block" title={userName}>
          {userName}
        </span>
        <UserAvatar size={32} />
        <ChevronDown
          size={16}
          strokeWidth={1.6}
          aria-hidden="true"
          className={`transition-transform duration-state-change ease-state-change motion-reduce:transition-none ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open ? (
        <div
          id={panelId}
          ref={panelRef}
          role="dialog"
          aria-label="Menú de usuario"
          aria-modal="true"
          tabIndex={-1}
          className="absolute right-0 top-full z-40 mt-gutter-xs flex w-56 min-w-0 origin-top-right flex-col gap-gutter-xs rounded border border-line bg-surface p-gutter-md text-body-sm text-ink opacity-100 transition-[opacity,transform] duration-state-change ease-state-change motion-reduce:transition-none focus:outline-none"
        >
          <p className="break-words border-b border-line pb-gutter-xs text-body-sm text-ink-2" title={userName}>
            {userName}
          </p>
          <div className="flex min-h-11 items-center justify-between gap-gutter-sm">
            <span>Tema</span>
            <ThemeToggle />
          </div>
          <LogoutButton
            className="min-h-11 w-full justify-start text-label-sm"
            onClose={() => setOpen(false)}
          />
        </div>
      ) : null}
    </div>
  );
}
