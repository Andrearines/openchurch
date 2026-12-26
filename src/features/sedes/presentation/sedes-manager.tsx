'use client';

import { Church, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { SectionHeader } from '@/components/ui/section-header';
import { INITIAL_SEDE_STATE } from '../actions/sede-action-state';
import { deleteSedeAction } from '../actions/sede-actions';
import { sedeDisplayName, sedeLogoUrl, type Sede } from '../domain/sede';
import { SedeForm } from './sede-form';

const DELETE_SEDE_FALLBACK = 'No se pudo eliminar la sede. Inténtalo de nuevo.';

export function SedesManager({
  sedes,
  canManage,
}: {
  sedes: readonly Sede[];
  canManage: boolean;
}) {
  const [editing, setEditing] = useState<Sede | 'new' | null>(null);
  const [removedIds, setRemovedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [syncedSedes, setSyncedSedes] = useState(sedes);
  const [confirming, setConfirming] = useState<Sede | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);
  const [deletePending, startDelete] = useTransition();
  const feedbackRef = useRef<HTMLParagraphElement>(null);

  if (sedes !== syncedSedes) {
    setSyncedSedes(sedes);
    setRemovedIds(new Set());
  }

  useEffect(() => {
    if (deleteError || deleteSuccess) feedbackRef.current?.focus();
  }, [deleteError, deleteSuccess]);

  const visibleSedes = sedes.filter((sede) => !removedIds.has(sede.id));

  function confirmDelete() {
    if (!confirming || deletePending) return;
    const target = confirming;
    const formData = new FormData();
    formData.set('sedeId', target.id);
    setDeleteError(null);
    setDeleteSuccess(null);
    startDelete(async () => {
      try {
        const result = await deleteSedeAction(INITIAL_SEDE_STATE, formData);
        if (result.error) {
          setDeleteError(result.error);
          setConfirming(null);
          return;
        }
        if (!result.success) {
          setDeleteError(DELETE_SEDE_FALLBACK);
          setConfirming(null);
          return;
        }
        setRemovedIds((current) => {
          const next = new Set(current);
          next.add(target.id);
          return next;
        });
        if (editing !== 'new' && editing?.id === target.id) setEditing(null);
        setDeleteSuccess(result.success);
        setConfirming(null);
      } catch {
        setDeleteError(DELETE_SEDE_FALLBACK);
        setConfirming(null);
      }
    });
  }

  return (
    <div
      className="flex min-w-0 flex-col gap-gutter-lg"
      aria-busy={deletePending || undefined}
    >
      <section className="flex min-w-0 flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <SectionHeader
            title="Sedes registradas"
            count={visibleSedes.length}
            description="Cada sede tiene su panel, su pastor y su sitio público."
          />
          {canManage ? (
            <Button type="button" onClick={() => setEditing('new')}>
              Nueva sede
            </Button>
          ) : null}
        </div>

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

        {visibleSedes.length === 0 ? (
          <Card className="p-gutter-md text-body-md text-ink-2">
            Todavía no hay sedes registradas.
          </Card>
        ) : (
          <ul className="flex min-w-0 flex-col gap-gutter-sm">
            {visibleSedes.map((sede) => (
              <li key={sede.id} className="min-w-0">
                <Card className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-md overflow-hidden p-gutter-md">
                  <div className="flex min-w-0 flex-1 items-center gap-gutter-md">
                    {sedeLogoUrl(sede) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={sedeLogoUrl(sede)!}
                        alt=""
                        className="h-10 w-10 shrink-0 rounded border border-line object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-line bg-primary-soft text-primary"
                      >
                        <Church size={20} strokeWidth={1.6} />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="min-w-0 break-words text-title-md text-ink">
                        {sedeDisplayName(sede)}
                      </p>
                      <p className="min-w-0 break-all text-body-sm text-ink-2">
                        /web/{sede.slug} · {sede.pastorName} · {sede.pastorEmail}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-gutter-sm">
                    {sede.isMain ? <Badge tone="primary">Principal</Badge> : null}
                    {canManage ? (
                      <>
                        <Button type="button" variant="secondary" onClick={() => setEditing(sede)}>
                          Editar
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          aria-label={`Eliminar sede ${sede.name}`}
                          disabled={deletePending}
                          onClick={() => setConfirming(sede)}
                        >
                          <Trash2 size={16} strokeWidth={1.6} aria-hidden="true" />
                          Eliminar
                        </Button>
                      </>
                    ) : null}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      {canManage && editing ? (
        <section className="flex min-w-0 flex-col gap-gutter-md">
          <h2 className="font-display text-headline-md text-ink">
            {editing === 'new' ? 'Nueva sede' : `Editar ${editing.name}`}
          </h2>
          <SedeForm
            key={editing === 'new' ? 'nueva' : editing.id}
            sede={editing === 'new' ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        </section>
      ) : null}

      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={confirmDelete}
        title="Eliminar sede"
        description={
          confirming
            ? `Se eliminará la sede «${confirming.name}». Si es la principal y quedan otras sedes, se marcará otra como principal. Las sedes con usuarios, invitaciones, contenido, cuentas o donaciones no se eliminan.`
            : ''
        }
        warning={confirming ? 'Esta acción no se puede deshacer.' : undefined}
        confirmLabel="Eliminar sede"
        cancelLabel="Cancelar"
        pending={deletePending}
      />
    </div>
  );
}
