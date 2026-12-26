import { describe, expect, it } from 'vitest';
import {
  siteImageFileBytes,
  siteImageSignatureLength,
} from '../../__tests__/site-image-file-fixtures';
import {
  ALLOWED_SITE_IMAGE_MIMES,
  MAX_SITE_IMAGE_BYTES,
  SITE_IMAGE_SLOTS,
  SITE_IMAGE_SLOT_CATALOG,
  emptySiteImageGalleries,
  firstSiteImage,
  groupAdminSiteImages,
  groupSiteImages,
  isSiteImageSlot,
  resolveGalleriesWithGlobalFallback,
  siteImageExtension,
  siteImageObjectKey,
  siteImageUrl,
  toPublicSiteImage,
  toSiteImage,
  validateSiteImageAlt,
  validateSiteImageFile,
  validateSiteImageOrder,
  validateSiteImageUpload,
  type PublicSiteImage,
  type SiteImage,
  type SiteImageFile,
} from '../site-image';

const NOW = new Date('2026-12-19T10:00:00.000Z');

function file(overrides: Partial<SiteImageFile> = {}): SiteImageFile {
  const mime = overrides.mime ?? 'image/png';
  const size = overrides.size ?? Math.max(8, siteImageSignatureLength(mime));
  const bytes = overrides.bytes ?? siteImageFileBytes(mime, size);
  return { fileName: 'foto.png', mime, size, bytes, ...overrides };
}

function row(overrides: Partial<PublicSiteImage> = {}): PublicSiteImage {
  return {
    id: 'img-1',
    slot: 'hero',
    objectKey: 'site/abc.png',
    mime: 'image/png',
    alt: 'Comunidad reunida',
    position: 0,
    url: '/api/assets/site/abc.png',
    ...overrides,
  };
}

