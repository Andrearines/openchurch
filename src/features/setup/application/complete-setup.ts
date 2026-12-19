import { randomUUID } from 'node:crypto';
import { hashPassword } from '@/features/auth/data/password-hasher';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';
import type { InstallRepository, SetupWriteData } from '../data/install-repository';
import { ValidationError } from '../domain/errors';
import type { InstallInput } from '../domain/install-input';
import { validateInstallInput } from '../domain/install-input';
import type { LogoFile } from '../domain/logo';
import { logoExtension, validateLogo } from '../domain/logo';

export interface SetupDependencies {
  installRepository: InstallRepository;
  fileStorage: FileStorageRepository;
}

export async function completeSetup(
  input: InstallInput,
  logo: LogoFile | null,
  dependencies: SetupDependencies,
): Promise<void> {
  const errors = validateInstallInput(input);
  const logoError = validateLogo(logo);
  if (logoError) errors.logo = logoError;
  if (Object.keys(errors).length > 0) {
    throw new ValidationError(errors);
  }

  const objectKey = logo ? `logos/${randomUUID()}.${logoExtension(logo.mime)}` : null;

  try {
    if (logo && objectKey) {
      await dependencies.fileStorage.put(objectKey, logo.bytes, logo.mime);
    }

    const passwordHash = await hashPassword(input.adminPassword);
    const data: SetupWriteData = {
      church: {
        name: input.churchName,
        contactEmail: input.contactEmail,
        phone: input.phone,
        currency: input.currency,
        timezone: input.timezone,
        logoKey: objectKey,
        logoMime: logo?.mime ?? null,
        logoSize: logo?.size ?? null,
      },
      sede: {
        name: input.sedeName,
        slug: input.sedeSlug,
        location: input.location,
        pastorName: input.pastorName,
        pastorEmail: input.pastorEmail,
      },
      admin: {
        name: input.adminName,
        email: input.adminEmail,
        passwordHash,
      },
    };

    await dependencies.installRepository.completeSetup(data);
  } catch (error) {
    if (objectKey) {
      await dependencies.fileStorage.delete(objectKey).catch(() => undefined);
    }
    throw error;
  }
}
