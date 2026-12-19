import { describe, expect, it } from 'vitest';
import { publicLogoUrl, publicSedeLocation, publicSedeUrl } from '../public-site';
import { sedeFixture } from '../../__tests__/fixtures';

describe('dominio del sitio público', () => {
  it('compone la URL del logo servido desde RustFS', () => {
    expect(publicLogoUrl('logos/gracia.png')).toBe('/api/assets/logos/gracia.png');
    expect(publicLogoUrl(null)).toBeNull();
  });

  it('compone enlaces y ubicación de la sede sin inventar datos', () => {
    expect(publicSedeUrl(sedeFixture)).toBe('/web/templo-principal');
    expect(publicSedeLocation(sedeFixture)).toBe('Bogotá');
    expect(
      publicSedeLocation({ ...sedeFixture, location: null, city: null, address: null }),
    ).toBe('Ubicación por anunciar');
  });
});
