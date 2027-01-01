export const SITE_IMAGE_SLOTS = [
  'hero',
  'sermons',
  'events',
  'blog',
  'projects',
  'giving',
] as const;

export type SiteImageSlot = (typeof SITE_IMAGE_SLOTS)[number];

export interface SiteImageSlotInfo {
  slot: SiteImageSlot;
  label: string;
  description: string;
}

export const SITE_IMAGE_SLOT_CATALOG: readonly SiteImageSlotInfo[] = [
  { slot: 'hero', label: 'Inicio', description: 'La portada que da la bienvenida al sitio.' },
  { slot: 'sermons', label: 'Prédicas', description: 'El marco de la sección de prédicas.' },
  { slot: 'events', label: 'Eventos', description: 'El marco de la sección de eventos.' },
  { slot: 'blog', label: 'Blog', description: 'El marco de la sección del blog.' },
  { slot: 'projects', label: 'Proyectos', description: 'El marco de la sección de proyectos.' },
  { slot: 'giving', label: 'Ofrendar', description: 'El marco de las páginas de ofrendas.' },
];

import {
  ALLOWED_IMAGE_MIMES,
  IMAGE_EMPTY_ERROR,
  IMAGE_FORMAT_ERROR,
  IMAGE_SVG_ERROR,
  IMAGE_TOO_LARGE_ERROR,
  MAX_IMAGE_BYTES,
} from '@/lib/upload-limits';

export const MAX_SITE_IMAGE_BYTES = MAX_IMAGE_BYTES;

export const ALLOWED_SITE_IMAGE_MIMES = ALLOWED_IMAGE_MIMES;

export interface SiteImageFile {
  fileName: string;
  mime: string;
  size: number;
  bytes: Uint8Array;
}

