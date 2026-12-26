import {
  PrismaPublicSiteImageRepository,
  PrismaPublicSiteRepository,
  type PublicSiteImageRepository,
  type PublicSiteRepository,
} from '../data/public-site-repository';
import { resolveSedeSiteTexts } from '../domain/sede-site-settings';
import type { PublicSede, PublicSite } from '../domain/public-site';
import {
  groupSiteImages,
  resolveGalleriesWithGlobalFallback,
  type SiteImageGalleries,
} from '../domain/site-image';

export interface PublicSedeSite {
  sede: PublicSede;
  churchName: string;
  siteName: string;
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
  scope: string | null = null,
  repository: PublicSiteImageRepository = new PrismaPublicSiteImageRepository(),
): Promise<SiteImageGalleries> {
  if (scope === null) {
    return groupSiteImages(await repository.list(null));
  }

  const [sedeImages, globalImages] = await Promise.all([
    repository.list(scope),
    repository.list(null),
  ]);

  return resolveGalleriesWithGlobalFallback(
    groupSiteImages(sedeImages),
    groupSiteImages(globalImages),
  );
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

  const texts = resolveSedeSiteTexts(sede, church);
  return {
    sede,
    churchName: church.name,
    siteName: texts.name,
    contactEmail: texts.contactEmail,
    phone: texts.phone,
  };
}
