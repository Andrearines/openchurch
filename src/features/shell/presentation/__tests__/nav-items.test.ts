import { describe, expect, it } from 'vitest';
import { isNavItemActive, NAV_ITEMS } from '../nav-items';

describe('NAV_ITEMS', () => {
  it('es una única fuente de destinos con iconos y rutas no repetidas', () => {
    expect(NAV_ITEMS).toHaveLength(10);
    expect(new Set(NAV_ITEMS.map((item) => item.href)).size).toBe(NAV_ITEMS.length);
    for (const item of NAV_ITEMS) {
      expect(item.href.startsWith('/admin/')).toBe(true);
      expect(item.icon).toBeTruthy();
      expect(item.label.length).toBeGreaterThan(0);
    }
  });
});

describe('isNavItemActive', () => {
  it('marca la ruta exacta y la raíz del panel', () => {
    expect(isNavItemActive('/admin/panel', '/admin/panel')).toBe(true);
    expect(isNavItemActive('/admin', '/admin/panel')).toBe(true);
    expect(isNavItemActive('/admin/panel', '/admin/sedes')).toBe(false);
  });

  it('marca el padre en deep-links sin marcar hermanos', () => {
    expect(isNavItemActive('/admin/sedes/central', '/admin/sedes')).toBe(true);
    expect(isNavItemActive('/admin/blog/nuevo', '/admin/blog')).toBe(true);
    expect(isNavItemActive('/admin/blog/nuevo', '/admin/predicas')).toBe(false);
    expect(isNavItemActive('/admin/sedesx', '/admin/sedes')).toBe(false);
  });

  it('no marca nada cuando no hay ruta (fuera del router)', () => {
    expect(isNavItemActive(null, '/admin/panel')).toBe(false);
  });
});
