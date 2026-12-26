'use client';

import { Check, Trash2 } from 'lucide-react';
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
} from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { countForFilter, FilterBar } from '@/components/ui/filter-bar';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable } from '@/components/ui/data-table';
import { Badge } from '@/components/ui/badge';
import { confirmDonationAction, deleteDonationAction } from '../actions/donation-actions';
import {
  INITIAL_DONATION_DELETE_STATE,
  type DonationActionState,
} from '../actions/donation-action-states';
import { formatAmount, type Donation } from '../domain/donation';

const INITIAL: DonationActionState = { error: null, success: null };
const DELETE_DONATION_FALLBACK = 'No se pudo eliminar la ofrenda. Inténtalo de nuevo.';

const STATUS_FILTERS: readonly { value: string; label: string }[] = [
  { value: '', label: 'Todas' },
  { value: 'pending', label: 'Pendientes' },
  { value: 'confirmed', label: 'Confirmadas' },
];

export function DonationsPanel({
  donations,
  currency,
  canConfirm,
}: {
  donations: readonly Donation[];
  currency: string;
  canConfirm: boolean;
}) {
  const [state, action, pending] = useActionState(confirmDonationAction, INITIAL);
  const [status, setStatus] = useState<string>('');
  const [removedIds, setRemovedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [syncedDonations, setSyncedDonations] = useState(donations);
  const [confirming, setConfirming] = useState<Donation | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);
  const [deletePending, startDelete] = useTransition();
  const feedbackRef = useRef<HTMLParagraphElement>(null);

  if (donations !== syncedDonations) {
    setSyncedDonations(donations);
    setRemovedIds(new Set());
  }

  useEffect(() => {
    if (deleteError || deleteSuccess) feedbackRef.current?.focus();
  }, [deleteError, deleteSuccess]);

  const visibleDonations = donations.filter((donation) => !removedIds.has(donation.id));
  const filtered = visibleDonations.filter(
    (donation) => status === '' || donation.status === status,
  );

  function confirmDelete() {
    if (!confirming || deletePending) return;
    const target = confirming;
    const formData = new FormData();
    formData.set('donationId', target.id);
    setDeleteError(null);
    setDeleteSuccess(null);
    startDelete(async () => {
      try {
        const result = await deleteDonationAction(INITIAL_DONATION_DELETE_STATE, formData);
        if (result.error) {
          setDeleteError(result.error);
          setConfirming(null);
          return;
        }
        if (!result.success) {
          setDeleteError(DELETE_DONATION_FALLBACK);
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
        setDeleteError(DELETE_DONATION_FALLBACK);
        setConfirming(null);
      }
    });
  }

  const columns = [
    { header: 'Donante', accessorKey: 'donorName' },
    {
      header: 'Monto',
      accessorKey: 'amount',
      className: 'tabular-nums text-ink',
      render: (value: unknown) => formatAmount(value as number, currency),
    },
    {
      header: 'Fecha',
      accessorKey: 'declaredAt',
      render: (value: unknown) =>
        new Date(value as Date).toLocaleDateString('es-ES'),
    },
    {
      header: 'Estado',
      accessorKey: 'status',
      render: (value: unknown) =>
        (value as string) === 'confirmed' ? (
          <Badge tone="neutral" className="bg-success text-on-success">
            Confirmada
          </Badge>
        ) : (
          <Badge tone="neutral" className="bg-warning/15 text-warning">
            Pendiente
          </Badge>
        ),
    },
  ];

  const rowActions = (donation: Donation) => {
    if (!canConfirm || donation.status !== 'pending') return [];
    const amount = formatAmount(donation.amount, currency);
    return [
      {
        label: `Confirmar donación de ${donation.donorName} por ${amount}`,
        variant: 'primary' as const,
        icon: Check,
        onAction: (row: Donation) => {
          const formData = new FormData();
          formData.append('donationId', row.id);
          startTransition(() => action(formData));
        },
      },
      {
        label: `Eliminar donación de ${donation.donorName} por ${amount}`,
        variant: 'danger' as const,
        icon: Trash2,
        onAction: (row: Donation) => {
          if (deletePending) return;
          setConfirming(row);
        },
      },
    ];
  };

  return (
    <section
      className="flex min-w-0 flex-col gap-gutter-lg"
      aria-busy={deletePending || undefined}
    >
      <PageHeader
        title="Donaciones"
        description="Ámbito de la sede seleccionada. Sin pasarelas ni cobro online: las ofrendas se autodeclaran y se confirman desde la sede correspondiente."
      />
      <FilterBar
        items={STATUS_FILTERS.map((filter) => ({
          value: filter.value,
          label: filter.label,
          count: countForFilter(
            visibleDonations,
            filter.value,
            (donation, value) => donation.status === value,
          ),
        }))}
        selectedValue={status}
        onChange={setStatus}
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
      <DataTable<Donation>
        columns={columns}
        rows={filtered}
        rowActions={rowActions}
        emptyTitle="No hay donaciones en este ámbito"
        emptyDescription="Las ofrendas se declaran públicamente y aparecen aquí pendientes de confirmación."
      />

      {pending ? <p role="status" className="text-body-sm text-ink-2">Confirmando donación…</p> : null}
      {deletePending ? <p role="status" className="text-body-sm text-ink-2">Eliminando ofrenda…</p> : null}
      {state.error ? <p role="alert" className="text-body-sm text-danger">{state.error}</p> : null}
      {state.success ? (
        <p role="status" className="text-body-sm text-success">{state.success}</p>
      ) : null}

      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={confirmDelete}
        title="Eliminar ofrenda"
        description={
          confirming
            ? `Se eliminará la ofrenda pendiente de «${confirming.donorName}» por ${formatAmount(confirming.amount, currency)}. Las ofrendas confirmadas no se pueden eliminar y conservan su aporte a los reportes.`
            : ''
        }
        warning={confirming ? 'Esta acción no se puede deshacer.' : undefined}
        confirmLabel="Eliminar ofrenda"
        cancelLabel="Cancelar"
        pending={deletePending}
      />
    </section>
  );
}
