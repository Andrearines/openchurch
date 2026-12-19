import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { describe, expect, it } from 'vitest';
import type { InstallRepository, SetupWriteData } from '../data/install-repository';
import { submitSetup } from './submit-setup';

class FakeInstallRepository implements InstallRepository {
  writes: SetupWriteData[] = [];
  installed = false;

  async isInstalled(): Promise<boolean> {
    return this.installed;
  }

  async completeSetup(data: SetupWriteData): Promise<void> {
    this.writes.push(data);
    this.installed = true;
  }
}

function formData(overrides: Record<string, string> = {}, withLogo = false): FormData {
  const data = new FormData();
  const values: Record<string, string> = {
    churchName: 'Iglesia Gracia',
    contactEmail: 'hola@gracia.org',
    phone: '',
    currency: 'USD',
    timezone: 'America/Bogota',
    sedeName: 'Templo principal',
    sedeSlug: 'templo-principal',
    location: '',
    pastorName: 'Ana Pérez',
    pastorEmail: 'pastor@gracia.org',
    adminName: 'Luis Gómez',
    adminEmail: 'admin@gracia.org',
    adminPassword: 'contraseña-segura',
    adminPasswordConfirm: 'contraseña-segura',
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  if (withLogo) {
    data.set('logo', new File([new Uint8Array([1, 2, 3])], 'logo.png', { type: 'image/png' }));
  }
  return data;
}

function dependencies() {
  const installRepository = new FakeInstallRepository();
  const fileStorage = new FakeFileStorageRepository();
  return { installRepository, fileStorage };
}

describe('submitSetup', () => {
  it('valida dos veces y no escribe si llega un formulario inválido', async () => {
    const deps = dependencies();
    const result = await submitSetup(formData({ adminEmail: 'no-es-correo' }, true), deps);

    expect(result.status).toBe('invalid');
    expect(deps.installRepository.writes).toHaveLength(0);
    expect(deps.fileStorage.objects.size).toBe(0);
  });

  it('rechaza un logo SVG aunque el resto sea válido', async () => {
    const deps = dependencies();
    const data = formData();
    data.set('logo', new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' }));

    const result = await submitSetup(data, deps);

    expect(result.status).toBe('invalid');
    expect(result.status === 'invalid' && result.errors.logo).toMatch(/SVG/);
    expect(deps.installRepository.writes).toHaveLength(0);
  });

  it('completa la instalación con un logo válido', async () => {
    const deps = dependencies();

    const result = await submitSetup(formData({}, true), deps);

    expect(result).toEqual({ status: 'ok' });
    expect(deps.installRepository.writes).toHaveLength(1);
    expect(deps.fileStorage.objects.size).toBe(1);
  });

  it('no duplica la instalación si ya está instalado', async () => {
    const deps = dependencies();
    deps.installRepository.installed = true;

    const result = await submitSetup(formData({}, true), deps);

    expect(result).toEqual({ status: 'already-installed' });
    expect(deps.installRepository.writes).toHaveLength(0);
    expect(deps.fileStorage.objects.size).toBe(0);
  });
});
