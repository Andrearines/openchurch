import type { ActiveScope } from '../domain/active-scope';
import { NAV_ITEMS } from './nav-items';

export interface Breadcrumb {
  label: string;
  href?: string;
}

const ACTION_LABELS: Readonly<Record<string, string>> = {
  nuevo: 'Nuevo',
  editar: 'Editar',
};

/** Migas derivadas de la ruta real y del ámbito activo; sin etiquetas inventadas. */
export function buildBreadcrumbs(pathname: string | null, scope: ActiveScope): Breadcrumb[] {
  if (!pathname) return [];
  const segments = pathname.split('/').filter(Boolean);
  if (segments[0] !== 'admin') return [];

  const onRoot = pathname === '/admin' || pathname === '/admin/panel';
  const crumbs: Breadcrumb[] = [
    onRoot ? { label: 'Panel' } : { label: 'Panel', href: '/admin/panel' },
  ];
  if (onRoot) return crumbs;

  const section = NAV_ITEMS.find((item) => segments[1] === item.href.split('/').pop());
  if (!section) return crumbs;

  const rest = segments.slice(2);
  const trail: Breadcrumb[] = [
    { label: section.label, ...(rest.length > 0 ? { href: section.href } : {}) },
  ];

  let parentHref = section.href;
  rest.forEach((segment, index) => {
    const isSedeDeepLink =
      section.href === '/admin/sedes' && scope.kind === 'sede' && scope.slug === segment;
    const label = isSedeDeepLink ? scope.name : (ACTION_LABELS[segment] ?? 'Detalle');
    const href = `${parentHref}/${segment}`;
    const isLast = index === rest.length - 1;
    trail.push(isLast ? { label } : { label, href });
    parentHref = href;
  });

  return [...crumbs, ...trail];
}
