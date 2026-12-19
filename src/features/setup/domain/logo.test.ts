import { describe, expect, it } from 'vitest';
import { MAX_LOGO_BYTES, validateLogo } from './logo';

describe('validateLogo', () => {
  it('permite PNG, JPEG y WebP dentro del límite', () => {
    expect(validateLogo({ fileName: 'a.png', mime: 'image/png', size: 1000 })).toBeNull();
    expect(validateLogo({ fileName: 'a.jpg', mime: 'image/jpeg', size: 1000 })).toBeNull();
    expect(validateLogo({ fileName: 'a.webp', mime: 'image/webp', size: 1000 })).toBeNull();
  });

  it('rechaza SVG con un mensaje claro', () => {
    expect(validateLogo({ fileName: 'a.svg', mime: 'image/svg+xml', size: 100 })).toMatch(/SVG/);
  });

  it('rechaza otros formatos', () => {
    expect(validateLogo({ fileName: 'a.gif', mime: 'image/gif', size: 100 })).toMatch(/Formato/);
  });

  it('rechaza archivos vacíos y mayores a 2 MB', () => {
    expect(validateLogo({ fileName: 'a.png', mime: 'image/png', size: 0 })).toMatch(/vacío/);
    expect(
      validateLogo({ fileName: 'a.png', mime: 'image/png', size: MAX_LOGO_BYTES + 1 }),
    ).toMatch(/2 MB/);
  });

  it('acepta la ausencia de logo', () => {
    expect(validateLogo(null)).toBeNull();
  });
});
