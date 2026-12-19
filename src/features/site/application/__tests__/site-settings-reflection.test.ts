import { describe, expect, it } from 'vitest';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { superadmin } from '@/features/users/__tests__/fixtures';
import { makeSettingsRepository, settingsInput } from '../../__tests__/fixtures';
import { getPublicSite } from '../get-public-site';
import { updateSiteSettings } from '../update-site-settings';

describe('reflejo público de la personalización', () => {
  it('/web lee el nombre y la moneda recién guardados, sin cuenta global', async () => {
    const { current, repository } = makeSettingsRepository();
    const result = await updateSiteSettings(superadmin, settingsInput, null, {
      settings: repository,
      storage: new FakeFileStorageRepository(),
    });
    if (result.status !== 'ok') throw new Error('El guardado debía funcionar');

    const publicSite = await getPublicSite({
      findChurch: async () => current,
      findBySlug: async () => null,
      listSedes: async () => [],
    });

    expect(publicSite).toMatchObject({
      name: 'Iglesia Renovada',
      contactEmail: 'nuevo@gracia.org',
      currency: 'COP',
    });
    expect(publicSite).not.toHaveProperty('bankAccount');
    expect(JSON.stringify(publicSite)).not.toMatch(/stripe|paypal/i);
  });
});
