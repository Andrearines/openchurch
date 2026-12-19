import { PrismaPublicSiteRepository, type PublicSiteRepository } from '@/features/site/data/public-site-repository';
import type { PublicSede } from '@/features/site/domain/public-site';
import {
  PrismaPublicPostRepository,
  type PublicPostRepository,
  type PublishedPost,
} from '../data/public-post-repository';

export async function getPublishedPost(
  slug: string,
  scope: string | null,
  repository: PublicPostRepository = new PrismaPublicPostRepository(),
): Promise<PublishedPost | null> {
  return repository.findPublishedBySlug(slug, scope);
}

export async function getPublishedPostForSedeSlug(
  sedeSlug: string,
  postSlug: string,
  dependencies: {
    sites: PublicSiteRepository;
    posts: PublicPostRepository;
  } = { sites: new PrismaPublicSiteRepository(), posts: new PrismaPublicPostRepository() },
): Promise<{ sede: PublicSede; post: PublishedPost } | null> {
  const sede = await dependencies.sites.findBySlug(sedeSlug);
  if (!sede) return null;

  const post = await dependencies.posts.findPublishedBySlug(postSlug, sede.id);
  if (!post) return null;

  return { sede, post };
}
