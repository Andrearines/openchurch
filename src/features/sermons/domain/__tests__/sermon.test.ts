import { describe, expect, it } from 'vitest';
import { sermonInput } from '../../__tests__/fixtures';
import { sermonAudioUrl, sermonCoverUrl, sermonParagraphs, validateSermonInput } from '../sermon';

describe('dominio de prédicas', () => {
  it('separa párrafos de texto plano', () => {
    expect(sermonParagraphs('Uno.\n\nDos.\n\nTres.')).toEqual(['Uno.', 'Dos.', 'Tres.']);
  });

  it('normaliza slug y valida campos', () => {
    expect(validateSermonInput(sermonInput)).toMatchObject({
      fields: { slug: 'nueva-predica', speaker: 'Ana Pérez' },
    });
    expect(validateSermonInput({ ...sermonInput, preachedAt: 'no-fecha' })).toMatchObject({
      error: /fecha/,
    });
    expect(validateSermonInput({ ...sermonInput, speaker: '' })).toMatchObject({
      error: /predicador/,
    });
  });

  it('compone URLs de audio y portada', () => {
    expect(sermonAudioUrl({ audioKey: 'sermons/a.mp3' })).toBe('/api/assets/sermons/a.mp3');
    expect(sermonCoverUrl({ coverKey: null })).toBeNull();
    expect(sermonCoverUrl({ coverKey: 'logos/a.png' })).toBe('/api/assets/logos/a.png');
  });
});
