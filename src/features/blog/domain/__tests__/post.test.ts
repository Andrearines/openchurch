import { describe, expect, it } from 'vitest';
import { postInput } from '../../__tests__/fixtures';
import { postCoverUrl, postParagraphs, validatePostInput } from '../post';

describe('dominio de artículos', () => {
  it('convierte el cuerpo en párrafos escapables, sin interpretar HTML', () => {
    expect(postParagraphs('Uno.\n\nDos.\n\n\nTres.')).toEqual(['Uno.', 'Dos.', 'Tres.']);
    expect(
      postParagraphs('<script>alert(1)</script>\n\nTexto')).toEqual([
        '<script>alert(1)</script>',
        'Texto',
      ]);
  });

  it('normaliza el slug y valida los campos', () => {
    const result = validatePostInput(postInput);
    expect(result).toMatchObject({ fields: { slug: 'nuevo-articulo' } });
    expect(validatePostInput({ ...postInput, title: '   ' })).toMatchObject({ error: /título/ });
    expect(validatePostInput({ ...postInput, body: '' })).toMatchObject({ error: /cuerpo/ });
  });

  it('sirve la portada desde RustFS', () => {
    expect(postCoverUrl({ coverKey: 'posts/a.png' })).toBe('/api/assets/posts/a.png');
    expect(postCoverUrl({ coverKey: null })).toBeNull();
  });
});
