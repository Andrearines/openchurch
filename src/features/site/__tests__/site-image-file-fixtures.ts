const SIGNATURES: Record<string, readonly number[]> = {
  'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/webp': [0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50],
};

export function siteImageSignatureLength(mime: string): number {
  return SIGNATURES[mime]?.length ?? 0;
}

export function siteImageFileBytes(mime: string, size: number): Uint8Array {
  const signature = SIGNATURES[mime] ?? [];
  const bytes = new Uint8Array(size);
  bytes.set(signature.slice(0, Math.min(signature.length, size)), 0);
  return bytes;
}
