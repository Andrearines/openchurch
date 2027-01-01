'use client';

import { Trash2 } from 'lucide-react';
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from 'react';

import { Badge } from '@/components/ui/badge';
import { UserAvatar } from '@/components/ui/user-avatar';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { SectionHeader } from '@/components/ui/section-header';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import {
  INITIAL_INVITATION_DELETE_STATE,
  INITIAL_INVITE_STATE,
} from '../actions/user-action-states';
import { deleteInvitationAction, inviteUserAction } from '../actions/user-actions';
import type { Invitation, InvitationRole } from '../domain/invitation';

const ROLES: readonly { value: InvitationRole; label: string }[] = [
  { value: 'ADMIN', label: 'Administrador' },
  { value: 'PASTOR', label: 'Pastor' },
  { value: 'VIEWER', label: 'Observador' },
];

const DELETE_INVITATION_FALLBACK = 'No se pudo eliminar la invitación. Inténtalo de nuevo.';

interface UsersPanelProps {
  sedes: readonly { id: string; name: string }[];
  invitations: readonly Invitation[];
  canInvite: boolean;
}

function StatusBadge({ status }: { status: Invitation['status'] }) {
  if (status === 'accepted') {
    return (
      <Badge tone="neutral" className="bg-success text-on-success">
        Aceptada
      </Badge>
    );
  }
  if (status === 'revoked') return <Badge tone="neutral">Revocada</Badge>;
  return <Badge tone="primary">Pendiente</Badge>;
}

