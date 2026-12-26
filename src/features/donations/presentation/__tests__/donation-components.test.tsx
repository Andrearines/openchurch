import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeDonation } from '../../__tests__/donation-fixtures';
import { DonationReport } from '../donation-report';
import { DonationsPanel } from '../donations-panel';

const confirm = vi.hoisted(() => ({ action: vi.fn(), deleteAction: vi.fn() }));

vi.mock('../../actions/donation-actions', () => ({
  confirmDonationAction: confirm.action,
  deleteDonationAction: confirm.deleteAction,
  INITIAL_DONATION_DELETE_STATE: { error: null, success: null },
}));

describe('DonationsPanel', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    confirm.action.mockResolvedValue({ error: null, success: null });
    confirm.deleteAction.mockResolvedValue({ error: null, success: 'Ofrenda eliminada.' });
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
    expect(screen.queryByRole('button', { name: /Eliminar donación/ })).toBeNull();
  });

  it('solo ofrece eliminar ofrendas pendientes y exige confirmación', async () => {
    render(
      <DonationsPanel
        donations={[
          makeDonation({ id: 'pending-1', status: 'pending', donorName: 'Luis', amount: 25 }),
          makeDonation({ id: 'confirmed-1', status: 'confirmed', donorName: 'Ana', amount: 50 }),
        ]}
        currency="COP"
        canConfirm
      />,
    );

    expect(
      screen.queryByRole('button', { name: /Eliminar donación de Ana/ }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: /Eliminar donación de Luis/ }),
    );
    expect(confirm.deleteAction).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeVisible();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Eliminar ofrenda' }));
    });

    await waitFor(() => {
      expect(confirm.deleteAction).toHaveBeenCalledTimes(1);
    });
    const formData = confirm.deleteAction.mock.calls[0][1] as FormData;
    expect(formData.get('donationId')).toBe('pending-1');
    expect(screen.queryByText('Luis')).toBeNull();
    expect(screen.getByText('Ana')).toBeVisible();
    expect(await screen.findByRole('status')).toHaveTextContent('Ofrenda eliminada.');
  });

  it('mantiene la ofrenda y muestra el error explícito cuando falla el borrado', async () => {
    confirm.deleteAction.mockResolvedValue({
      error: 'No se pudo eliminar la ofrenda. Inténtalo de nuevo.',
      success: null,
    });
    render(
      <DonationsPanel
        donations={[
          makeDonation({ id: 'pending-1', status: 'pending', donorName: 'Luis' }),
        ]}
        currency="USD"
        canConfirm
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Eliminar donación de Luis/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Eliminar ofrenda' }));
    });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudo eliminar la ofrenda. Inténtalo de nuevo.');
    expect(alert).toHaveFocus();
    expect(screen.getByText('Luis')).toBeVisible();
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
