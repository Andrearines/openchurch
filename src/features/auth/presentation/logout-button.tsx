'use client';

import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { signOutAction } from '../actions/auth-actions';

/** Integrable en la barra o en el menú de usuario sin duplicar la acción.
 *
 * `onClose` permite que el contenedor (menú de usuario o drawer móvil) se
 * cierre al invocarse el cierre de sesión (D-069: acción, no navegación).
 */
export function LogoutButton({
  className = 'text-label-sm',
  onClose,
}: { className?: string; onClose?: () => void } = {}) {
  return (
    <form
      action={signOutAction}
      onSubmit={onClose}
      className={className.includes('w-full') ? 'w-full' : undefined}
    >
      <Button type="submit" variant="ghost" className={className}>
        <LogOut size={16} strokeWidth={1.6} />
        Cerrar sesión
      </Button>
    </form>
  );
}
