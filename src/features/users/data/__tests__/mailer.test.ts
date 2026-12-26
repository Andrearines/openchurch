import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const transport = vi.hoisted(() => ({ sendMail: vi.fn() }));
const nodemailer = vi.hoisted(() => ({ createTransport: vi.fn(() => transport) }));

vi.mock('nodemailer', () => ({ default: nodemailer }));

import * as mailerModule from '../mailer';
import {
  BREVO_TIMEOUT_MS,
  BrevoApiMailer,
  brevoConfigFromEnv,
  isEmailConfigured,
  mailerFromEnv,
  NodemailerMailer,
  smtpConfigFromEnv,
} from '../mailer';

const envKeys = [
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'SMTP_FROM',
  'BREVO_API_KEY',
] as const;

function clearEnv(): void {
  envKeys.forEach((key) => delete process.env[key]);
}

const message = {
  to: 'maria@gracia.org',
  subject: 'Tu invitación',
  text: 'Enlace',
};

describe('mailer SMTP', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    clearEnv();
  });

  afterEach(() => {
    clearEnv();
  });

  it('sin SMTP_HOST o SMTP_FROM no está configurado', () => {
    expect(isEmailConfigured()).toBe(false);
    expect(smtpConfigFromEnv()).toBeNull();

    process.env.SMTP_HOST = 'smtp.example.org';
    expect(isEmailConfigured()).toBe(false);

    process.env.SMTP_FROM = 'hola@gracia.org';
    expect(isEmailConfigured()).toBe(true);
  });

  it('usa secure solo en 465 y envía con la cuenta configurada', async () => {
    process.env.SMTP_HOST = 'smtp.example.org';
    process.env.SMTP_FROM = 'hola@gracia.org';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_USER = 'smtp-user';
    process.env.SMTP_PASS = 'super-secreto';

    const config = smtpConfigFromEnv();
    expect(config).toMatchObject({ host: 'smtp.example.org', port: 465, secure: true });

    await new NodemailerMailer(config!).send(message);

    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.example.org',
        port: 465,
        secure: true,
        auth: { user: 'smtp-user', pass: 'super-secreto' },
      }),
    );
    expect(transport.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'hola@gracia.org',
        to: 'maria@gracia.org',
        subject: 'Tu invitación',
        text: 'Enlace',
      }),
    );
  });

  it('propaga el error sin imprimir credenciales', async () => {
    transport.sendMail.mockRejectedValue(new Error('ECONNREFUSED'));
    process.env.SMTP_HOST = 'smtp.example.org';
    process.env.SMTP_FROM = 'hola@gracia.org';

    await expect(new NodemailerMailer(smtpConfigFromEnv()!).send(message)).rejects.toThrow(
      'ECONNREFUSED',
    );
  });
});

