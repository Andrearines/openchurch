export const MAX_IMAGE_MB = 5;

export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;

export const ALLOWED_IMAGE_MIMES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export const IMAGE_TOO_LARGE_ERROR = `La imagen no puede superar ${MAX_IMAGE_MB} MB.`;

export const IMAGE_FORMAT_ERROR = 'Formato no admitido. Usa PNG, JPEG o WebP.';

export const IMAGE_SVG_ERROR = 'Los SVG no son compatibles. Sube un PNG, JPEG o WebP.';

export const IMAGE_EMPTY_ERROR = 'El archivo está vacío.';

export interface UploadImageMetadata {
  name?: string;
  type: string;
  size: number;
}

/**
 * Validación ligera para el navegador: replica en cliente las reglas de
 * tamaño, formato y archivo vacío. El servidor sigue comprobando los bytes
 * reales del archivo.
 */
export function validateImageFileForUpload(file: UploadImageMetadata | null): string | null {
  if (!file) return null;
  if (file.type === 'image/svg+xml') return IMAGE_SVG_ERROR;
  if (!ALLOWED_IMAGE_MIMES.some((mime) => mime === file.type)) return IMAGE_FORMAT_ERROR;
  if (file.size <= 0) return IMAGE_EMPTY_ERROR;
  if (file.size > MAX_IMAGE_BYTES) return IMAGE_TOO_LARGE_ERROR;
  return null;
}

export function validateImageFormData(formData: FormData, field: string): string | null {
  const value = formData.get(field);
  if (!(value instanceof File) || (!value.size && !value.name)) return null;
  return validateImageFileForUpload({ name: value.name, type: value.type, size: value.size });
}
