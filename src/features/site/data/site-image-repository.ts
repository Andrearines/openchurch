import { prisma } from '@/lib/db/prisma-client';
import type { Prisma, PrismaClient } from '@prisma/client';
import { toSiteImage, type SiteImage, type SiteImageRecord, type SiteImageSlot } from '../domain/site-image';

type Client = PrismaClient | Prisma.TransactionClient;

export interface SiteImageCreateData {
  settingsId: string;
  slot: SiteImageSlot;
  objectKey: string;
  mime: string;
  size: number;
  alt: string;
  position: number;
}

export interface SiteImageRepository {
  findSettingsId(): Promise<string | null>;
  list(): Promise<SiteImage[]>;
  listBySlot(slot: SiteImageSlot): Promise<SiteImage[]>;
  findById(id: string): Promise<SiteImage | null>;
  create(data: SiteImageCreateData): Promise<SiteImage>;
  updateAlt(id: string, alt: string): Promise<SiteImage | null>;
  reorder(slot: SiteImageSlot, ids: readonly string[]): Promise<void>;
  delete(id: string): Promise<SiteImage | null>;
}

const deterministicOrder = [{ position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }] as const;

function knownImages(rows: readonly SiteImageRecord[]): SiteImage[] {
  return rows.map(toSiteImage).filter((image): image is SiteImage => image !== null);
}

export class PrismaSiteImageRepository implements SiteImageRepository {
  private readonly client: Client;

  constructor(client: Client = prisma) {
    this.client = client;
  }

  async findSettingsId(): Promise<string | null> {
    const settings = await this.client.churchSettings.findFirst({
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    return settings?.id ?? null;
  }

  async list(): Promise<SiteImage[]> {
    const rows = await this.client.siteImage.findMany({ orderBy: [...deterministicOrder] });
    return knownImages(rows);
  }

  async listBySlot(slot: SiteImageSlot): Promise<SiteImage[]> {
    const rows = await this.client.siteImage.findMany({
      where: { slot },
      orderBy: [...deterministicOrder],
    });
    return knownImages(rows);
  }

  async findById(id: string): Promise<SiteImage | null> {
    const row = await this.client.siteImage.findUnique({ where: { id } });
    return row ? toSiteImage(row) : null;
  }

  async create(data: SiteImageCreateData): Promise<SiteImage> {
    const row = await this.client.siteImage.create({ data });
    const image = toSiteImage(row);
    if (!image) throw new Error('Slot de imagen desconocido.');
    return image;
  }

  async updateAlt(id: string, alt: string): Promise<SiteImage | null> {
    const current = await this.findById(id);
    if (!current) return null;

    const row = await this.client.siteImage.update({ where: { id }, data: { alt } });
    return toSiteImage(row);
  }

  private async writeOrder(client: Client, slot: SiteImageSlot, ids: readonly string[]): Promise<void> {
    for (let index = 0; index < ids.length; index++) {
      await client.siteImage.updateMany({
        where: { id: ids[index], slot },
        data: { position: index },
      });
    }
  }

  async reorder(slot: SiteImageSlot, ids: readonly string[]): Promise<void> {
    if ('$transaction' in this.client) {
      await this.client.$transaction(async (tx) => this.writeOrder(tx, slot, ids));
      return;
    }
    await this.writeOrder(this.client, slot, ids);
  }

  async delete(id: string): Promise<SiteImage | null> {
    const current = await this.findById(id);
    if (!current) return null;

    await this.client.siteImage.delete({ where: { id } });
    return current;
  }
}