describe('mailer API HTTP de Brevo', () => {
  const apiKey = 'xkeysib-secreta';
  const from = 'hola@gracia.org';

  beforeEach(() => {
    vi.resetAllMocks();
    clearEnv();
  });

  afterEach(() => {
    clearEnv();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('envía la petición exacta a la API HTTP y resuelve con 2xx', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 201 });
    vi.stubGlobal('fetch', fetchMock);
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout');

    const mailer = new BrevoApiMailer({ apiKey, from });
    await expect(mailer.send(message)).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({
      'api-key': apiKey,
      'content-type': 'application/json',
      accept: 'application/json',
    });
    expect(typeof init.body).toBe('string');
    const body = JSON.parse(init.body as string);
    expect(body).toEqual({
      sender: { email: from },
      to: [{ email: 'maria@gracia.org' }],
      subject: 'Tu invitación',
      textContent: 'Enlace',
    });
    expect(body).not.toHaveProperty('htmlContent');
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(BREVO_TIMEOUT_MS).toBe(10_000);
    expect(timeoutSpy).toHaveBeenCalledWith(10_000);
  });

  it.each([401, 500])(
    'rechaza con error genérico ante HTTP %i sin filtrar clave ni respuesta',
    async (status) => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: false,
        status,
        json: vi.fn().mockResolvedValue({ message: `rechazada ${apiKey}` }),
        text: vi.fn().mockResolvedValue(`respuesta ${apiKey}`),
      });
      vi.stubGlobal('fetch', fetchMock);

      const error = await new BrevoApiMailer({ apiKey, from })
        .send(message)
        .then(
          () => null,
          (caught: unknown) => caught,
        );

      expect(error).toBeInstanceOf(Error);
      const text = (error as Error).message;
      expect(text).toBe('No se pudo enviar el correo con la API de Brevo.');
      expect(text).not.toContain(apiKey);
      expect(text).not.toContain('rechazada');
      expect(text).not.toContain('respuesta');
    },
  );

  it.each([
    ['red caída', new TypeError(`fetch failed ${apiKey}`), 'fetch failed'],
    ['timeout', new Error(`The operation was aborted due to timeout ${apiKey}`), 'timeout'],
  ])('rechaza con error genérico ante %s sin filtrar clave ni causa', async (_name, failure, leaked) => {
    const fetchMock = vi.fn().mockRejectedValue(failure);
    vi.stubGlobal('fetch', fetchMock);

    const error = await new BrevoApiMailer({ apiKey, from })
      .send(message)
      .then(
        () => null,
        (caught: unknown) => caught,
      );

    expect(error).toBeInstanceOf(Error);
    const text = (error as Error).message;
    expect(text).toBe('No se pudo enviar el correo con la API de Brevo.');
    expect(text).not.toContain(apiKey);
    expect(text).not.toContain(leaked);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('brevoConfigFromEnv exige API key no vacía y SMTP_FROM con formato de correo', () => {
    expect(brevoConfigFromEnv()).toBeNull();

    process.env.BREVO_API_KEY = '';
    process.env.SMTP_FROM = from;
    expect(brevoConfigFromEnv()).toBeNull();

    process.env.BREVO_API_KEY = '   ';
    expect(brevoConfigFromEnv()).toBeNull();

    process.env.BREVO_API_KEY = apiKey;
    delete process.env.SMTP_FROM;
    expect(brevoConfigFromEnv()).toBeNull();

    for (const invalidFrom of [
      '',
      '   ',
      'hola',
      'hola@gracia',
      'hola @gracia.org',
      '<hola@gracia.org>',
      'hola@gracia.org>',
    ]) {
      process.env.SMTP_FROM = invalidFrom;
      expect(brevoConfigFromEnv()).toBeNull();
    }

    process.env.BREVO_API_KEY = `  ${apiKey}  `;
    process.env.SMTP_FROM = `  ${from}  `;
    expect(brevoConfigFromEnv()).toEqual({ apiKey, from });
  });

  it('prioriza Brevo sobre SMTP cuando ambos están configurados', () => {
    process.env.BREVO_API_KEY = apiKey;
    process.env.SMTP_FROM = from;
    process.env.SMTP_HOST = 'smtp.example.org';
    process.env.SMTP_PORT = '587';
    process.env.SMTP_USER = 'smtp-user';
    process.env.SMTP_PASS = 'super-secreto';

    const mailer = mailerFromEnv();
    expect(mailer).toBeInstanceOf(BrevoApiMailer);
    expect(mailer).not.toBeInstanceOf(NodemailerMailer);
    expect(isEmailConfigured()).toBe(true);
  });

  it('usa el fallback NodemailerMailer con SMTP si no hay BREVO_API_KEY', async () => {
    process.env.SMTP_HOST = 'smtp.example.org';
    process.env.SMTP_FROM = from;
    process.env.SMTP_USER = 'smtp-user';
    process.env.SMTP_PASS = 'super-secreto';
    process.env.BREVO_API_KEY = '   ';

    const mailer = mailerFromEnv();
    expect(mailer).toBeInstanceOf(NodemailerMailer);
    expect(isEmailConfigured()).toBe(true);

    await mailer!.send(message);
    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.example.org',
        port: 587,
        secure: false,
        auth: { user: 'smtp-user', pass: 'super-secreto' },
      }),
    );
  });

  it('devuelve null y correo desactivado cuando no hay Brevo ni SMTP', () => {
    expect(mailerFromEnv()).toBeNull();
    expect(isEmailConfigured()).toBe(false);
  });

  it('exporta isEmailConfigured y no conserva isSmtpConfigured', () => {
    expect(typeof mailerModule.isEmailConfigured).toBe('function');
    expect('isSmtpConfigured' in mailerModule).toBe(false);
    expect(typeof mailerModule.brevoConfigFromEnv).toBe('function');
    expect(typeof mailerModule.BrevoApiMailer).toBe('function');
  });
});
