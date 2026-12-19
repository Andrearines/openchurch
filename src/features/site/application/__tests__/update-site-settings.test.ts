import { describe, expect, it, vi } from 'vitest';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { pastor, superadmin } from '@/features/users/__tests__/fixtures';
import { makeSettingsRepository, settingsInput } from '../../__tests__/fixtures';
import { updateSiteSettings } from '../update-site-settings';

function logo(mime = 'image/png', size = 1024) {
  return { fileName: 'logo.png', mime, size, bytes: new Uint8Array(size) };
}

describe('updateSiteSettings', () => {
  it('guarda los campos reales sin subir nada si no cambia el logo', async () => {
    const { repository } = makeSettingsRepository();
    const update = vi.fn(repository.update);
    repository.update = update;
    const storage = new FakeFileStorageRepository();

    const result = await updateSiteSettings(superadmin, settingsInput, null, { settings: repository, storage });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.settings).toMatchObject({
      name: 'Iglesia Renovada',
      contactEmail: 'nuevo@gracia.org',
      currency: 'COP',
      logoKey: 'logos/antiguo.png',
    });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ name: 'Iglesia Renovada' }));
    expect(storage.objects.size).toBe(0);
  });

  it('sube el logo nuevo a RustFS y borra el objeto anterior', async () => {
    const { repository } = makeSettingsRepository();
    const storage = new FakeFileStorageRepository();
    await storage.put('logos/antiguo.png', new Uint8Array(10), 'image/png');

    const result = await updateSiteSettings(superadmin, settingsInput, logo(), {
      settings: repository,
      storage,
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.settings.logoKey).toMatch(/^logos\/.*\.png$/);
    expect(result.settings.logoKey).not.toBe('logos/antiguo.png');
    expect(storage.objects.has('logos/antiguo.png')).toBe(false);
    expect(storage.objects.has(result.settings.logoKey!)).toBe(true);
  });

  it('rechaza SVG y mayores a 2 MB sin subir nada', async () => {
    const { repository } = makeSettingsRepository();
    const update = vi.fn(repository.update);
    repository.update = update;
    const storage = new FakeFileStorageRepository();

    const svg = await updateSiteSettings(superadmin, settingsInput, logo('image/svg+xml'), {
      settings: repository,
      storage,
    });
    const big = await updateSiteSettings(superadmin, settingsInput, logo('image/png', 2 * 1024 * 1024 + 1), {
      settings: repository,
      storage,
    });

    expect(svg.status).toBe('invalid');
    expect(big.status).toBe('invalid');
    expect(update).not.toHaveBeenCalled();
    expect(storage.objects.size).toBe(0);
  });

  it('compensa borrando el objeto nuevo si falla la base de datos', async () => {
    const { repository } = makeSettingsRepository();
    repository.update = async () => {
      throw new Error('BD caída');
    };
    const storage = new FakeFileStorageRepository();

    const result = await updateSiteSettings(superadmin, settingsInput, logo(), {
      settings: repository,
      storage,
    });

    expect(result.status).toBe('invalid');
    expect(storage.objects.size).toBe(0);
  });

  it('rechaza a un rol de sede sin escribir ni subir', async () => {
    const { repository } = makeSettingsRepository();
    const update = vi.fn(repository.update);
    repository.update = update;
    const storage = new FakeFileStorageRepository();

    const result = await updateSiteSettings(pastor, settingsInput, logo(), {
      settings: repository,
      storage,
    });

    expect(result).toMatchObject({ status: 'forbidden' });
    expect(update).not.toHaveBeenCalled();
    expect(storage.objects.size).toBe(0);
  });
});
