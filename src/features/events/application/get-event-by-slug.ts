import { PrismaPublicSiteRepository, type PublicSiteRepository } from '@/features/site/data/public-site-repository';
import type { PublicSede } from '@/features/site/domain/public-site';
import {
  PrismaPublicEventRepository,
  type PublicEvent,
  type PublicEventRepository,
} from '../data/public-event-repository';

interface Dependencies {
  events: PublicEventRepository;
  sites: PublicSiteRepository;
}

const defaultDependencies: Dependencies = {
  events: new PrismaPublicEventRepository(),
  sites: new PrismaPublicSiteRepository(),
};

export async function getEventBySlug(
  slug: string,
  scope: string | null,
  dependencies: Dependencies = defaultDependencies,
): Promise<{ event: PublicEvent; timezone: string } | null> {
  const event = await dependencies.events.findPublishedBySlug(slug, scope);
  if (!event) return null;

  const church = await dependencies.sites.findChurch();
  return { event, timezone: church?.timezone ?? 'UTC' };
}

export async function getEventBySlugForSedeSlug(
  sedeSlug: string,
  eventSlug: string,
  dependencies: Dependencies = defaultDependencies,
): Promise<{ sede: PublicSede; event: PublicEvent; timezone: string } | null> {
  const sede = await dependencies.sites.findBySlug(sedeSlug);
  if (!sede) return null;

  const result = await getEventBySlug(eventSlug, sede.id, dependencies);
  if (!result) return null;

  return { sede, ...result };
}