export function UsersPanel({ sedes, invitations, canInvite }: UsersPanelProps) {
  const [state, action, pending] = useActionState(inviteUserAction, INITIAL_INVITE_STATE);
  const [copied, setCopied] = useState(false);
  const [removedIds, setRemovedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [syncedInvitations, setSyncedInvitations] = useState(invitations);
  const [confirming, setConfirming] = useState<Invitation | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);
  const [deletePending, startDelete] = useTransition();
  const deleteFeedbackRef = useRef<HTMLParagraphElement>(null);
  const inviteFormRef = useRef<HTMLFormElement>(null);

  if (invitations !== syncedInvitations) {
    setSyncedInvitations(invitations);
    setRemovedIds(new Set());
  }

  useEffect(() => {
    if (deleteError || deleteSuccess) deleteFeedbackRef.current?.focus();
  }, [deleteError, deleteSuccess]);

  useEffect(() => {
    if (state.link && !state.error) inviteFormRef.current?.reset();
  }, [state.link, state.error]);

  function submitInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => action(formData));
  }

  const visibleInvitations = invitations.filter((invitation) => !removedIds.has(invitation.id));

  async function copyLink() {
    if (!state.link || !navigator.clipboard) return;
    await navigator.clipboard.writeText(state.link);
    setCopied(true);
  }

  function confirmDelete() {
    if (!confirming || deletePending) return;
    const target = confirming;
    const formData = new FormData();
    formData.set('invitationId', target.id);
    setDeleteError(null);
    setDeleteSuccess(null);
    startDelete(async () => {
      try {
        const result = await deleteInvitationAction(INITIAL_INVITATION_DELETE_STATE, formData);
        if (result.error) {
          setDeleteError(result.error);
          setConfirming(null);
          return;
        }
        if (!result.success) {
          setDeleteError(DELETE_INVITATION_FALLBACK);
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
        setDeleteError(DELETE_INVITATION_FALLBACK);
        setConfirming(null);
      }
    });
  }

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-xl">
      {canInvite ? (
        <section className="flex min-w-0 flex-col gap-gutter-md">
          <SectionHeader
            title="Invitar usuario"
            description="Sin registro público: comparte el enlace o envíalo por correo si configuraste el correo."
          />
          <Card className="min-w-0 overflow-hidden p-gutter-lg">
            <form ref={inviteFormRef} onSubmit={submitInvite} id="invitar-usuario" className="flex min-w-0 flex-col gap-gutter-md">
              <InputField
                label="Nombre de la persona"
                name="name"
                placeholder="María Ruiz"
                required
              />
              <InputField
                label="Correo electrónico"
                name="email"
                type="email"
                placeholder="maria@tuiglesia.org"
                required
              />
              <div className="grid min-w-0 gap-gutter-md sm:grid-cols-2">
                <label className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-label-md text-ink">Sede</span>
                  <select
                    name="sedeId"
                    required
                    className="min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink transition-colors duration-state-change ease-state-change focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {sedes.map((sede) => (
                      <option key={sede.id} value={sede.id}>
                        {sede.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-label-md text-ink">Rol</span>
                  <select
                    name="role"
                    defaultValue="ADMIN"
                    className="min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink transition-colors duration-state-change ease-state-change focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {ROLES.map((role) => (
                      <option key={role.value} value={role.value}>
                        {role.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <Button type="submit" pending={pending} disabled={pending}>
                {pending ? 'Enviando invitación…' : 'Invitar usuario'}
              </Button>
            </form>

            {state.error ? (
              <p role="alert" className="mt-gutter-md text-body-sm text-danger">
                {state.error}
              </p>
            ) : null}
            {state.link ? (
              <div className="mt-gutter-md flex min-w-0 flex-col gap-gutter-sm rounded border border-line bg-surface-2 p-gutter-md">
                <p className="text-label-md text-ink">Enlace de un solo uso (caduca en 7 días)</p>
                <input
                  aria-label="Enlace de invitación"
                  readOnly
                  value={state.link}
                  onFocus={(event) => event.currentTarget.select()}
                  className="min-w-0 break-all rounded border border-line bg-surface px-3 py-2 text-body-sm text-ink"
                />
                <Button type="button" variant="secondary" onClick={copyLink}>
                  {copied ? 'Copiado' : 'Copiar enlace'}
                </Button>
              </div>
            ) : null}
            {state.emailStatus ? (
              <p role="status" className="mt-gutter-sm text-body-sm text-ink-2">
                {state.emailStatus}
              </p>
            ) : null}
          </Card>
        </section>
      ) : (
        <Card className="p-gutter-md text-body-md text-ink-2">
          Tu rol no permite invitar usuarios. Puedes consultar las invitaciones existentes.
        </Card>
      )}

      <section className="flex min-w-0 flex-col gap-gutter-md">
        <SectionHeader title="Invitaciones" count={visibleInvitations.length} />
        {deleteError ? (
          <p
            ref={deleteFeedbackRef}
            role="alert"
            tabIndex={-1}
            className="text-body-sm text-danger focus:outline-none"
          >
            {deleteError}
          </p>
        ) : null}
        {deleteSuccess ? (
          <p
            ref={deleteFeedbackRef}
            role="status"
            tabIndex={-1}
            className="text-body-sm text-success focus:outline-none"
          >
            {deleteSuccess}
          </p>
        ) : null}
        <div className="flex min-w-0 flex-col gap-gutter-sm">
          {visibleInvitations.length === 0 ? (
            <Card className="p-gutter-md text-body-md text-ink-2">
              Todavía no hay invitaciones.
            </Card>
          ) : (
            <ul className="flex min-w-0 flex-col gap-gutter-sm">
              {visibleInvitations.map((invitation) => (
                <li key={invitation.id} className="min-w-0">
                  <Card className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-md overflow-hidden p-gutter-md">
                    <div className="flex min-w-0 flex-1 items-center gap-gutter-md">
                      <UserAvatar size={36} className="shrink-0" />
                      <div className="min-w-0">
                        <p className="min-w-0 break-words text-title-md text-ink">
                          {invitation.name}
                        </p>
                        <p className="min-w-0 break-all text-body-sm text-ink-2">
                          {invitation.email}
                        </p>
                        <p className="min-w-0 break-words text-body-sm text-ink-2">
                          {invitation.sedeName ?? 'Sede'} · {invitation.role}
                        </p>
                      </div>
                    </div>
                    <div className="flex min-w-0 flex-wrap items-center gap-gutter-sm">
                      <StatusBadge status={invitation.status} />
                      {canInvite ? (
                        <Button
                          type="button"
                          variant="danger"
                          aria-label={`Eliminar invitación de ${invitation.name}`}
                          disabled={deletePending}
                          onClick={() => setConfirming(invitation)}
                        >
                          <Trash2 size={16} strokeWidth={1.6} aria-hidden="true" />
                          Eliminar
                        </Button>
                      ) : null}
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={confirmDelete}
        title="Eliminar invitación"
        description={
          confirming
            ? `Se eliminará la invitación de «${confirming.name}» (${confirming.email}). Si ya fue aceptada, la cuenta creada se conserva.`
            : ''
        }
        confirmLabel="Eliminar invitación"
        cancelLabel="Cancelar"
        pending={deletePending}
      />
    </div>
  );
}
