import { PrismaPublicSiteRepository, type PublicSiteRepository } from '@/features/site/data/public-site-repository';
import type { PublicSede } from '@/features/site/domain/public-site';
import {
  PrismaPublicSermonRepository,
  type PublicSermonRepository,
  type PublishedSermon,
} from '../data/public-sermon-repository';

export async function getPublishedSermon(
  slug: string,
  scope: string | null,
  repository: PublicSermonRepository = new PrismaPublicSermonRepository(),
): Promise<PublishedSermon | null> {
  return repository.findPublishedBySlug(slug, scope);
}

export async function getPublishedSermonForSedeSlug(
  sedeSlug: string,
  sermonSlug: string,
  dependencies: {
    sites: PublicSiteRepository;
    sermons: PublicSermonRepository;
  } = { sites: new PrismaPublicSiteRepository(), sermons: new PrismaPublicSermonRepository() },
): Promise<{ sede: PublicSede; sermon: PublishedSermon } | null> {
  const sede = await dependencies.sites.findBySlug(sedeSlug);
  if (!sede) return null;

  const sermon = await dependencies.sermons.findPublishedBySlug(sermonSlug, sede.id);
  if (!sermon) return null;

  return { sede, sermon };
}
