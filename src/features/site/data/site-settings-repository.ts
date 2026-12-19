import { prisma } from '@/lib/db/prisma-client';
import type { SiteSettings } from '../domain/site-settings';

export interface SiteSettingsRepository {
  find(): Promise<SiteSettings | null>;
  update(settings: SiteSettings): Promise<void>;
}

export class PrismaSiteSettingsRepository implements SiteSettingsRepository {
  async find(): Promise<SiteSettings | null> {
    return prisma.churchSettings.findFirst({ orderBy: { createdAt: 'asc' } });
  }

  async update(settings: SiteSettings): Promise<void> {
    const current = await prisma.churchSettings.findFirst({
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    if (!current) throw new Error('No hay configuración de la iglesia.');

    await prisma.churchSettings.update({
      where: { id: current.id },
      data: {
        name: settings.name,
        contactEmail: settings.contactEmail,
        phone: settings.phone,
        currency: settings.currency,
        timezone: settings.timezone,
        logoKey: settings.logoKey,
        logoMime: settings.logoMime,
        logoSize: settings.logoSize,
      },
    });
  }
}
