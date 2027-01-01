import {
  ALLOWED_IMAGE_MIMES,
  IMAGE_EMPTY_ERROR,
  IMAGE_FORMAT_ERROR,
  IMAGE_SVG_ERROR,
  IMAGE_TOO_LARGE_ERROR,
  MAX_IMAGE_BYTES,
} from '@/lib/upload-limits';

export const MAX_LOGO_BYTES = MAX_IMAGE_BYTES;

export const ALLOWED_LOGO_MIMES = ALLOWED_IMAGE_MIMES;

export interface LogoFile {
  fileName: string;
  mime: string;
  size: number;
  bytes: Uint8Array;
}

export type LogoMetadata = Pick<LogoFile, 'fileName' | 'mime' | 'size'>;

export function validateLogo(logo: LogoMetadata | null): string | null {
  if (logo === null) return null;
  if (logo.mime === 'image/svg+xml') return IMAGE_SVG_ERROR;
  if (!ALLOWED_LOGO_MIMES.some((mime) => mime === logo.mime)) return IMAGE_FORMAT_ERROR;
  if (logo.size <= 0) return IMAGE_EMPTY_ERROR;
  if (logo.size > MAX_LOGO_BYTES) return IMAGE_TOO_LARGE_ERROR;
  return null;
}

export function logoExtension(mime: string): string {
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/webp') return 'webp';
  return 'png';
}
