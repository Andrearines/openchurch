import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { describe, expect, it } from 'vitest';
import type { InstallRepository, SetupWriteData } from '../data/install-repository';
import { ValidationError } from '../domain/errors';
import type { InstallInput } from '../domain/install-input';
import type { LogoFile } from '../domain/logo';
import { completeSetup } from './complete-setup';

class FakeInstallRepository implements InstallRepository {
  writes: SetupWriteData[] = [];
  installed = false;
  failOnWrite = false;

  async isInstalled(): Promise<boolean> {
    return this.installed;
  }

  async completeSetup(data: SetupWriteData): Promise<void> {
    if (this.failOnWrite) throw new Error('PostgreSQL no disponible');
    this.writes.push(data);
    this.installed = true;
  }
}

function validInput(): InstallInput {
  return {
    churchName: 'Iglesia Gracia',
    contactEmail: 'hola@gracia.org',
    phone: '',
    currency: 'USD',
    timezone: 'America/Bogota',
    sedeName: 'Templo principal',
    sedeSlug: 'templo-principal',
    location: 'Centro',
    pastorName: 'Ana Pérez',
    pastorEmail: 'pastor@gracia.org',
    adminName: 'Luis Gómez',
    adminEmail: 'admin@gracia.org',
    adminPassword: 'contraseña-segura',
    adminPasswordConfirm: 'contraseña-segura',
  };
}

function logo(): LogoFile {
  return {
    fileName: 'logo.png',
    mime: 'image/png',
    size: 4,
    bytes: new Uint8Array([1, 2, 3, 4]),
  };
}

describe('completeSetup', () => {
  it('sube el logo, escribe una sola vez y guarda su clave, MIME y tamaño', async () => {
    const installRepository = new FakeInstallRepository();
    const fileStorage = new FakeFileStorageRepository();

    await completeSetup(validInput(), logo(), { installRepository, fileStorage });

    expect(installRepository.writes).toHaveLength(1);
    const write = installRepository.writes[0];
    expect(write.church.logoKey).toMatch(/^logos\/[0-9a-f-]+\.png$/);
    expect(write.church.logoMime).toBe('image/png');
    expect(write.church.logoSize).toBe(4);
    expect(write.sede.slug).toBe('templo-principal');
    expect(write.admin.passwordHash).toMatch(/^scrypt:/);
    expect(fileStorage.objects.has(write.church.logoKey as string)).toBe(true);
  });

  it('no escribe nada cuando la validación falla', async () => {
    const installRepository = new FakeInstallRepository();
    const fileStorage = new FakeFileStorageRepository();
    const input = validInput();
    input.adminPasswordConfirm = 'distinta';

    await expect(
      completeSetup(input, logo(), { installRepository, fileStorage }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(installRepository.writes).toHaveLength(0);
    expect(fileStorage.objects.size).toBe(0);
  });

  it('elimina el objeto subido si falla la escritura en PostgreSQL', async () => {
    const installRepository = new FakeInstallRepository();
    installRepository.failOnWrite = true;
    const fileStorage = new FakeFileStorageRepository();

    await expect(
      completeSetup(validInput(), logo(), { installRepository, fileStorage }),
    ).rejects.toThrow(/PostgreSQL/);

    expect(fileStorage.objects.size).toBe(0);
    expect(fileStorage.deletedKeys).toHaveLength(1);
    expect(installRepository.writes).toHaveLength(0);
  });

  it('permite instalar sin logo', async () => {
    const installRepository = new FakeInstallRepository();
    const fileStorage = new FakeFileStorageRepository();

    await completeSetup(validInput(), null, { installRepository, fileStorage });

    expect(installRepository.writes[0].church.logoKey).toBeNull();
    expect(fileStorage.objects.size).toBe(0);
  });
});
