import { describe, expect, it } from 'vitest';
import { detectAudioFormat, validateAudio, validateAudioMetadata } from '../audio';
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

  it('rechaza vacío y acepta audios de cualquier tamaño sin límite', () => {
    expect(
      validateAudio({ fileName: 'a.mp3', mime: 'audio/mpeg', size: 0, bytes: mp3Bytes() }),
    ).toMatchObject({ error: /vacío/ });
    const hugeSize = 1024 * 1024 * 1024;
    expect(
      validateAudio({
        fileName: 'a.mp3',
        mime: 'audio/mpeg',
        size: hugeSize,
        bytes: mp3Bytes(),
      }),
    ).toEqual({ format: 'mp3', ext: 'mp3', mime: 'audio/mpeg', size: hugeSize });
  });
});


describe('validación previa de metadatos de audio', () => {
  it('no impone límite de tamaño: acepta audios enormes', () => {
    const hugeSize = 5 * 1024 * 1024 * 1024;
    expect(
      validateAudioMetadata({ name: 'predica.mp3', type: 'audio/mpeg', size: hugeSize }),
    ).toBeNull();
  });

  it('rechaza vacío, extensión no admitida y MIME incoherente sin mirar el tamaño', () => {
    expect(
      validateAudioMetadata({ name: 'predica.mp3', type: 'audio/mpeg', size: 0 }),
    ).toMatch(/vacío/);
    expect(
      validateAudioMetadata({ name: 'video.mp4', type: 'video/mp4', size: 100 }),
    ).toMatch(/Formato de audio no reconocido/);
    expect(
      validateAudioMetadata({ name: 'predica.mp3', type: 'audio/wav', size: 100 }),
    ).toMatch(/no coincide/);
  });
});
