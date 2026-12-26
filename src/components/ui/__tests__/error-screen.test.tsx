import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ErrorScreen, readErrorDigest } from '../error-screen';

describe('readErrorDigest', () => {
  it.each([
    ['abc123', 'abc123'],
    ['A_b-9', 'A_b-9'],
    ['a'.repeat(64), 'a'.repeat(64)],
  ])('acepta el digest válido %s', (digest, expected) => {
    expect(readErrorDigest({ digest })).toBe(expected);
    expect(readErrorDigest(Object.assign(new Error('mensaje privado'), { digest }))).toBe(expected);
  });

  it.each([
    ['vacío', ''],
    ['demasiado largo', 'a'.repeat(65)],
    ['con espacios', 'abc def'],
    ['con etiquetas', '<script>alert(1)</script>'],
    ['con barra', 'abc/def'],
    ['con punto', 'abc.def'],
    ['con acentos', 'ñandú'],
    ['con punto y coma', 'NEXT_REDIRECT;replace;/web;303;'],
  ])('rechaza un digest inválido (%s)', (_label, digest) => {
    expect(readErrorDigest({ digest })).toBeNull();
  });

  it('ignora digest ausente o que no es cadena', () => {
    expect(readErrorDigest(null)).toBeNull();
    expect(readErrorDigest(undefined)).toBeNull();
    expect(readErrorDigest('texto')).toBeNull();
    expect(readErrorDigest(42)).toBeNull();
    expect(readErrorDigest(new Error('sin digest'))).toBeNull();
    expect(readErrorDigest({ digest: 123 })).toBeNull();
    expect(readErrorDigest({ digest: { toString: () => 'abc' } })).toBeNull();
    expect(readErrorDigest({ digest: new String('abc') })).toBeNull();
  });

  it('tolera getters que lanzan y valores no-Error sin propagar excepciones', () => {
    const throwingGetter = Object.defineProperty({}, 'digest', {
      get() {
        throw new Error('getter roto');
      },
    });
    const throwingError = new Error('secreto');
    Object.defineProperty(throwingError, 'digest', {
      get() {
        throw new Error('getter roto');
      },
    });
    const proxy = new Proxy(
      {},
      {
        get() {
          throw new Error('proxy roto');
        },
      },
    );

    expect(readErrorDigest(throwingGetter)).toBeNull();
    expect(readErrorDigest(throwingError)).toBeNull();
    expect(readErrorDigest(proxy)).toBeNull();
  });
});

