import { PrismaPublicSiteRepository, type PublicSiteRepository } from '@/features/site/data/public-site-repository';
import type { PublicSede } from '@/features/site/domain/public-site';
import {
  PrismaPublicPostRepository,
  type PublicPostRepository,
  type PublishedPost,
} from '../data/public-post-repository';

export async function getPublishedPosts(
  scope: string | null,
  repository: PublicPostRepository = new PrismaPublicPostRepository(),
): Promise<PublishedPost[]> {
  return repository.listPublished(scope);
}

export async function getPublishedPostsForSedeSlug(
  sedeSlug: string,
  dependencies: {
    sites: PublicSiteRepository;
    posts: PublicPostRepository;
  } = { sites: new PrismaPublicSiteRepository(), posts: new PrismaPublicPostRepository() },
): Promise<{ sede: PublicSede; posts: PublishedPost[] } | null> {
  const sede = await dependencies.sites.findBySlug(sedeSlug);
  if (!sede) return null;

  return { sede, posts: await dependencies.posts.listPublished(sede.id) };
}
