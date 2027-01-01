export type AudioFormat = 'mp3' | 'm4a' | 'wav' | 'webm';

const FORMATS: Record<AudioFormat, { ext: string; mime: string; aliases: string[] }> = {
  mp3: { ext: 'mp3', mime: 'audio/mpeg', aliases: ['audio/mpeg', 'audio/mp3'] },
  m4a: { ext: 'm4a', mime: 'audio/mp4', aliases: ['audio/mp4', 'audio/x-m4a'] },
  wav: { ext: 'wav', mime: 'audio/wav', aliases: ['audio/wav', 'audio/x-wav'] },
  webm: { ext: 'webm', mime: 'audio/webm', aliases: ['audio/webm'] },
};

export interface AudioUpload {
  fileName: string;
  mime: string;
  size: number;
  bytes: Uint8Array;
}

export type AudioValidation =
  | { format: AudioFormat; ext: string; mime: string; size: number }
  | { error: string };

function matches(header: Uint8Array, offset: number, expected: number[]): boolean {
  return expected.every((byte, index) => header[offset + index] === byte);
}

export function detectAudioFormat(header: Uint8Array): AudioFormat | null {
  if (matches(header, 0, [73, 68, 51])) return 'mp3';
  if (header[0] === 0xff && [0xfb, 0xf3, 0xf2].includes(header[1])) return 'mp3';
  if (matches(header, 4, [102, 116, 121, 112])) return 'm4a';
  if (matches(header, 0, [82, 73, 70, 70]) && matches(header, 8, [87, 65, 86, 69])) return 'wav';
  if (matches(header, 0, [26, 69, 223, 163])) return 'webm';
  return null;
}

export interface AudioMetadata {
  name: string;
  type: string;
  size: number;
}

const FORMAT_ALIASES = Object.values(FORMATS);

export function validateAudioMetadata(file: AudioMetadata): string | null {
  if (file.size <= 0) return 'El archivo de audio está vacío.';
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const config = FORMAT_ALIASES.find((format) => format.ext === extension);
  if (!config) return 'Formato de audio no reconocido. Usa MP3, M4A, WAV o WebM.';
  if (!config.aliases.includes(file.type.toLowerCase())) {
    return 'El tipo de archivo no coincide con el audio.';
  }
  return null;
}

export function validateAudio(upload: AudioUpload): AudioValidation {
  if (upload.size <= 0) return { error: 'El archivo de audio está vacío.' };

  const format = detectAudioFormat(upload.bytes.slice(0, 12));
  if (!format) {
    return { error: 'Formato de audio no reconocido. Usa MP3, M4A, WAV o WebM.' };
  }

  const config = FORMATS[format];
  const extension = upload.fileName.split('.').pop()?.toLowerCase() ?? '';
  if (extension !== config.ext) {
    return { error: 'La extensión no coincide con el audio. Usa el formato correcto.' };
  }
  if (!config.aliases.includes(upload.mime.toLowerCase())) {
    return { error: 'El tipo de archivo no coincide con el audio.' };
  }

  return { format, ext: config.ext, mime: config.mime, size: upload.size };
}
