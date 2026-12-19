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

export function isSmtpConfigured(): boolean {
  return smtpConfigFromEnv() !== null;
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
  const config = smtpConfigFromEnv();
  return config ? new NodemailerMailer(config) : null;
}
