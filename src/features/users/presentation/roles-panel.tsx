'use client';

import { UserAvatar } from '@/components/ui/user-avatar';
import { useActionState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { INITIAL_ROLE_STATE, updateUserRoleAction } from '../actions/role-actions';
import type { ManagedUser } from '../data/user-management-repository';

const ROLE_OPTIONS = [
  { value: 'ADMIN', label: 'Administrador' },
  { value: 'PASTOR', label: 'Pastor' },
  { value: 'VIEWER', label: 'Observador' },
] as const;

const ROLE_LABELS: Record<string, string> = {
  SUPERADMIN: 'Superadministrador',
  ADMIN: 'Administrador',
  PASTOR: 'Pastor',
  VIEWER: 'Observador',
};

function RoleRow({ user, canManage }: { user: ManagedUser; canManage: boolean }) {
  const [state, action, pending] = useActionState(updateUserRoleAction, INITIAL_ROLE_STATE);
  const locked = user.isSuperadmin || user.role === 'SUPERADMIN';

  return (
    <Card className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-md overflow-hidden p-gutter-md">
      <div className="flex min-w-0 flex-1 items-center gap-gutter-md">
        <UserAvatar size={32} className="shrink-0" />
        <div className="min-w-0">
          <p className="min-w-0 break-words text-title-md text-ink">{user.name}</p>
          <p className="min-w-0 break-all text-body-sm text-ink-2">{user.email}</p>
        </div>
      </div>
      {locked ? (
        <Badge tone="primary">Superadministrador</Badge>
      ) : canManage ? (
        <form action={action} className="flex min-w-0 flex-wrap items-center gap-gutter-sm">
          <input type="hidden" name="userId" value={user.id} />
          <select
            name="role"
            defaultValue={user.role}
            aria-label={`Rol de ${user.name}`}
            className="min-w-0 rounded border border-line bg-surface-2 px-3 py-2 text-body-sm text-ink transition-colors duration-state-change ease-state-change focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <Button type="submit" variant="secondary" disabled={pending}>
            {pending ? 'Guardando…' : 'Guardar'}
          </Button>
          {state.error ? (
            <p role="alert" className="w-full text-body-sm text-danger">
              {state.error}
            </p>
          ) : null}
          {state.success ? (
            <p role="status" className="w-full text-body-sm text-success">
              {state.success}
            </p>
          ) : null}
        </form>
      ) : (
        <Badge tone="neutral">{ROLE_LABELS[user.role] ?? user.role}</Badge>
      )}
    </Card>
  );
}

export function RolesPanel({
  users,
  canManage,
}: {
  users: readonly ManagedUser[];
  canManage: boolean;
}) {
  const groups = new Map<string, ManagedUser[]>();
  for (const user of users) {
    const key = user.sedeName ?? 'Global';
    groups.set(key, [...(groups.get(key) ?? []), user]);
  }

  return (
    <section className="flex min-w-0 flex-col gap-gutter-md">
      <SectionHeader
        title="Administradores y roles"
        count={users.length}
        description="Los permisos se comprueban siempre en servidor y por sede."
      />
      {users.length === 0 ? (
        <Card className="p-gutter-md text-body-md text-ink-2">
          Todavía no hay usuarios en este ámbito.
        </Card>
      ) : (
        [...groups.entries()].map(([sedeName, members]) => (
          <div key={sedeName} className="flex min-w-0 flex-col gap-gutter-sm">
            <h3 className="font-display text-title-lg text-ink">{sedeName}</h3>
            {members.map((user) => (
              <RoleRow key={user.id} user={user} canManage={canManage} />
            ))}
          </div>
        ))
      )}
    </section>
  );
}
