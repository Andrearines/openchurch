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

  it('muestra badges, monto tabular y botón de confirmar solo para pendientes', () => {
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

    expect(screen.getByText('Pendiente')).toBeVisible();
    expect(screen.getByText('Confirmada')).toBeVisible();
    const amounts = screen.getAllByText(/25/);
    expect(amounts[0].className).toContain('tabular-nums');
    expect(amounts[0].tagName).toBe('P');
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(confirm.action).toHaveBeenCalled();
  });

  it('sin permiso no muestra confirmación', () => {
    render(<DonationsPanel donations={[makeDonation()]} currency="USD" canConfirm={false} />);
    expect(screen.queryByRole('button', { name: 'Confirmar' })).toBeNull();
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