describe('ErrorScreen', () => {
  it('muestra copy en español, role alert, foco en el h1 e icono Lucide decorativo', () => {
    const { container } = render(
      <ErrorScreen
        error={{ digest: 'abc_123-XYZ' }}
        onRetry={vi.fn()}
        exitHref="/web"
        exitLabel="Volver al inicio"
        title="No pudimos cargar esta página"
      />,
    );

    const alert = screen.getByRole('alert');
    const heading = screen.getByRole('heading', {
      level: 1,
      name: 'No pudimos cargar esta página',
    });

    expect(alert).toHaveAttribute('aria-labelledby', heading.id);
    expect(alert.getAttribute('aria-describedby')).toBeTruthy();
    expect(heading).toHaveFocus();
    expect(heading).toHaveAttribute('tabindex', '-1');

    const icon = container.querySelector('svg.lucide-circle-alert');
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('abc_123-XYZ')).toBeVisible();
  });

  it('usa copy y salida por defecto, con reutilización de Card/Button y targets de 44 px', () => {
    const { container } = render(
      <ErrorScreen
        error={null}
        onRetry={vi.fn()}
        exitHref="/admin/panel"
        exitLabel="Volver al panel"
      />,
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Algo no salió como esperábamos',
    );

    const link = screen.getByRole('link', { name: 'Volver al panel' });
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', '/admin/panel');
    expect(link.className).toContain('min-h-11');
    expect(link.className).toContain('motion-reduce:transition-none');

    const retry = screen.getByRole('button', { name: 'Reintentar' });
    expect(retry.className).toContain('pressable');
    expect(retry.className).toContain('min-h-11');
    expect(retry.className).toContain('motion-reduce:transition-none');

    const card = container.querySelector('.rounded-md.border.border-line.bg-surface');
    expect(card).not.toBeNull();
    expect(card?.className).toContain('sm:p-gutter-lg');
    expect(container.querySelector('.sm\\:flex-row')).not.toBeNull();
    expect(link.className).toContain('w-full');
    expect(link.className).toContain('sm:w-auto');
  });

  it('Reintentar invoca el callback recibido (retry)', () => {
    const onRetry = vi.fn();
    render(<ErrorScreen error={null} onRetry={onRetry} exitHref="/web" />);

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renderiza la nota contextual sin afirmar si se guardó o deshizo', () => {
    const note = 'Si estabas guardando, comprueba el registro antes de volver a enviarlo.';
    render(
      <ErrorScreen
        error={null}
        onRetry={vi.fn()}
        exitHref="/admin/panel"
        exitLabel="Volver al panel"
        note={note}
      />,
    );

    expect(screen.getByText(note)).toBeVisible();
    expect(document.body.textContent).not.toMatch(/se guardó|se deshizo/i);
  });

  it('nunca muestra message, stack, SQL, FormData, tokens ni credenciales', () => {
    const error = Object.assign(
      new Error(
        'FATAL: password authentication failed for user openchurch; SELECT * FROM users; Bearer sk-live-secret',
      ),
      {
        digest: 'abc123',
        stack: 'Error: SELECT * FROM users at secret-handler.ts:42',
        sql: 'SELECT * FROM users WHERE email = admin@example.com',
        formData: 'email=admin@example.com&password=hunter2',
        token: 'sk-live-secret-token',
        credentials: 'postgres://user:pass@db:5432/openchurch',
      },
    );

    render(<ErrorScreen error={error} onRetry={vi.fn()} exitHref="/web" />);

    const text = document.body.textContent ?? '';
    expect(text).toContain('abc123');
    for (const secret of [
      'FATAL',
      'password',
      'SELECT',
      'Bearer',
      'sk-live-secret',
      'sk-live-secret-token',
      'hunter2',
      'postgres://',
      'secret-handler',
      'admin@example.com',
      error.message,
      error.stack ?? '',
      'FORM_DATA',
    ]) {
      expect(text).not.toContain(secret);
    }
  });

  it('no pinta digests inválidos aunque el error traiga un mensaje sensible', () => {
    const error = Object.assign(new Error('mensaje-secreto'), {
      digest: '<script>alert(1)</script>',
    });
    const { container } = render(
      <ErrorScreen error={error} onRetry={vi.fn()} exitHref="/web" />,
    );

    expect(container.querySelector('code')).toBeNull();
    expect(document.body.textContent).not.toContain('<script>');
    expect(document.body.textContent).not.toContain('mensaje-secreto');
  });

  it.each([
    ['cadena', 'fallo inesperado'],
    ['número', 500],
    ['booleano', true],
    ['nulo', null],
    ['indefinido', undefined],
    ['objeto sin digest', { message: 'no mostrar' }],
  ])('tolera valores no-Error lanzados (%s)', (_label, thrown) => {
    render(<ErrorScreen error={thrown} onRetry={vi.fn()} exitHref="/web" />);

    expect(screen.getByRole('alert')).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toBeVisible();
    expect(document.body.textContent).not.toContain('no mostrar');
  });

  it('tolera getters que lanzan al leer el digest y no rompe la pantalla', () => {
    const error = Object.defineProperty(new Error('mensaje-secreto'), 'digest', {
      get() {
        throw new Error('getter roto');
      },
    });

    render(<ErrorScreen error={error} onRetry={vi.fn()} exitHref="/web" />);

    expect(screen.getByRole('alert')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeVisible();
    expect(document.body.textContent).not.toContain('mensaje-secreto');
    expect(document.body.textContent).not.toContain('getter roto');
  });
});
