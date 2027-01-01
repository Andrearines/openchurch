'use client';

import { Trash2 } from 'lucide-react';
import { UserAvatar } from '@/components/ui/user-avatar';
import { startTransition, useActionState, useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { SectionHeader } from '@/components/ui/section-header';
import { INITIAL_ROLE_STATE } from '../actions/user-action-states';
import { deleteUserAction, updateUserRoleAction } from '../actions/role-actions';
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

const DELETE_USER_FALLBACK = 'No se pudo eliminar el usuario. Inténtalo de nuevo.';

function RoleRow({
  user,
  canManage,
  canDelete,
  deletePending,
  onRequestDelete,
}: {
  user: ManagedUser;
  canManage: boolean;
  canDelete: boolean;
  deletePending: boolean;
  onRequestDelete: (user: ManagedUser) => void;
}) {
  const [state, action, pending] = useActionState(updateUserRoleAction, INITIAL_ROLE_STATE);
  const locked = user.isSuperadmin || user.role === 'SUPERADMIN';

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    startTransition(() => action(new FormData(event.currentTarget)));
  }

  return (
    <Card className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-md overflow-hidden p-gutter-md">
      <div className="flex min-w-0 flex-1 items-center gap-gutter-md">
        <UserAvatar size={32} className="shrink-0" />
        <div className="min-w-0">
          <p className="min-w-0 break-words text-title-md text-ink">{user.name}</p>
          <p className="min-w-0 break-all text-body-sm text-ink-2">{user.email}</p>
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-gutter-sm">
        {locked ? (
          <Badge tone="primary">Superadministrador</Badge>
        ) : canManage ? (
          <form onSubmit={handleSubmit} className="flex min-w-0 flex-wrap items-center gap-gutter-sm">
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
        {canDelete ? (
          <Button
            type="button"
            variant="danger"
            aria-label={`Eliminar usuario ${user.name}`}
            disabled={deletePending}
            onClick={() => onRequestDelete(user)}
          >
            <Trash2 size={16} strokeWidth={1.6} aria-hidden="true" />
            Eliminar
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

export function RolesPanel({
  users,
  canManage,
  currentUserId,
}: {
  users: readonly ManagedUser[];
  canManage: boolean;
  currentUserId: string;
}) {
  const [removedIds, setRemovedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [syncedUsers, setSyncedUsers] = useState(users);
  const [confirming, setConfirming] = useState<ManagedUser | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);
  const [deletePending, startDelete] = useTransition();
  const feedbackRef = useRef<HTMLParagraphElement>(null);

  if (users !== syncedUsers) {
    setSyncedUsers(users);
    setRemovedIds(new Set());
  }

  useEffect(() => {
    if (deleteError || deleteSuccess) feedbackRef.current?.focus();
  }, [deleteError, deleteSuccess]);

  const visibleUsers = users.filter((user) => !removedIds.has(user.id));
  const groups = new Map<string, ManagedUser[]>();
  for (const user of visibleUsers) {
    const key = user.sedeName ?? 'Global';
    groups.set(key, [...(groups.get(key) ?? []), user]);
  }

  function confirmDelete() {
    if (!confirming || deletePending) return;
    const target = confirming;
    const formData = new FormData();
    formData.set('userId', target.id);
    setDeleteError(null);
    setDeleteSuccess(null);
    startDelete(async () => {
      try {
        const result = await deleteUserAction(INITIAL_ROLE_STATE, formData);
        if (result.error) {
          setDeleteError(result.error);
          setConfirming(null);
          return;
        }
        if (!result.success) {
          setDeleteError(DELETE_USER_FALLBACK);
          setConfirming(null);
          return;
        }
        setRemovedIds((current) => {
          const next = new Set(current);
          next.add(target.id);
          return next;
        });
        setDeleteSuccess(result.success);
        setConfirming(null);
      } catch {
        setDeleteError(DELETE_USER_FALLBACK);
        setConfirming(null);
      }
    });
  }

  return (
    <section className="flex min-w-0 flex-col gap-gutter-md">
      <SectionHeader
        title="Administradores y roles"
        count={visibleUsers.length}
        description="Los permisos se comprueban siempre en servidor y por sede."
      />
      {deleteError ? (
        <p
          ref={feedbackRef}
          role="alert"
          tabIndex={-1}
          className="text-body-sm text-danger focus:outline-none"
        >
          {deleteError}
        </p>
      ) : null}
      {deleteSuccess ? (
        <p
          ref={feedbackRef}
          role="status"
          tabIndex={-1}
          className="text-body-sm text-success focus:outline-none"
        >
          {deleteSuccess}
        </p>
      ) : null}
      {visibleUsers.length === 0 ? (
        <Card className="p-gutter-md text-body-md text-ink-2">
          Todavía no hay usuarios en este ámbito.
        </Card>
      ) : (
        [...groups.entries()].map(([sedeName, members]) => (
          <div key={sedeName} className="flex min-w-0 flex-col gap-gutter-sm">
            <h3 className="font-display text-title-lg text-ink">{sedeName}</h3>
            {members.map((user) => {
              const locked = user.isSuperadmin || user.role === 'SUPERADMIN';
              return (
                <RoleRow
                  key={user.id}
                  user={user}
                  canManage={canManage}
                  canDelete={canManage && !locked && user.id !== currentUserId}
                  deletePending={deletePending}
                  onRequestDelete={setConfirming}
                />
              );
            })}
          </div>
        ))
      )}
      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={confirmDelete}
        title="Eliminar usuario"
        description={
          confirming
            ? `Se eliminará la cuenta de «${confirming.name}» (${confirming.email}) y se revocarán sus sesiones. Si tiene contenido o historial asociado, no se borrará y podrás retirar su acceso cambiando su rol.`
            : ''
        }
        confirmLabel="Eliminar usuario"
        cancelLabel="Cancelar"
        pending={deletePending}
      />
    </section>
  );
}
