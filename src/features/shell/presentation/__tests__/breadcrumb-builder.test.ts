import { describe, expect, it } from 'vitest';
import type { ActiveScope } from '../../domain/active-scope';
import { buildBreadcrumbs } from '../breadcrumb-builder';

const globalScope: ActiveScope = { kind: 'global' };
const sede: ActiveScope = { kind: 'sede', slug: 'central', sedeId: 'sede-1', name: 'Central' };

describe('buildBreadcrumbs', () => {
  it('en el panel muestra una sola miga sin enlace a sí misma', () => {
    expect(buildBreadcrumbs('/admin/panel', globalScope)).toEqual([{ label: 'Panel' }]);
    expect(buildBreadcrumbs('/admin', globalScope)).toEqual([{ label: 'Panel' }]);
  });

  it('deriva la sección real de NAV_ITEMS y enlaza el ascendiente', () => {
    expect(buildBreadcrumbs('/admin/usuarios', globalScope)).toEqual([
      { label: 'Panel', href: '/admin/panel' },
      { label: 'Usuarios' },
    ]);
  });

  it('nombra acciones conocidas y deja Detalle para identificadores opacos', () => {
    expect(buildBreadcrumbs('/admin/blog/nuevo', globalScope)).toEqual([
      { label: 'Panel', href: '/admin/panel' },
      { label: 'Blog', href: '/admin/blog' },
      { label: 'Nuevo' },
    ]);
    expect(buildBreadcrumbs('/admin/blog/abc123/editar', globalScope)).toEqual([
      { label: 'Panel', href: '/admin/panel' },
      { label: 'Blog', href: '/admin/blog' },
      { label: 'Detalle', href: '/admin/blog/abc123' },
      { label: 'Editar' },
    ]);
  });

  it('usa el nombre de la sede del ámbito en el deep-link real', () => {
    expect(buildBreadcrumbs('/admin/sedes/central', sede)).toEqual([
      { label: 'Panel', href: '/admin/panel' },
      { label: 'Sedes', href: '/admin/sedes' },
      { label: 'Central' },
    ]);
    expect(buildBreadcrumbs('/admin/sedes/otra', sede)).toEqual([
      { label: 'Panel', href: '/admin/panel' },
      { label: 'Sedes', href: '/admin/sedes' },
      { label: 'Detalle' },
    ]);
  });

  it('no inventa migas para secciones desconocidas ni para rutas públicas', () => {
    expect(buildBreadcrumbs('/admin/raro', globalScope)).toEqual([
      { label: 'Panel', href: '/admin/panel' },
    ]);
    expect(buildBreadcrumbs('/web/blog', globalScope)).toEqual([]);
    expect(buildBreadcrumbs(null, globalScope)).toEqual([]);
  });
});