function record(overrides: Partial<SiteImage> = {}): SiteImage {
  return {
    id: 'img-1',
    settingsId: 'church-1',
    sedeId: null,
    slot: 'hero',
    objectKey: 'site/abc.png',
    mime: 'image/png',
    size: 8,
    alt: 'Comunidad reunida',
    position: 0,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

describe('catálogo de galerías', () => {
  it('define exactamente los seis slots globales con etiqueta y descripción', () => {
    expect(SITE_IMAGE_SLOTS).toEqual(['hero', 'sermons', 'events', 'blog', 'projects', 'giving']);
    expect(SITE_IMAGE_SLOT_CATALOG.map((entry) => entry.slot)).toEqual(SITE_IMAGE_SLOTS);
    expect(SITE_IMAGE_SLOT_CATALOG.every((entry) => entry.label && entry.description)).toBe(true);
  });

  it('reconoce solo slots del catálogo', () => {
    expect(isSiteImageSlot('giving')).toBe(true);
    expect(isSiteImageSlot('sede-1')).toBe(false);
    expect(isSiteImageSlot('Hero')).toBe(false);
  });

  it('construye claves site/<id>.<ext> y URLs de assets', () => {
    expect(siteImageExtension('image/jpeg')).toBe('jpg');
    expect(siteImageExtension('image/webp')).toBe('webp');
    expect(siteImageExtension('image/png')).toBe('png');
    expect(siteImageObjectKey('abc', 'image/webp')).toBe('site/abc.webp');
    expect(siteImageUrl('site/abc.webp')).toBe('/api/assets/site/abc.webp');
  });
});

describe('mappers a DTO', () => {
  it('convierte una fila de BD en entidad y descarta slots desconocidos', () => {
    expect(toSiteImage(record())).toEqual(record());
    expect(toSiteImage({ ...record(), slot: 'inventado' })).toBeNull();
  });

  it('convierte a DTO público sin exponer settingsId, tamaño ni sede', () => {
    const dto = toPublicSiteImage({ ...row(), sedeId: 'sede-1' });
    expect(dto).toEqual(row());
    expect(dto).not.toHaveProperty('settingsId');
    expect(dto).not.toHaveProperty('size');
    expect(dto).not.toHaveProperty('sedeId');
    expect(toPublicSiteImage({ ...row(), sedeId: null, slot: 'inventado' })).toBeNull();
  });
});

describe('galerías ordenadas', () => {
  it('un estado vacío tiene los seis slots sin imágenes inventadas', () => {
    const galleries = emptySiteImageGalleries();
    expect(Object.keys(galleries)).toEqual(SITE_IMAGE_SLOTS);
    expect(SITE_IMAGE_SLOTS.every((slot) => galleries[slot].length === 0)).toBe(true);
    expect(firstSiteImage(galleries.hero)).toBeNull();
  });

  it('agrupa por slot y ordena por position con desempate determinista', () => {
    const images = [
      row({ id: 'b', position: 1, slot: 'blog', alt: 'Segunda' }),
      row({ id: 'a', position: 0, slot: 'blog', alt: 'Primera' }),
      row({ id: 'c', position: 0, slot: 'blog', alt: 'Desempate' }),
      row({ id: 'h', position: 0, slot: 'hero' }),
    ];
    const galleries = groupSiteImages(images);

    expect(galleries.blog.map((image) => image.id)).toEqual(['a', 'c', 'b']);
    expect(firstSiteImage(galleries.blog)?.alt).toBe('Primera');
    expect(galleries.hero).toHaveLength(1);
    expect(galleries.giving).toHaveLength(0);
  });

  it('agrupa las entidades de administración con el mismo orden determinista', () => {
    const grouped = groupAdminSiteImages([
      record({ id: 'b', slot: 'blog', position: 1 }),
      record({ id: 'a', slot: 'blog', position: 0 }),
      record({ id: 'h', slot: 'hero', position: 0 }),
    ]);

    expect(grouped.blog.map((image) => image.id)).toEqual(['a', 'b']);
    expect(grouped.hero.map((image) => image.id)).toEqual(['h']);
    expect(grouped.giving).toEqual([]);
  });

  it('resuelve el respaldo global por slot: sede propia si existe, global si está vacía', () => {
    const sedeGalleries = {
      ...emptySiteImageGalleries(),
      hero: [row({ id: 'sede-hero', alt: 'Hero de sede' })],
    };
    const globalGalleries = {
      ...emptySiteImageGalleries(),
      hero: [row({ id: 'global-hero', alt: 'Hero global' })],
      events: [row({ id: 'global-events', slot: 'events', alt: 'Eventos globales' })],
    };

    const resolved = resolveGalleriesWithGlobalFallback(sedeGalleries, globalGalleries);

    expect(resolved.hero.map((image) => image.id)).toEqual(['sede-hero']);
    expect(resolved.events.map((image) => image.id)).toEqual(['global-events']);
    expect(resolved.blog).toEqual([]);
    expect(resolved.sermons).toEqual([]);
    expect(resolved.projects).toEqual([]);
    expect(resolved.giving).toEqual([]);
  });
});

describe('validación de imagen y alt', () => {
  it('acepta PNG, JPEG y WebP de hasta 2 MB', () => {
    for (const mime of ALLOWED_SITE_IMAGE_MIMES) {
      expect(validateSiteImageFile(file({ mime }))).toBeNull();
    }
    expect(validateSiteImageFile(file({ size: MAX_SITE_IMAGE_BYTES }))).toBeNull();
  });

  it.each<[string, SiteImageFile | null, RegExp]>([
    ['sin archivo', null, /Selecciona una imagen/],
    ['archivo vacío', file({ size: 0 }), /está vacío/],
    ['SVG', file({ mime: 'image/svg+xml' }), /SVG no son compatibles/],
    ['MIME no admitido', file({ mime: 'application/pdf' }), /Formato no admitido/],
    ['más de 2 MB', file({ size: MAX_SITE_IMAGE_BYTES + 1 }), /no puede superar 2 MB/],
    ['bytes incompletos', file({ size: 8, bytes: new Uint8Array(3) }), /incompleto/],
  ])('rechaza %s', (_name, input, error) => {
    expect(validateSiteImageFile(input)).toMatch(error);
  });

  it('rechaza un SVG renombrado y una firma que no coincide con el MIME declarado', () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const renamed: SiteImageFile = {
      fileName: 'foto.png',
      mime: 'image/png',
      size: svg.length,
      bytes: svg,
    };

    expect(validateSiteImageFile(renamed)).toMatch(/Formato no admitido/);
    expect(validateSiteImageFile({ ...file(), mime: 'image/jpeg' })).toMatch(
      /Formato no admitido/,
    );
  });

  it('rechaza un archivo ausente y un alt vacío o solo espacios', () => {
    expect(validateSiteImageFile(null)).toMatch(/Selecciona una imagen/);
    expect(validateSiteImageAlt('   ')).toEqual({ error: expect.stringMatching(/Describe la imagen/) });
    expect(validateSiteImageAlt('  Comunidad reunida  ')).toEqual({ alt: 'Comunidad reunida' });
  });

  it('valida slot, alt y archivo antes de cualquier escritura', () => {
    expect(validateSiteImageUpload({ file: file(), slot: 'desconocido', alt: 'Foto' })).toEqual({
      error: expect.stringMatching(/galería no existe/),
    });
    expect(validateSiteImageUpload({ file: file(), slot: 'hero', alt: '' })).toEqual({
      error: expect.stringMatching(/Describe la imagen/),
    });
    expect(
      validateSiteImageUpload({ file: file({ mime: 'image/svg+xml' }), slot: 'hero', alt: 'Foto' }),
    ).toEqual({ error: expect.stringMatching(/SVG/) });

    expect(validateSiteImageUpload({ file: file(), slot: 'giving', alt: '  Ofrendas  ' })).toEqual({
      fields: { file: file(), slot: 'giving', alt: 'Ofrendas' },
    });
  });
});

describe('validación de orden', () => {
  const images = [record({ id: 'a', position: 0 }), record({ id: 'b', position: 1 })];

  it('acepta una permutación completa y única', () => {
    expect(validateSiteImageOrder(['b', 'a'], images)).toBeNull();
  });

  it.each<[string[], string]>([
    [['a'], 'longitud distinta'],
    [['a', 'a'], 'repetidos'],
    [['a', 'c'], 'id ajeno al slot'],
  ])('rechaza %s (%s)', (ids, _reason) => {
    expect(validateSiteImageOrder(ids, images)).toBe('El orden no coincide con la galería.');
  });
});
