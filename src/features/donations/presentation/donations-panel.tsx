'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { useActionState } from 'react';
import {
  confirmDonationAction,
  type DonationActionState,
} from '../actions/donation-actions';
import { formatAmount, type Donation } from '../domain/donation';

const INITIAL: DonationActionState = { error: null, success: null };

function run(action: (prev: DonationActionState, data: FormData) => Promise<DonationActionState>) {
  return (formData: FormData) => {
    void action({ error: null, success: null }, formData);
  };
}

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

  return (
    <section className="flex min-w-0 flex-col gap-gutter-md">
      <SectionHeader
        title="Donaciones"
        count={donations.length}
        description="Las ofrendas se autodeclaran y se confirman desde la sede correspondiente."
      />

      {donations.length === 0 ? (
        <Card className="p-gutter-md text-body-md text-ink-2">
          No hay donaciones en este ámbito.
        </Card>
      ) : (
        <ul className="flex min-w-0 flex-col gap-gutter-sm">
          {donations.map((donation) => (
            <li key={donation.id} className="min-w-0">
              <Card className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-md p-gutter-md">
                <div className="min-w-0">
                  <p className="min-w-0 break-words text-title-md text-ink">
                    {donation.donorName}
                  </p>
                  <p className="text-body-lg tabular-nums text-ink">
                    {formatAmount(donation.amount, currency)}
                  </p>
                  <p className="text-body-sm text-ink-2 tabular-nums">
                    {new Intl.DateTimeFormat('es', { dateStyle: 'medium' }).format(
                      donation.declaredAt,
                    )}
                  </p>
                  {donation.note ? (
                    <p className="min-w-0 break-words text-body-sm text-ink-2">{donation.note}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  {donation.status === 'confirmed' ? (
                    <Badge tone="neutral" className="bg-success text-on-success">
                      Confirmada
                    </Badge>
                  ) : (
                    <Badge tone="neutral" className="bg-warning/15 text-warning">
                      Pendiente
                    </Badge>
                  )}
                  {donation.status === 'pending' && canConfirm ? (
                    <form action={run(action)}>
                      <input type="hidden" name="donationId" value={donation.id} />
                      <Button type="submit" disabled={pending}>Confirmar</Button>
                    </form>
                  ) : null}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {state.error ? <p role="alert" className="text-body-sm text-danger">{state.error}</p> : null}
      {state.success ? <p role="status" className="text-body-sm text-success">{state.success}</p> : null}
    </section>
  );
}
