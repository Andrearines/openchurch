import { prisma } from '@/lib/db/prisma-client';
import { AlreadyInstalledError } from '../domain/errors';
import type { InstallRepository, SetupWriteData } from './install-repository';

export class PrismaInstallRepository implements InstallRepository {
  async isInstalled(): Promise<boolean> {
    const settings = await prisma.appSettings.findUnique({ where: { id: 1 } });
    return settings?.installed ?? false;
  }

  async completeSetup(data: SetupWriteData): Promise<void> {
    await prisma.$transaction(async (tx) => {
      const current = await tx.appSettings.findUnique({ where: { id: 1 } });
      if (current?.installed) {
        throw new AlreadyInstalledError();
      }

      await tx.churchSettings.create({
        data: {
          name: data.church.name.trim(),
          contactEmail: data.church.contactEmail.trim(),
          phone: data.church.phone.trim() || null,
          currency: data.church.currency,
          timezone: data.church.timezone,
          logoKey: data.church.logoKey,
          logoMime: data.church.logoMime,
          logoSize: data.church.logoSize,
        },
      });

      await tx.sede.create({
        data: {
          name: data.sede.name.trim(),
          slug: data.sede.slug,
          location: data.sede.location.trim() || null,
          pastorName: data.sede.pastorName.trim(),
          pastorEmail: data.sede.pastorEmail.trim(),
          isMain: true,
        },
      });

      await tx.user.create({
        data: {
          name: data.admin.name.trim(),
          email: data.admin.email.trim().toLowerCase(),
          passwordHash: data.admin.passwordHash,
          role: 'SUPERADMIN',
          isSuperadmin: true,
          sedeId: null,
        },
      });

      await tx.appSettings.upsert({
        where: { id: 1 },
        create: { id: 1, installed: true },
        update: { installed: true },
      });
    });
  }
}
