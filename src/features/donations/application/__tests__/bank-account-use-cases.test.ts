import { describe, expect, it } from 'vitest';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { accountInput, makeAccount, makeRepository } from '../../__tests__/fixtures';
import { createAccount } from '../create-account';
import { deactivateAccount } from '../deactivate-account';
import { getActiveAccounts } from '../get-active-accounts';
import { setPrimaryAccount } from '../set-primary-account';
import { updateAccount } from '../update-account';

describe('createAccount', () => {
  it('un ADMIN de sede crea en su sede; el superadmin puede crear en otra', async () => {
    const own = makeRepository();
    const created = await createAccount(sedeAdmin, accountInput, own.repository);
    expect(created.status).toBe('ok');
    expect(own.rows[0]).toMatchObject({ sedeId: 'sede-1', active: true });

    const other = makeRepository();
    const global = await createAccount(
      superadmin,
      { ...accountInput, sedeId: 'sede-2' },
      other.repository,
    );
    expect(global.status).toBe('ok');
    expect(other.rows[0].sedeId).toBe('sede-2');
  });

  it('rechaza otra sede, ámbito global y roles sin permiso sin escribir', async () => {
    for (const [user, input] of [
      [sedeAdmin, { ...accountInput, sedeId: 'sede-2' }],
      [sedeAdmin, { ...accountInput, sedeId: '' }],
      [viewer, accountInput],
    ] as const) {
      const scenario = makeRepository();
      await expect(createAccount(user, input, scenario.repository)).resolves.toMatchObject({
        status: 'forbidden',
      });
      expect(scenario.rows).toHaveLength(0);
    }
  });

  it('rechaza número inválido con mensaje en español', async () => {
    const scenario = makeRepository();
    await expect(
      createAccount(sedeAdmin, { ...accountInput, accountNumber: 'ABC$' }, scenario.repository),
    ).resolves.toMatchObject({ status: 'invalid', error: /número debe/ });
    expect(scenario.rows).toHaveLength(0);
  });
});

describe('cuenta principal y activación', () => {
  it('solo hay una principal por sede', async () => {
    const scenario = makeRepository([
      makeAccount({ id: 'a1', isPrimary: true }),
      makeAccount({ id: 'a2', isPrimary: false }),
    ]);

    await expect(
      setPrimaryAccount(sedeAdmin, 'a2', 'sede-1', scenario.repository),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(scenario.rows.filter((row) => row.isPrimary).map((row) => row.id)).toEqual(['a2']);
  });

  it('no permite marcar principal de otra sede', async () => {
    const scenario = makeRepository([makeAccount({ sedeId: 'sede-2' })]);
    await expect(
      setPrimaryAccount(sedeAdmin, 'account-1', 'sede-2', scenario.repository),
    ).resolves.toMatchObject({ status: 'forbidden' });
  });

  it('desactiva y solo publica las activas', async () => {
    const scenario = makeRepository([makeAccount(), makeAccount({ id: 'a2', active: false })]);
    await expect(
      deactivateAccount(sedeAdmin, 'account-1', 'sede-1', false, scenario.repository),
    ).resolves.toMatchObject({ status: 'ok' });
    await expect(getActiveAccounts('sede-1', scenario.repository)).resolves.toHaveLength(0);

    await expect(
      deactivateAccount(viewer, 'a2', 'sede-1', true, scenario.repository),
    ).resolves.toMatchObject({ status: 'forbidden' });
  });

  it('edición exige permiso en la sede de la cuenta', async () => {
    const scenario = makeRepository([makeAccount()]);
    await expect(
      updateAccount(sedeAdmin, 'account-1', { ...accountInput, sedeId: 'sede-2' }, scenario.repository),
    ).resolves.toMatchObject({ status: 'forbidden' });
  });
});
