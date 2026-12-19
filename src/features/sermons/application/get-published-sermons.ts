import { PrismaPublicSiteRepository, type PublicSiteRepository } from '@/features/site/data/public-site-repository';
import type { PublicSede } from '@/features/site/domain/public-site';
import {
  PrismaPublicSermonRepository,
  type PublicSermonRepository,
  type PublishedSermon,
} from '../data/public-sermon-repository';

export async function getPublishedSermons(
  scope: string | null,
  repository: PublicSermonRepository = new PrismaPublicSermonRepository(),
): Promise<PublishedSermon[]> {
  return repository.listPublished(scope);
}

export async function getPublishedSermonsForSedeSlug(
  sedeSlug: string,
  dependencies: {
    sites: PublicSiteRepository;
    sermons: PublicSermonRepository;
  } = { sites: new PrismaPublicSiteRepository(), sermons: new PrismaPublicSermonRepository() },
): Promise<{ sede: PublicSede; sermons: PublishedSermon[] } | null> {
  const sede = await dependencies.sites.findBySlug(sedeSlug);
  if (!sede) return null;

  return { sede, sermons: await dependencies.sermons.listPublished(sede.id) };
}
