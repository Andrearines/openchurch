import { describe, expect, it, vi } from 'vitest';
import { pastor, sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { makeAccount, makeRepository } from '../../__tests__/fixtures';
import { ACCOUNT_HAS_DONATIONS_ERROR, DELETE_ACCOUNT_ERROR, deleteAccount } from '../delete-account';

describe('deleteAccount', () => {
  it('un ADMIN de sede elimina una cuenta sin donaciones de su sede', async () => {
    const scenario = makeRepository([makeAccount()]);

    await expect(
      deleteAccount(sedeAdmin, 'account-1', 'sede-1', { accounts: scenario.repository }),
    ).resolves.toMatchObject({ status: 'ok', account: { id: 'account-1' } });
    expect(scenario.rows).toHaveLength(0);
  });

  it('el superadmin elimina una cuenta de cualquier sede', async () => {
    const scenario = makeRepository([makeAccount({ sedeId: 'sede-2' })]);

    await expect(
      deleteAccount(superadmin, 'account-1', 'sede-2', { accounts: scenario.repository }),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(scenario.rows).toHaveLength(0);
  });

  it('al borrar la principal sin referencias promueve otra cuenta de la sede', async () => {
    const scenario = makeRepository([
      makeAccount({ id: 'primary', isPrimary: true }),
      makeAccount({ id: 'replacement', isPrimary: false }),
    ]);

    await expect(
      deleteAccount(sedeAdmin, 'primary', 'sede-1', { accounts: scenario.repository }),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(scenario.rows.map((row) => row.id)).toEqual(['replacement']);
    expect(scenario.rows[0].isPrimary).toBe(true);
  });

  it('una cuenta con donaciones devuelve conflicto, conserva la fila y sugiere Desactivar', async () => {
    const scenario = makeRepository([makeAccount()], { 'account-1': 1 });
    const deleteEligible = vi.spyOn(scenario.repository, 'deleteEligible');

    const result = await deleteAccount(sedeAdmin, 'account-1', 'sede-1', {
      accounts: scenario.repository,
    });

    expect(result).toEqual({ status: 'conflict', error: ACCOUNT_HAS_DONATIONS_ERROR });
    expect(ACCOUNT_HAS_DONATIONS_ERROR).toMatch(/Desactivar/);
    expect(deleteEligible).toHaveBeenCalledWith('account-1', 'sede-1');
    expect(scenario.rows).toHaveLength(1);
  });

  it('rechaza sin permiso antes de leer para anónimo, viewer, pastor y otra sede', async () => {
    for (const [user, sedeId] of [
      [null, 'sede-1'],
      [viewer, 'sede-1'],
      [pastor, 'sede-1'],
      [sedeAdmin, 'sede-2'],
    ] as const) {
      const scenario = makeRepository([makeAccount(), makeAccount({ id: 'a2', sedeId: 'sede-2' })]);
      const findById = vi.spyOn(scenario.repository, 'findById');
      const deleteEligible = vi.spyOn(scenario.repository, 'deleteEligible');

      const result = await deleteAccount(user, 'account-1', sedeId, {
        accounts: scenario.repository,
      });

      expect(result).toMatchObject({ status: 'forbidden' });
      expect(findById).not.toHaveBeenCalled();
      expect(deleteEligible).not.toHaveBeenCalled();
      expect(scenario.rows).toHaveLength(2);
    }
  });

  it('rechaza una sede vacía sin leer la cuenta', async () => {
    const scenario = makeRepository([makeAccount()]);
    const findById = vi.spyOn(scenario.repository, 'findById');

    await expect(
      deleteAccount(superadmin, 'account-1', '', { accounts: scenario.repository }),
    ).resolves.toMatchObject({ status: 'invalid' });
    expect(findById).not.toHaveBeenCalled();
    expect(scenario.rows).toHaveLength(1);
  });

  it('devuelve notfound si la cuenta no existe en la sede y no borra otra sede', async () => {
    const scenario = makeRepository([makeAccount({ id: 'account-1', sedeId: 'sede-2' })]);
    const deleteEligible = vi.spyOn(scenario.repository, 'deleteEligible');

    await expect(
      deleteAccount(sedeAdmin, 'account-1', 'sede-1', { accounts: scenario.repository }),
    ).resolves.toMatchObject({ status: 'notfound' });
    expect(deleteEligible).not.toHaveBeenCalled();
    expect(scenario.rows).toHaveLength(1);
  });

  it('revuelve a comprobar el permiso sobre la sede real del objetivo', async () => {
    const scenario = makeRepository([makeAccount({ sedeId: 'sede-2' })]);
    scenario.repository.findById = async () => makeAccount({ sedeId: 'sede-2' });
    const deleteEligible = vi.spyOn(scenario.repository, 'deleteEligible');

    await expect(
      deleteAccount(sedeAdmin, 'account-1', 'sede-1', { accounts: scenario.repository }),
    ).resolves.toMatchObject({ status: 'forbidden' });
    expect(deleteEligible).not.toHaveBeenCalled();
  });

  it('traduce la carrera del repositorio a notfound sin éxito', async () => {
    const scenario = makeRepository([makeAccount()]);
    scenario.repository.deleteEligible = async () => 'notfound';

    await expect(
      deleteAccount(sedeAdmin, 'account-1', 'sede-1', { accounts: scenario.repository }),
    ).resolves.toMatchObject({ status: 'notfound' });
    expect(scenario.rows).toHaveLength(1);
  });

  it('un fallo de lectura o borrado devuelve error genérico sin secretos ni borrar', async () => {
    const readScenario = makeRepository([makeAccount()]);
    readScenario.repository.findById = async () => {
      throw new Error('DATABASE_URL=postgres://user:clave@host/db');
    };
    const readResult = await deleteAccount(sedeAdmin, 'account-1', 'sede-1', {
      accounts: readScenario.repository,
    });
    expect(readResult).toEqual({ status: 'invalid', error: DELETE_ACCOUNT_ERROR });
    expect(readResult.status === 'invalid' && readResult.error).not.toMatch(/DATABASE_URL|clave/);

    const deleteScenario = makeRepository([makeAccount()]);
    deleteScenario.repository.deleteEligible = async () => {
      throw new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');
    };
    const deleteResult = await deleteAccount(sedeAdmin, 'account-1', 'sede-1', {
      accounts: deleteScenario.repository,
    });
    expect(deleteResult).toEqual({ status: 'invalid', error: DELETE_ACCOUNT_ERROR });
    expect(deleteResult.status === 'invalid' && deleteResult.error).not.toMatch(/RUSTFS|secreto/);
    expect(deleteScenario.rows).toHaveLength(1);
  });
});
