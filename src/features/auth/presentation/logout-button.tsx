'use client';

import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { signOutAction } from '../actions/auth-actions';

export function LogoutButton() {
  return (
    <form action={signOutAction}>
      <Button type="submit" variant="ghost" className="text-label-sm">
        <LogOut size={16} strokeWidth={1.6} />
        Cerrar sesión
      </Button>
    </form>
  );
}
