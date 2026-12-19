export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export const ALLOWED_LOGO_MIMES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export interface LogoFile {
  fileName: string;
  mime: string;
  size: number;
  bytes: Uint8Array;
}

export type LogoMetadata = Pick<LogoFile, 'fileName' | 'mime' | 'size'>;

export function validateLogo(logo: LogoMetadata | null): string | null {
  if (logo === null) return null;
  if (logo.mime === 'image/svg+xml') {
    return 'Los SVG no son compatibles. Sube un PNG, JPEG o WebP.';
  }
  if (!ALLOWED_LOGO_MIMES.some((mime) => mime === logo.mime)) {
    return 'Formato no admitido. Usa PNG, JPEG o WebP.';
  }
  if (logo.size <= 0) return 'El archivo está vacío.';
  if (logo.size > MAX_LOGO_BYTES) return 'El logo no puede superar 2 MB.';
  return null;
}

export function logoExtension(mime: string): string {
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/webp') return 'webp';
  return 'png';
}
