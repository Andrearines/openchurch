import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeDonation } from '../../__tests__/donation-fixtures';
import { DonationReport } from '../donation-report';
import { DonationsPanel } from '../donations-panel';

const confirm = vi.hoisted(() => ({ action: vi.fn() }));

vi.mock('../../actions/donation-actions', () => ({ confirmDonationAction: confirm.action }));

describe('DonationsPanel', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    confirm.action.mockResolvedValue({ error: null, success: null });
  });

  it('usa PageHeader, filtros, tabla con badges y montos tabulares', () => {
    render(
      <DonationsPanel
        donations={[
          makeDonation({ id: 'a', status: 'pending', amount: 25 }),
          makeDonation({ id: 'b', status: 'confirmed', donorName: 'Ana', amount: 50 }),
        ]}
        currency="COP"
        canConfirm
      />,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Donaciones' })).toBeVisible();
    expect(screen.getByText('Pendiente')).toBeVisible();
    expect(screen.getByText('Confirmada')).toBeVisible();
    const amountCell = screen.getByText(/25/).closest('td');
    expect(amountCell?.className).toContain('tabular-nums');
    const confirmButton = screen.getByRole('button', {
      name: /Confirmar donación de .* por .*25/,
    });
    expect(confirmButton).toBeVisible();
    expect(confirmButton).toHaveAttribute('title', confirmButton.getAttribute('aria-label')!);
    expect(confirmButton.closest('tr')).toHaveTextContent('25');
    fireEvent.click(confirmButton);
    expect(confirm.action).toHaveBeenCalled();
  });

  it('filtra por estado sin perder donaciones', () => {
    render(
      <DonationsPanel
        donations={[
          makeDonation({ id: 'a', status: 'pending' }),
          makeDonation({ id: 'b', status: 'confirmed', donorName: 'Ana' }),
        ]}
        currency="COP"
        canConfirm
      />,
    );

    expect(screen.getAllByRole('row')).toHaveLength(3);
    fireEvent.click(screen.getByText('Pendientes').closest('a')!);
    expect(screen.getAllByRole('row')).toHaveLength(2);
    expect(screen.getByText('Pendiente')).toBeVisible();
    expect(screen.queryByText('Confirmada')).toBeNull();
  });

  it('sin permiso no muestra confirmación', () => {
    render(<DonationsPanel donations={[makeDonation()]} currency="USD" canConfirm={false} />);
    expect(screen.queryByRole('button', { name: /Confirmar donación/ })).toBeNull();
  });

  it('estado vacío cálido', () => {
    render(<DonationsPanel donations={[]} currency="USD" canConfirm />);
    expect(screen.getByText(/No hay donaciones en este ámbito/)).toBeVisible();
  });
});

describe('DonationReport', () => {
  it('muestra solo confirmadas, total y desglose global', () => {
    render(
      <DonationReport
        view={{
          global: true,
          currency: 'USD',
          report: {
            confirmedCount: 2,
            totalAmount: 35,
            bySede: [{ sedeId: 'sede-1', count: 2, total: 35 }],
          },
        }}
      />,
    );

    expect(screen.getByText('Reporte global')).toBeVisible();
    expect(screen.getByText('2')).toBeVisible();
    expect(screen.getByText(/Solo donaciones confirmadas/)).toBeVisible();
    expect(screen.getByText('sede-1')).toBeVisible();
  });
});
