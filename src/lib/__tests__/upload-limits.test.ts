import { describe, expect, it } from 'vitest';
import {
  IMAGE_EMPTY_ERROR,
  IMAGE_FORMAT_ERROR,
  IMAGE_SVG_ERROR,
  IMAGE_TOO_LARGE_ERROR,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_MB,
  validateImageFileForUpload,
  validateImageFormData,
} from '../upload-limits';

describe('límites de subida de imágenes', () => {
  it('fija un límite global único de 5 MB', () => {
    expect(MAX_IMAGE_MB).toBe(5);
    expect(MAX_IMAGE_BYTES).toBe(5 * 1024 * 1024);
    expect(IMAGE_TOO_LARGE_ERROR).toBe('La imagen no puede superar 5 MB.');
  });

  it('acepta exactamente 5 MB y rechaza un byte más', () => {
    const atLimit = { name: 'foto.png', type: 'image/png', size: MAX_IMAGE_BYTES };
    const overLimit = { ...atLimit, size: MAX_IMAGE_BYTES + 1 };

    expect(validateImageFileForUpload(atLimit)).toBeNull();
    expect(validateImageFileForUpload(overLimit)).toBe(IMAGE_TOO_LARGE_ERROR);
  });

  it('rechaza SVG, formatos no admitidos, archivos vacíos y acepta la ausencia de archivo', () => {
    expect(
      validateImageFileForUpload({ name: 'logo.svg', type: 'image/svg+xml', size: 10 }),
    ).toBe(IMAGE_SVG_ERROR);
    expect(
      validateImageFileForUpload({ name: 'doc.pdf', type: 'application/pdf', size: 10 }),
    ).toBe(IMAGE_FORMAT_ERROR);
    expect(
      validateImageFileForUpload({ name: 'vacia.png', type: 'image/png', size: 0 }),
    ).toBe(IMAGE_EMPTY_ERROR);
    expect(validateImageFileForUpload(null)).toBeNull();
  });

  it('valida el archivo del FormData sin confundir un input vacío con un archivo inválido', () => {
    const empty = new FormData();
    expect(validateImageFormData(empty, 'cover')).toBeNull();

    const blankFile = new FormData();
    blankFile.set('cover', new File([], '', { type: 'application/octet-stream' }));
    expect(validateImageFormData(blankFile, 'cover')).toBeNull();

    const large = new FormData();
    large.set(
      'cover',
      new File([new Uint8Array([1])], 'grande.png', { type: 'image/png' }),
    );
    Object.defineProperty(large.get('cover'), 'size', { value: MAX_IMAGE_BYTES + 1 });
    expect(validateImageFormData(large, 'cover')).toBe(IMAGE_TOO_LARGE_ERROR);

    const valid = new FormData();
    valid.set('cover', new File([new Uint8Array([1])], 'ok.webp', { type: 'image/webp' }));
    expect(validateImageFormData(valid, 'cover')).toBeNull();
  });
});
