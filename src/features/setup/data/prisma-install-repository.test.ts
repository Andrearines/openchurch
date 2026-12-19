import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SetupWriteData } from './install-repository';

const state = vi.hoisted(() => ({
  installed: false,
  committed: [] as string[],
  failAt: '',
}));

vi.mock('@/lib/db/prisma-client', () => {
  function makeTransactionClient(collector: string[]) {
    const record = (name: string) => async () => {
      if (state.failAt === name) throw new Error(`Fallo simulado en ${name}`);
      collector.push(name);
      return { id: 'generado' };
    };
    return {
      appSettings: {
        findUnique: async () => ({ id: 1, installed: state.installed }),
        upsert: record('appSettings'),
      },
      churchSettings: { create: record('churchSettings') },
      sede: { create: record('sede') },
      user: { create: record('user') },
    };
  }

  return {
    prisma: {
      appSettings: {
        findUnique: async () => ({ id: 1, installed: state.installed }),
      },
      $transaction: async (callback: (tx: unknown) => Promise<void>) => {
        const staged: string[] = [];
        await callback(makeTransactionClient(staged));
        state.committed.push(...staged);
      },
    },
  };
});

import { AlreadyInstalledError } from '../domain/errors';
import { PrismaInstallRepository } from './prisma-install-repository';

function setupData(): SetupWriteData {
  return {
    church: {
      name: 'Iglesia Gracia',
      contactEmail: 'hola@gracia.org',
      phone: '',
      currency: 'USD',
      timezone: 'America/Bogota',
      logoKey: 'logos/a.png',
      logoMime: 'image/png',
      logoSize: 4,
    },
    sede: {
      name: 'Templo principal',
      slug: 'templo-principal',
      location: '',
      pastorName: 'Ana Pérez',
      pastorEmail: 'pastor@gracia.org',
    },
    admin: {
      name: 'Luis Gómez',
      email: 'admin@gracia.org',
      passwordHash: 'scrypt:salt:hash',
    },
  };
}

describe('PrismaInstallRepository', () => {
  const repository = new PrismaInstallRepository();

  beforeEach(() => {
    state.installed = false;
    state.committed = [];
    state.failAt = '';
  });

  it('consulta el estado de instalación en app_settings', async () => {
    await expect(repository.isInstalled()).resolves.toBe(false);
    state.installed = true;
    await expect(repository.isInstalled()).resolves.toBe(true);
  });

  it('escribe iglesia, sede, superadmin y flag en una sola transacción', async () => {
    await repository.completeSetup(setupData());

    expect(state.committed).toEqual([
      'churchSettings',
      'sede',
      'user',
      'appSettings',
    ]);
  });

  it('no confirma ninguna escritura si la transacción falla a mitad', async () => {
    state.failAt = 'sede';

    await expect(repository.completeSetup(setupData())).rejects.toThrow(/Fallo simulado/);
    expect(state.committed).toEqual([]);
  });

  it('rechaza completar la instalación cuando ya está instalado', async () => {
    state.installed = true;

    await expect(repository.completeSetup(setupData())).rejects.toBeInstanceOf(
      AlreadyInstalledError,
    );
    expect(state.committed).toEqual([]);
  });
});
