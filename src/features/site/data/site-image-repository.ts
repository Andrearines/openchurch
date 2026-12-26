import { prisma } from '@/lib/db/prisma-client';
import type { Prisma, PrismaClient } from '@prisma/client';
import { toSiteImage, type SiteImage, type SiteImageRecord, type SiteImageSlot } from '../domain/site-image';

type Client = PrismaClient | Prisma.TransactionClient;

export interface SiteImageCreateData {
  settingsId: string;
  sedeId: string | null;
  slot: SiteImageSlot;
  objectKey: string;
  mime: string;
  size: number;
  alt: string;
  position: number;
}

export interface SiteImageRepository {
  findSettingsId(): Promise<string | null>;
  list(scope: string | null): Promise<SiteImage[]>;
  listBySlot(slot: SiteImageSlot, scope: string | null): Promise<SiteImage[]>;
  findById(id: string): Promise<SiteImage | null>;
  create(data: SiteImageCreateData): Promise<SiteImage>;
  updateAlt(id: string, alt: string, scope: string | null): Promise<SiteImage | null>;
  reorder(slot: SiteImageSlot, ids: readonly string[], scope: string | null): Promise<void>;
  delete(id: string, scope: string | null): Promise<SiteImage | null>;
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

  async list(scope: string | null): Promise<SiteImage[]> {
    const rows = await this.client.siteImage.findMany({
      where: { sedeId: scope },
      orderBy: [...deterministicOrder],
    });
    return knownImages(rows);
  }

  async listBySlot(slot: SiteImageSlot, scope: string | null): Promise<SiteImage[]> {
    const rows = await this.client.siteImage.findMany({
      where: { slot, sedeId: scope },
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

  async updateAlt(id: string, alt: string, scope: string | null): Promise<SiteImage | null> {
    const updated = await this.client.siteImage.updateMany({
      where: { id, sedeId: scope },
      data: { alt },
    });
    if (updated.count !== 1) return null;

    const row = await this.client.siteImage.findUnique({ where: { id } });
    return row ? toSiteImage(row) : null;
  }

  private async writeOrder(
    client: Client,
    slot: SiteImageSlot,
    ids: readonly string[],
    scope: string | null,
  ): Promise<void> {
    for (let index = 0; index < ids.length; index++) {
      await client.siteImage.updateMany({
        where: { id: ids[index], slot, sedeId: scope },
        data: { position: index },
      });
    }
  }

  async reorder(slot: SiteImageSlot, ids: readonly string[], scope: string | null): Promise<void> {
    if ('$transaction' in this.client) {
      await this.client.$transaction(async (tx) => this.writeOrder(tx, slot, ids, scope));
      return;
    }
    await this.writeOrder(this.client, slot, ids, scope);
  }

  async delete(id: string, scope: string | null): Promise<SiteImage | null> {
    const current = await this.findById(id);
    if (!current || current.sedeId !== scope) return null;

    const deleted = await this.client.siteImage.deleteMany({ where: { id, sedeId: scope } });
    if (deleted.count !== 1) return null;
    return current;
  }
}
