'use client';

import { useState } from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { FilterBar } from '@/components/ui/filter-bar';
import { DataTable } from '@/components/ui/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useActionState } from 'react';
import { confirmDonationAction, type DonationActionState } from '../actions/donation-actions';
import { formatAmount, type Donation } from '../domain/donation';

const INITIAL: DonationActionState = { error: null, success: null };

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

  const filtered = donations.filter(
    (donation) => status === '' || donation.status === status,
  );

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

  return (
    <section className="flex min-w-0 flex-col gap-gutter-lg">
      <PageHeader
        title="Donaciones"
        description={`Ámbito de la sede seleccionada. Las ofrendas se autodeclaran y se confirman desde la sede correspondiente.`}
      />
      <FilterBar
        items={STATUS_FILTERS.map((filter) => ({
          value: filter.value,
          label: filter.label,
          count: filtered.length,
        }))}
        selectedValue={status}
        onChange={setStatus}
      />
      <DataTable<Donation>
        columns={columns}
        rows={filtered}
        emptyTitle="No hay donaciones en este ámbito"
        emptyDescription="Las ofrendas se declaran públicamente y aparecen aquí pendientes de confirmación."
      />

      {donations.length > 0 && canConfirm && (
        <div className="flex min-w-0 flex-wrap gap-gutter-sm">
          {filtered
            .filter((donation) => donation.status === 'pending')
            .map((donation) => (
              <form
                key={donation.id}
                action={action}
                className="flex min-w-0 items-center gap-gutter-sm"
              >
                <input type="hidden" name="donationId" value={donation.id} />
                <Button type="submit" disabled={pending} pending={pending}>
                  {pending ? 'Procesando…' : 'Confirmar'}
                </Button>
              </form>
            ))}
        </div>
      )}

      {state.error ? <p role="alert" className="text-body-sm text-danger">{state.error}</p> : null}
      {state.success ? (
        <p role="status" className="text-body-sm text-success">{state.success}</p>
      ) : null}
    </section>
  );
}
