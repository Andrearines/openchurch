import { describe, expect, it } from 'vitest';
import { installRedirectFor } from './install-state';

describe('installRedirectFor', () => {
  it('envía a /setup las rutas públicas y de administración cuando no hay instalación', () => {
    expect(installRedirectFor('/', false)).toBe('/setup');
    expect(installRedirectFor('/web', false)).toBe('/setup');
    expect(installRedirectFor('/web/templo-principal', false)).toBe('/setup');
    expect(installRedirectFor('/admin/panel', false)).toBe('/setup');
  });

  it('permite /setup cuando no hay instalación', () => {
    expect(installRedirectFor('/setup', false)).toBeNull();
  });

  it('devuelve /setup a /admin/panel cuando ya está instalado', () => {
    expect(installRedirectFor('/setup', true)).toBe('/admin/panel');
  });

  it('envía la raíz a /web cuando ya está instalado', () => {
    expect(installRedirectFor('/', true)).toBe('/web');
  });

  it('deja pasar el resto de rutas cuando ya está instalado', () => {
    expect(installRedirectFor('/web', true)).toBeNull();
    expect(installRedirectFor('/admin/panel', true)).toBeNull();
    expect(installRedirectFor('/api/assets/logos/logo.png', true)).toBeNull();
  });
});
