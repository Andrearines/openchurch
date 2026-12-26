import { describe, expect, it, vi } from 'vitest';
import { pastor, sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { aggregateDonations } from '../../domain/donation';
import { makeDonation, makeDonationRepository } from '../../__tests__/donation-fixtures';
import { CONFIRMED_DONATION_ERROR, DELETE_DONATION_ERROR, deleteDonation } from '../delete-donation';

describe('deleteDonation', () => {
  it('el ADMIN de la sede elimina una ofrenda pendiente y conserva las confirmadas y reportes', async () => {
    const scenario = makeDonationRepository([
      makeDonation({ id: 'pending-1', status: 'pending' }),
      makeDonation({ id: 'confirmed-1', status: 'confirmed', amount: 99 }),
    ]);
    const reportBefore = aggregateDonations(await scenario.repository.list('sede-1', 'confirmed'));

    await expect(
      deleteDonation(sedeAdmin, 'pending-1', 'sede-1', { donations: scenario.repository }),
    ).resolves.toMatchObject({ status: 'ok', donation: { id: 'pending-1' } });
    expect(scenario.rows.map((row) => row.id)).toEqual(['confirmed-1']);
    expect(aggregateDonations(await scenario.repository.list('sede-1', 'confirmed'))).toEqual(
      reportBefore,
    );
    expect(reportBefore).toMatchObject({ confirmedCount: 1, totalAmount: 99 });
  });

  it('el superadmin global elimina una pendiente de cualquier sede', async () => {
    const scenario = makeDonationRepository([
      makeDonation({ id: 'pending-2', sedeId: 'sede-2', status: 'pending' }),
    ]);

    await expect(
      deleteDonation(superadmin, 'pending-2', null, { donations: scenario.repository }),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(scenario.rows).toHaveLength(0);
  });

  it('una ofrenda confirmada devuelve conflicto y no se borra ni altera el reporte', async () => {
    const scenario = makeDonationRepository([
      makeDonation({ id: 'confirmed-1', status: 'confirmed', amount: 40 }),
    ]);
    const deletePending = vi.spyOn(scenario.repository, 'deletePending');

    const result = await deleteDonation(sedeAdmin, 'confirmed-1', 'sede-1', {
      donations: scenario.repository,
    });

    expect(result).toEqual({ status: 'conflict', error: CONFIRMED_DONATION_ERROR });
    expect(CONFIRMED_DONATION_ERROR).toMatch(/confirmadas/i);
    expect(deletePending).not.toHaveBeenCalled();
    expect(scenario.rows).toHaveLength(1);
    expect(scenario.rows[0]).toMatchObject({ status: 'confirmed', amount: 40 });
  });

  it('rechaza sin permiso antes de leer para anónimo, viewer, pastor y otra sede', async () => {
    for (const [user, scope] of [
      [null, 'sede-1'],
      [viewer, 'sede-1'],
      [pastor, 'sede-1'],
      [sedeAdmin, 'sede-2'],
      [sedeAdmin, null],
    ] as const) {
      const scenario = makeDonationRepository([makeDonation({ id: 'pending-1' })]);
      const findById = vi.spyOn(scenario.repository, 'findById');
      const deletePending = vi.spyOn(scenario.repository, 'deletePending');

      const result = await deleteDonation(user, 'pending-1', scope, {
        donations: scenario.repository,
      });

      expect(result).toMatchObject({ status: 'forbidden' });
      expect(findById).not.toHaveBeenCalled();
      expect(deletePending).not.toHaveBeenCalled();
      expect(scenario.rows).toHaveLength(1);
    }
  });

  it('devuelve notfound si la donación no está en el ámbito resuelto', async () => {
    const scenario = makeDonationRepository([
      makeDonation({ id: 'pending-2', sedeId: 'sede-2' }),
    ]);

    await expect(
      deleteDonation(sedeAdmin, 'pending-2', 'sede-1', { donations: scenario.repository }),
    ).resolves.toMatchObject({ status: 'notfound' });
    expect(scenario.rows).toHaveLength(1);
  });

  it('revuelve a comprobar el permiso sobre la sede real del objetivo', async () => {
    const scenario = makeDonationRepository([makeDonation({ id: 'pending-2', sedeId: 'sede-2' })]);
    scenario.repository.findById = async () =>
      makeDonation({ id: 'pending-2', sedeId: 'sede-2' });
    const deletePending = vi.spyOn(scenario.repository, 'deletePending');

    await expect(
      deleteDonation(sedeAdmin, 'pending-2', 'sede-1', { donations: scenario.repository }),
    ).resolves.toMatchObject({ status: 'forbidden' });
    expect(deletePending).not.toHaveBeenCalled();
  });

  it('traduce la carrera del repositorio a notfound sin éxito', async () => {
    const scenario = makeDonationRepository([makeDonation({ id: 'pending-1' })]);
    scenario.repository.deletePending = async () => false;

    await expect(
      deleteDonation(sedeAdmin, 'pending-1', 'sede-1', { donations: scenario.repository }),
    ).resolves.toMatchObject({ status: 'notfound' });
    expect(scenario.rows).toHaveLength(1);
  });

  it('un fallo de lectura o borrado devuelve error genérico sin secretos ni borrar', async () => {
    const readScenario = makeDonationRepository([makeDonation({ id: 'pending-1' })]);
    readScenario.repository.findById = async () => {
      throw new Error('DATABASE_URL=postgres://user:clave@host/db');
    };
    const readResult = await deleteDonation(sedeAdmin, 'pending-1', 'sede-1', {
      donations: readScenario.repository,
    });
    expect(readResult).toEqual({ status: 'invalid', error: DELETE_DONATION_ERROR });
    expect(readResult.status === 'invalid' && readResult.error).not.toMatch(/DATABASE_URL|clave/);

    const deleteScenario = makeDonationRepository([makeDonation({ id: 'pending-1' })]);
    deleteScenario.repository.deletePending = async () => {
      throw new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');
    };
    const deleteResult = await deleteDonation(sedeAdmin, 'pending-1', 'sede-1', {
      donations: deleteScenario.repository,
    });
    expect(deleteResult).toEqual({ status: 'invalid', error: DELETE_DONATION_ERROR });
    expect(deleteResult.status === 'invalid' && deleteResult.error).not.toMatch(/RUSTFS|secreto/);
    expect(deleteScenario.rows).toHaveLength(1);
  });
});
