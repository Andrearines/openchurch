import { prisma } from '@/lib/db/prisma-client';
import { toPublicSiteImage, type PublicSiteImage } from '../domain/site-image';
import type { PublicSede, PublicSite } from '../domain/public-site';

type PublicChurch = Omit<PublicSite, 'sedes'>;

export interface PublicSiteRepository {
  findChurch(): Promise<PublicChurch | null>;
  findBySlug(slug: string): Promise<PublicSede | null>;
  listSedes(): Promise<PublicSede[]>;
}

export interface PublicSiteImageRepository {
  list(scope: string | null): Promise<PublicSiteImage[]>;
}

const churchSelect = {
  name: true,
  contactEmail: true,
  phone: true,
  currency: true,
  timezone: true,
  logoKey: true,
} as const;

const sedeSelect = {
  id: true,
  name: true,
  slug: true,
  location: true,
  city: true,
  address: true,
  pastorName: true,
  pastorEmail: true,
  logoKey: true,
  siteTitle: true,
  contactEmail: true,
  phone: true,
} as const;

export class PrismaPublicSiteRepository implements PublicSiteRepository {
  async findChurch(): Promise<PublicChurch | null> {
    return prisma.churchSettings.findFirst({
      orderBy: { createdAt: 'asc' },
      select: churchSelect,
    });
  }

  async findBySlug(slug: string): Promise<PublicSede | null> {
    return prisma.sede.findUnique({ where: { slug }, select: sedeSelect });
  }

  async listSedes(): Promise<PublicSede[]> {
    return prisma.sede.findMany({ orderBy: { createdAt: 'asc' }, select: sedeSelect });
  }
}

export class PrismaPublicSiteImageRepository implements PublicSiteImageRepository {
  async list(scope: string | null): Promise<PublicSiteImage[]> {
    const rows = await prisma.siteImage.findMany({
      where: { sedeId: scope },
      select: {
        id: true,
        sedeId: true,
        slot: true,
        objectKey: true,
        mime: true,
        alt: true,
        position: true,
      },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });

    return rows
      .map(toPublicSiteImage)
      .filter((image): image is PublicSiteImage => image !== null);
  }
}
