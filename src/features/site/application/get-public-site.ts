import {
  PrismaPublicSiteImageRepository,
  PrismaPublicSiteRepository,
  type PublicSiteImageRepository,
  type PublicSiteRepository,
} from '../data/public-site-repository';
import type { PublicSede, PublicSite } from '../domain/public-site';
import { groupSiteImages, type SiteImageGalleries } from '../domain/site-image';

export interface PublicSedeSite {
  sede: PublicSede;
  churchName: string;
  contactEmail: string;
  phone: string | null;
}

export async function getPublicSite(
  repository: PublicSiteRepository = new PrismaPublicSiteRepository(),
): Promise<PublicSite | null> {
  const church = await repository.findChurch();
  if (!church) return null;

  return { ...church, sedes: await repository.listSedes() };
}

export async function getSiteImageGalleries(
  repository: PublicSiteImageRepository = new PrismaPublicSiteImageRepository(),
): Promise<SiteImageGalleries> {
  return groupSiteImages(await repository.list());
}

export async function getPublicSiteForSede(
  slug: string,
  repository: PublicSiteRepository = new PrismaPublicSiteRepository(),
): Promise<PublicSedeSite | null> {
  const [sede, church] = await Promise.all([
    repository.findBySlug(slug),
    repository.findChurch(),
  ]);
  if (!sede || !church) return null;

  return {
    sede,
    churchName: church.name,
    contactEmail: church.contactEmail,
    phone: church.phone,
  };
}
