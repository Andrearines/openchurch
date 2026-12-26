import { describe, expect, it, vi } from 'vitest';
import { pastor, sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import type { SedeSiteSettingsRepository } from '../../data/sede-site-settings-repository';
import type { SedeSiteSettings, SedeSiteSettingsFields } from '../../domain/sede-site-settings';
import { updateSedeSiteSettings } from '../update-sede-site-settings';

const INITIAL: SedeSiteSettings = {
  sedeId: 'sede-1',
  siteTitle: 'Templo Principal',
  contactEmail: 'hola@gracia.org',
  phone: null,
};

function makeRepository(current: SedeSiteSettings | null = INITIAL) {
  let value = current ? { ...current } : null;
  const updates: { sedeId: string; fields: SedeSiteSettingsFields }[] = [];
  const repository: SedeSiteSettingsRepository = {
    find: async (sedeId) => {
      if (!value || value.sedeId !== sedeId) return null;
      return { ...value };
    },
    update: async (sedeId, fields) => {
      updates.push({ sedeId, fields });
      if (!value) throw new Error('BD caída');
      value = { ...value, ...fields };
    },
  };
  return {
    repository,
    updates,
    get current() {
      return value;
    },
  };
}

const input = {
  siteTitle: '  Comunidad del Norte  ',
  contactEmail: ' norte@gracia.org ',
  phone: ' +57 300 999 9999 ',
};

describe('updateSedeSiteSettings', () => {
  it.each([
    ['ADMIN de la sede', sedeAdmin],
    ['PASTOR de la sede', pastor],
    ['superadmin con la sede activa', superadmin],
  ])('actualiza solo los tres textos de la sede para %s', async (_name, user) => {
    const scenario = makeRepository();
    const { repository, updates } = scenario;

    const result = await updateSedeSiteSettings(user, 'sede-1', input, { settings: repository });

    expect(result).toEqual({
      status: 'ok',
      settings: {
        sedeId: 'sede-1',
        siteTitle: 'Comunidad del Norte',
        contactEmail: 'norte@gracia.org',
        phone: '+57 300 999 9999',
      },
    });
    expect(updates).toEqual([
      {
        sedeId: 'sede-1',
        fields: {
          siteTitle: 'Comunidad del Norte',
          contactEmail: 'norte@gracia.org',
          phone: '+57 300 999 9999',
        },
      },
    ]);
    expect(scenario.current).toMatchObject({
      sedeId: 'sede-1',
      siteTitle: 'Comunidad del Norte',
      contactEmail: 'norte@gracia.org',
      phone: '+57 300 999 9999',
    });
  });

  it('guarda vacíos como null para activar el respaldo', async () => {
    const scenario = makeRepository();
    const { repository, updates } = scenario;

    const result = await updateSedeSiteSettings(
      sedeAdmin,
      'sede-1',
      { siteTitle: '  ', contactEmail: ' ', phone: '' },
      { settings: repository },
    );

    expect(result).toMatchObject({
      status: 'ok',
      settings: { siteTitle: null, contactEmail: null, phone: null },
    });
    expect(updates[0].fields).toEqual({ siteTitle: null, contactEmail: null, phone: null });
    expect(scenario.current).toMatchObject({ siteTitle: null, contactEmail: null, phone: null });
  });

  it('rechaza un correo inválido sin actualizar', async () => {
    const { repository, updates } = makeRepository();

    const result = await updateSedeSiteSettings(
      sedeAdmin,
      'sede-1',
      { siteTitle: 'Sede', contactEmail: 'no-es-correo', phone: '' },
      { settings: repository },
    );

    expect(result).toEqual({
      status: 'invalid',
      error: 'Escribe un correo de contacto válido.',
    });
    expect(updates).toEqual([]);
  });

  it('rechaza a un usuario sin permiso en esa sede sin leer ni escribir', async () => {
    const { repository, updates } = makeRepository();
    const find = vi.spyOn(repository, 'find');

    for (const [user, scope] of [
      [pastor, 'sede-2'],
      [sedeAdmin, 'sede-2'],
      [viewer, 'sede-1'],
      [null, 'sede-1'],
      [pastor, null],
      [sedeAdmin, null],
    ] as const) {
      const result = await updateSedeSiteSettings(user, scope as string, input, {
        settings: repository,
      });
      expect(result).toMatchObject({ status: 'forbidden' });
    }
    expect(find).not.toHaveBeenCalled();
    expect(updates).toEqual([]);
  });

  it('devuelve notfound si la sede no existe y no escribe', async () => {
    const { repository, updates } = makeRepository(null);

    const result = await updateSedeSiteSettings(superadmin, 'sede-9', input, {
      settings: repository,
    });

    expect(result).toMatchObject({ status: 'notfound' });
    expect(updates).toEqual([]);
  });

  it('devuelve error genérico si falla la escritura', async () => {
    const failing: SedeSiteSettingsRepository = {
      find: async () => INITIAL,
      update: async () => {
        throw new Error('BD caída con secreto');
      },
    };

    const result = await updateSedeSiteSettings(sedeAdmin, 'sede-1', input, {
      settings: failing,
    });

    expect(result).toEqual({
      status: 'invalid',
      error: 'No se pudo guardar. Inténtalo de nuevo.',
    });
  });
});