export interface SiteImage {
  id: string;
  settingsId: string;
  sedeId: string | null;
  slot: SiteImageSlot;
  objectKey: string;
  mime: string;
  size: number;
  alt: string;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicSiteImage {
  id: string;
  slot: SiteImageSlot;
  objectKey: string;
  mime: string;
  alt: string;
  position: number;
  url: string;
}

export type SiteImageGallery = readonly PublicSiteImage[];

export type SiteImageGalleries = Record<SiteImageSlot, SiteImageGallery>;

export interface SiteImageUploadInput {
  file: SiteImageFile | null;
  slot: string;
  alt: string;
}

export interface ValidSiteImageUpload {
  file: SiteImageFile;
  slot: SiteImageSlot;
  alt: string;
}

export interface SiteImageRow {
  id: string;
  sedeId: string | null;
  slot: string;
  objectKey: string;
  mime: string;
  alt: string;
  position: number;
}

export interface SiteImageRecord extends SiteImageRow {
  settingsId: string;
  size: number;
  createdAt: Date;
  updatedAt: Date;
}

export function isSiteImageSlot(value: string): value is SiteImageSlot {
  return SITE_IMAGE_SLOTS.some((slot) => slot === value);
}

export function siteImageExtension(mime: string): string {
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/webp') return 'webp';
  return 'png';
}

export function siteImageObjectKey(id: string, mime: string): string {
  return `site/${id}.${siteImageExtension(mime)}`;
}

export function siteImageUrl(objectKey: string): string {
  return `/api/assets/${objectKey}`;
}

export function toSiteImage(row: SiteImageRecord): SiteImage | null {
  if (!isSiteImageSlot(row.slot)) return null;
  return { ...row, slot: row.slot };
}

export function toPublicSiteImage(row: SiteImageRow): PublicSiteImage | null {
  if (!isSiteImageSlot(row.slot)) return null;
  return {
    id: row.id,
    slot: row.slot,
    objectKey: row.objectKey,
    mime: row.mime,
    alt: row.alt,
    position: row.position,
    url: siteImageUrl(row.objectKey),
  };
}

function emptyMutableGalleries(): Record<SiteImageSlot, PublicSiteImage[]> {
  return { hero: [], sermons: [], events: [], blog: [], projects: [], giving: [] };
}

export function emptySiteImageGalleries(): SiteImageGalleries {
  return emptyMutableGalleries();
}

function compareSiteImages(a: PublicSiteImage, b: PublicSiteImage): number {
  return a.position - b.position || a.id.localeCompare(b.id);
}

export function groupSiteImages(images: readonly PublicSiteImage[]): SiteImageGalleries {
  const galleries = emptyMutableGalleries();
  for (const image of images) galleries[image.slot].push(image);
  for (const slot of SITE_IMAGE_SLOTS) galleries[slot].sort(compareSiteImages);
  return galleries;
}

export function groupAdminSiteImages(images: readonly SiteImage[]): Record<SiteImageSlot, SiteImage[]> {
  const grouped: Record<SiteImageSlot, SiteImage[]> = {
    hero: [],
    sermons: [],
    events: [],
    blog: [],
    projects: [],
    giving: [],
  };
  for (const image of images) grouped[image.slot].push(image);
  for (const slot of SITE_IMAGE_SLOTS) {
    grouped[slot].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  }
  return grouped;
}

export function firstSiteImage(gallery: SiteImageGallery | null | undefined): PublicSiteImage | null {
  return gallery?.[0] ?? null;
}

export function resolveGalleriesWithGlobalFallback(
  sedeGalleries: SiteImageGalleries,
  globalGalleries: SiteImageGalleries,
): SiteImageGalleries {
  const resolved = emptyMutableGalleries();
  for (const slot of SITE_IMAGE_SLOTS) {
    const sedeGallery = sedeGalleries[slot];
    resolved[slot] = sedeGallery.length > 0 ? [...sedeGallery] : [...globalGalleries[slot]];
  }
  return resolved;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff] as const;
const WEBP_RIFF = [0x52, 0x49, 0x46, 0x46] as const;
const WEBP_TAG = [0x57, 0x45, 0x42, 0x50] as const;

function hasSignature(bytes: Uint8Array, signature: readonly number[]): boolean {
  return bytes.length >= signature.length && signature.every((byte, index) => bytes[index] === byte);
}

function matchesImageMime(bytes: Uint8Array, mime: string): boolean {
  if (mime === 'image/png') return hasSignature(bytes, PNG_SIGNATURE);
  if (mime === 'image/jpeg') return hasSignature(bytes, JPEG_SIGNATURE);
  if (mime === 'image/webp') {
    return (
      bytes.length >= 12 &&
      hasSignature(bytes, WEBP_RIFF) &&
      WEBP_TAG.every((byte, index) => bytes[8 + index] === byte)
    );
  }
  return false;
}

export function validateSiteImageFile(file: SiteImageFile | null): string | null {
  if (!file) return 'Selecciona una imagen PNG, JPEG o WebP.';
  if (file.mime === 'image/svg+xml') return IMAGE_SVG_ERROR;
  if (!ALLOWED_SITE_IMAGE_MIMES.some((mime) => mime === file.mime)) return IMAGE_FORMAT_ERROR;
  if (file.size <= 0) return IMAGE_EMPTY_ERROR;
  if (file.size > MAX_SITE_IMAGE_BYTES) return IMAGE_TOO_LARGE_ERROR;
  if (file.bytes.byteLength !== file.size) {
    return 'El archivo llegó incompleto. Vuelve a intentarlo.';
  }
  if (!matchesImageMime(file.bytes, file.mime)) {
    return 'Formato no admitido. Usa PNG, JPEG o WebP.';
  }
  return null;
}

export function validateSiteImageAlt(alt: string): { alt: string } | { error: string } {
  const value = alt.trim();
  if (!value) return { error: 'Describe la imagen para que sea accesible.' };
  return { alt: value };
}

export function validateSiteImageUpload(
  input: SiteImageUploadInput,
): { fields: ValidSiteImageUpload } | { error: string } {
  if (!isSiteImageSlot(input.slot)) return { error: 'Esa galería no existe.' };

  const parsedAlt = validateSiteImageAlt(input.alt);
  if ('error' in parsedAlt) return parsedAlt;

  const file = input.file;
  const fileError = validateSiteImageFile(file);
  if (fileError) return { error: fileError };
  if (!file) return { error: 'Selecciona una imagen PNG, JPEG o WebP.' };

  return { fields: { file, slot: input.slot, alt: parsedAlt.alt } };
}

export function validateSiteImageOrder(
  ids: readonly string[],
  images: readonly SiteImage[],
): string | null {
  const known = new Set(images.map((image) => image.id));
  if (ids.length !== images.length || new Set(ids).size !== ids.length) {
    return 'El orden no coincide con la galería.';
  }
  if (!ids.every((id) => known.has(id))) return 'El orden no coincide con la galería.';
  return null;
}
