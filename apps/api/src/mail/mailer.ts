import nodemailer from 'nodemailer';

export type MailConfig = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  from: string;
};

export type MailMessage = {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
};

export type MailTransport = {
  sendMail(message: MailMessage): Promise<unknown>;
};

export type Mailer = {
  sendVerificationEmail(
    user: { email: string; name?: string | null },
    url: string,
  ): Promise<void>;
  sendResetPassword(
    user: { email: string; name?: string | null },
    url: string,
  ): Promise<void>;
};

const HTML_ESCAPE: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) => HTML_ESCAPE[character] ?? character,
  );
}

function displayName(name: string | null | undefined): string {
  const trimmed = name?.trim();
  return trimmed ? trimmed : 'there';
}

type RenderInput = {
  from: string;
  to: string;
  name?: string | null;
  url: string;
  subject: string;
  heading: string;
  body: string;
  linkLabel: string;
};

function renderEmail(input: RenderInput): MailMessage {
  const name = displayName(input.name);
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(input.url);

  return {
    from: input.from,
    to: input.to,
    subject: input.subject,
    text: `Hello ${name},\n\n${input.body}\n\n${input.url}\n\nIf you did not request this, you can ignore this email.\n`,
    html: `<p>Hello ${safeName},</p><p>${escapeHtml(input.body)}</p><p><a href="${safeUrl}">${escapeHtml(input.linkLabel)}</a></p><p>If you did not request this, you can ignore this email.</p>`,
  };
}

export function buildVerificationEmail(input: {
  from: string;
  to: string;
  name?: string | null;
  url: string;
}): MailMessage {
  return renderEmail({
    ...input,
    subject: 'Verify your Money account email',
    heading: 'Verify your email',
    body: 'Verify your Money email address by opening this link:',
    linkLabel: 'Verify email',
  });
}

export function buildPasswordResetEmail(input: {
  from: string;
  to: string;
  name?: string | null;
  url: string;
}): MailMessage {
  return renderEmail({
    ...input,
    subject: 'Reset your Money account password',
    heading: 'Reset your password',
    body: 'Reset your Money account password by opening this link:',
    linkLabel: 'Reset password',
  });
}

export function createMailer(
  config: MailConfig,
  transport?: MailTransport,
): Mailer {
  const activeTransport: MailTransport =
    transport ??
    nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.password,
      },
    });

  return {
    async sendVerificationEmail(user, url) {
      await activeTransport.sendMail(
        buildVerificationEmail({
          from: config.from,
          to: user.email,
          name: user.name,
          url,
        }),
      );
    },
    async sendResetPassword(user, url) {
      await activeTransport.sendMail(
        buildPasswordResetEmail({
          from: config.from,
          to: user.email,
          name: user.name,
          url,
        }),
      );
    },
  };
}
