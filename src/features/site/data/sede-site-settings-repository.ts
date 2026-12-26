import { prisma } from '@/lib/db/prisma-client';
import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  SedeSiteSettings,
  SedeSiteSettingsFields,
} from '../domain/sede-site-settings';

type Client = PrismaClient | Prisma.TransactionClient;

export interface SedeSiteSettingsRepository {
  find(sedeId: string): Promise<SedeSiteSettings | null>;
  update(sedeId: string, fields: SedeSiteSettingsFields): Promise<void>;
}

export class PrismaSedeSiteSettingsRepository implements SedeSiteSettingsRepository {
  private readonly client: Client;

  constructor(client: Client = prisma) {
    this.client = client;
  }

  async find(sedeId: string): Promise<SedeSiteSettings | null> {
    const row = await this.client.sede.findUnique({
      where: { id: sedeId },
      select: {
        id: true,
        siteTitle: true,
        contactEmail: true,
        phone: true,
      },
    });
    if (!row) return null;
    return {
      sedeId: row.id,
      siteTitle: row.siteTitle,
      contactEmail: row.contactEmail,
      phone: row.phone,
    };
  }

  async update(sedeId: string, fields: SedeSiteSettingsFields): Promise<void> {
    const updated = await this.client.sede.updateMany({
      where: { id: sedeId },
      data: {
        siteTitle: fields.siteTitle,
        contactEmail: fields.contactEmail,
        phone: fields.phone,
      },
    });
    if (updated.count !== 1) throw new Error('No encontramos esa sede.');
  }
}
