'use client';

import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { signOutAction } from '../actions/auth-actions';

/** Integrable en la barra o en el menú de usuario sin duplicar la acción. */
export function LogoutButton({ className = 'text-label-sm' }: { className?: string } = {}) {
  return (
    <form action={signOutAction} className={className.includes('w-full') ? 'w-full' : undefined}>
      <Button type="submit" variant="ghost" className={className}>
        <LogOut size={16} strokeWidth={1.6} />
        Cerrar sesión
      </Button>
    </form>
  );
}
