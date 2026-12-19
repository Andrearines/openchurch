import { describe, expect, it } from 'vitest';
import { MAX_AUDIO_BYTES, detectAudioFormat, validateAudio } from '../audio';
import { m4aBytes, mp3Bytes, wavBytes, webmBytes } from '../../__tests__/fixtures';

describe('validación de audio por magic bytes', () => {
  it('detecta los cuatro formatos por sus bytes iniciales', () => {
    expect(detectAudioFormat(mp3Bytes())).toBe('mp3');
    expect(detectAudioFormat(m4aBytes())).toBe('m4a');
    expect(detectAudioFormat(wavBytes())).toBe('wav');
    expect(detectAudioFormat(webmBytes())).toBe('webm');
    expect(detectAudioFormat(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]))).toBeNull();
  });

  it('acepta un MP3 coherente y normaliza MIME/extensión', () => {
    expect(
      validateAudio({
        fileName: 'predica.mp3',
        mime: 'audio/mpeg',
        size: 1024,
        bytes: mp3Bytes(),
      }),
    ).toEqual({ format: 'mp3', ext: 'mp3', mime: 'audio/mpeg', size: 1024 });
  });

  it('rechaza ejecutables renombrados, MIME falso y extensión incoherente', () => {
    const executable = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]);
    expect(
      validateAudio({ fileName: 'virus.mp3', mime: 'audio/mpeg', size: 100, bytes: executable }),
    ).toMatchObject({ error: /no reconocido/ });
    expect(
      validateAudio({
        fileName: 'predica.mp3',
        mime: 'video/mp4',
        size: 100,
        bytes: mp3Bytes(),
      }),
    ).toMatchObject({ error: /tipo de archivo/ });
    expect(
      validateAudio({
        fileName: 'predica.wav',
        mime: 'audio/mpeg',
        size: 100,
        bytes: mp3Bytes(),
      }),
    ).toMatchObject({ error: /extensión/ });
  });

  it('rechaza vacío y mayor a 100 MB', () => {
    expect(
      validateAudio({ fileName: 'a.mp3', mime: 'audio/mpeg', size: 0, bytes: mp3Bytes() }),
    ).toMatchObject({ error: /vacío/ });
    expect(
      validateAudio({
        fileName: 'a.mp3',
        mime: 'audio/mpeg',
        size: MAX_AUDIO_BYTES + 1,
        bytes: mp3Bytes(),
      }),
    ).toMatchObject({ error: /100 MB/ });
  });
});
