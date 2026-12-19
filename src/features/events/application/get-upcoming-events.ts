import { PrismaPublicSiteRepository, type PublicSiteRepository } from '@/features/site/data/public-site-repository';
import type { PublicSede } from '@/features/site/domain/public-site';
import {
  PrismaPublicEventRepository,
  type PublicEvent,
  type PublicEventRepository,
} from '../data/public-event-repository';

export interface UpcomingEventsView {
  events: PublicEvent[];
  timezone: string;
  churchName: string;
}

interface Dependencies {
  events: PublicEventRepository;
  sites: PublicSiteRepository;
}

const defaultDependencies: Dependencies = {
  events: new PrismaPublicEventRepository(),
  sites: new PrismaPublicSiteRepository(),
};

export async function getUpcomingEvents(
  scope: string | null,
  from: Date,
  to: Date,
  dependencies: Dependencies = defaultDependencies,
): Promise<UpcomingEventsView> {
  const [events, church] = await Promise.all([
    dependencies.events.listPublished(scope, from, to),
    dependencies.sites.findChurch(),
  ]);

  return {
    events,
    timezone: church?.timezone ?? 'UTC',
    churchName: church?.name ?? 'OpenChurch',
  };
}

export async function getUpcomingEventsForSedeSlug(
  sedeSlug: string,
  from: Date,
  to: Date,
  dependencies: Dependencies = defaultDependencies,
): Promise<{ sede: PublicSede; events: PublicEvent[]; timezone: string } | null> {
  const sede = await dependencies.sites.findBySlug(sedeSlug);
  if (!sede) return null;

  const view = await getUpcomingEvents(sede.id, from, to, dependencies);
  return { sede, events: view.events, timezone: view.timezone };
}
