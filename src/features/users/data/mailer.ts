import nodemailer from 'nodemailer';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string | null;
  pass: string | null;
  from: string;
}

export interface BrevoConfig {
  apiKey: string;
  from: string;
}

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';
const BREVO_ERROR_MESSAGE = 'No se pudo enviar el correo con la API de Brevo.';
const EMAIL_PATTERN = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
export const BREVO_TIMEOUT_MS = 10_000;

export function brevoConfigFromEnv(): BrevoConfig | null {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const from = process.env.SMTP_FROM?.trim();
  if (!apiKey || !from || !EMAIL_PATTERN.test(from)) return null;
  return { apiKey, from };
}

export function smtpConfigFromEnv(): SmtpConfig | null {
  const host = process.env.SMTP_HOST?.trim();
  const from = process.env.SMTP_FROM?.trim();
  if (!host || !from) return null;

  const parsedPort = Number(process.env.SMTP_PORT ?? '587');
  const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 587;

  return {
    host,
    port,
    secure: port === 465,
    user: process.env.SMTP_USER?.trim() || null,
    pass: process.env.SMTP_PASS || null,
    from,
  };
}

export function isEmailConfigured(): boolean {
  return brevoConfigFromEnv() !== null || smtpConfigFromEnv() !== null;
}

export class BrevoApiMailer implements Mailer {
  constructor(private readonly config: BrevoConfig) {}

  async send(message: MailMessage): Promise<void> {
    try {
      const response = await fetch(BREVO_API_URL, {
        method: 'POST',
        headers: {
          'api-key': this.config.apiKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { email: this.config.from },
          to: [{ email: message.to }],
          subject: message.subject,
          textContent: message.text,
        }),
        signal: AbortSignal.timeout(BREVO_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(BREVO_ERROR_MESSAGE);
    } catch {
      throw new Error(BREVO_ERROR_MESSAGE);
    }
  }
}

export class NodemailerMailer implements Mailer {
  constructor(private readonly config: SmtpConfig) {}

  async send(message: MailMessage): Promise<void> {
    const transport = nodemailer.createTransport({
      host: this.config.host,
      port: this.config.port,
      secure: this.config.secure,
      ...(this.config.user && this.config.pass
        ? { auth: { user: this.config.user, pass: this.config.pass } }
        : {}),
    });

    await transport.sendMail({
      from: this.config.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  }
}

export function mailerFromEnv(): Mailer | null {
  const brevo = brevoConfigFromEnv();
  if (brevo) return new BrevoApiMailer(brevo);

  const smtp = smtpConfigFromEnv();
  return smtp ? new NodemailerMailer(smtp) : null;
}
