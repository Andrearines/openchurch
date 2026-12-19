'use client';

import { Button } from '@/components/ui/button';
import { signOutAction } from '../actions/auth-actions';

export function LogoutButton() {
  return (
    <form action={signOutAction}>
      <Button type="submit" variant="ghost" className="text-label-sm">
        Cerrar sesión
      </Button>
    </form>
  );
}
