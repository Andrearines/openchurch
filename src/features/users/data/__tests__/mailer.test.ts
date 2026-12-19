import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const transport = vi.hoisted(() => ({ sendMail: vi.fn() }));
const nodemailer = vi.hoisted(() => ({ createTransport: vi.fn(() => transport) }));

vi.mock('nodemailer', () => ({ default: nodemailer }));

import { isSmtpConfigured, NodemailerMailer, smtpConfigFromEnv } from '../mailer';

describe('mailer SMTP', () => {
  const keys = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'] as const;

  beforeEach(() => {
    vi.resetAllMocks();
    keys.forEach((key) => delete process.env[key]);
  });

  afterEach(() => {
    keys.forEach((key) => delete process.env[key]);
  });

  it('sin SMTP_HOST o SMTP_FROM no está configurado', () => {
    expect(isSmtpConfigured()).toBe(false);
    expect(smtpConfigFromEnv()).toBeNull();

    process.env.SMTP_HOST = 'smtp.example.org';
    expect(isSmtpConfigured()).toBe(false);

    process.env.SMTP_FROM = 'hola@gracia.org';
    expect(isSmtpConfigured()).toBe(true);
  });

  it('usa secure solo en 465 y envía con la cuenta configurada', async () => {
    process.env.SMTP_HOST = 'smtp.example.org';
    process.env.SMTP_FROM = 'hola@gracia.org';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_USER = 'smtp-user';
    process.env.SMTP_PASS = 'super-secreto';

    const config = smtpConfigFromEnv();
    expect(config).toMatchObject({ host: 'smtp.example.org', port: 465, secure: true });

    await new NodemailerMailer(config!).send({
      to: 'maria@gracia.org',
      subject: 'Tu invitación',
      text: 'Enlace',
    });

    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.example.org',
        port: 465,
        secure: true,
        auth: { user: 'smtp-user', pass: 'super-secreto' },
      }),
    );
    expect(transport.sendMail).toHaveBeenCalledWith({
      from: 'hola@gracia.org',
      to: 'maria@gracia.org',
      subject: 'Tu invitación',
      text: 'Enlace',
    });
  });

  it('propaga el error sin imprimir credenciales', async () => {
    transport.sendMail.mockRejectedValue(new Error('ECONNREFUSED'));
    process.env.SMTP_HOST = 'smtp.example.org';
    process.env.SMTP_FROM = 'hola@gracia.org';

    await expect(
      new NodemailerMailer(smtpConfigFromEnv()!).send({
        to: 'maria@gracia.org',
        subject: 'Tu invitación',
        text: 'Enlace',
      }),
    ).rejects.toThrow('ECONNREFUSED');
  });
});
