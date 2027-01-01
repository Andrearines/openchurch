'use client';

import { LogOut } from 'lucide-react';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { signOutAction } from '../actions/auth-actions';

interface LogoutActionState {
  error: string | null;
}

const INITIAL_LOGOUT_STATE: LogoutActionState = { error: null };

/** Integrable en la barra o en el menú de usuario sin duplicar la acción.
 *
 * `onClose` permite que el contenedor (menú de usuario o drawer móvil) se
 * cierre al invocarse el cierre de sesión (D-069: acción, no navegación).
 */
export function LogoutButton({
  className = 'text-label-sm',
  onClose,
}: { className?: string; onClose?: () => void } = {}) {
  const [state, action, pending] = useActionState(
    async (_previous: LogoutActionState): Promise<LogoutActionState> => {
      const result = await signOutAction();
      return result ?? INITIAL_LOGOUT_STATE;
    },
    INITIAL_LOGOUT_STATE,
  );

  return (
    <form
      action={action}
      onSubmit={onClose}
      className={className.includes('w-full') ? 'w-full' : undefined}
    >
      <Button type="submit" variant="ghost" className={className} disabled={pending}>
        <LogOut size={16} strokeWidth={1.6} />
        Cerrar sesión
      </Button>
      {state?.error ? (
        <p role="alert" className="text-body-sm text-danger">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
