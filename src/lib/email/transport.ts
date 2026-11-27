import { createTransport, type Transporter } from 'nodemailer';

interface MailgunCredentials {
  username: string;
  password: string;
  from: string;
}

/**
 * Creates a Nodemailer transporter configured for Mailgun SMTP.
 * Works in both Cloudflare Workers (with nodejs_compat) and Node.js environments.
 */
export function createMailgunTransport(credentials: MailgunCredentials): Transporter {
  return createTransport({
    host: 'smtp.mailgun.org',
    port: 587,
    secure: false, // STARTTLS on port 587
    auth: {
      user: credentials.username,
      pass: credentials.password,
    },
    // Required for Cloudflare Workers compatibility
    // See: https://developers.cloudflare.com/workers/runtime-apis/nodejs/
    tls: {
      rejectUnauthorized: false,
    },
  });
}

/**
 * Sends an email using the provided Nodemailer transporter.
 * Returns true on success, false on failure (logs error internally).
 */
export async function sendEmail(
  transporter: Transporter,
  to: string,
  subject: string,
  html: string,
  text?: string,
  from: string = 'Mango <hello@mango.isaac-trinidad.work>'
): Promise<boolean> {
  try {
    await transporter.sendMail({
      from,
      to,
      subject,
      html,
      text,
    });
    return true;
  } catch (error) {
    console.error('Mailgun send failed:', error);
    return false;
  }
}

/**
 * Validates that Mailgun credentials are present.
 */
export function hasMailgunCredentials(env: {
  MAILGUN_SMTP_USER?: string;
  MAILGUN_SMTP_PASSWORD?: string;
  MAILGUN_FROM?: string;
}): boolean {
  return Boolean(env.MAILGUN_SMTP_USER && env.MAILGUN_SMTP_PASSWORD && env.MAILGUN_FROM);
}

/**
 * Extracts Mailgun credentials from an environment-like object.
 */
export function getMailgunCredentials(env: {
  MAILGUN_SMTP_USER?: string;
  MAILGUN_SMTP_PASSWORD?: string;
  MAILGUN_FROM?: string;
}): MailgunCredentials | null {
  if (!hasMailgunCredentials(env)) return null;
  return {
    username: env.MAILGUN_SMTP_USER!,
    password: env.MAILGUN_SMTP_PASSWORD!,
    from: env.MAILGUN_FROM!,
  };
}

// Module-level cache for the transporter (works in Workers since they can reuse globals)
let cachedTransporter: Transporter | null = null;

export function getTransporter(env: {
  MAILGUN_SMTP_USER?: string;
  MAILGUN_SMTP_PASSWORD?: string;
  MAILGUN_FROM?: string;
}): Transporter | null {
  const creds = getMailgunCredentials(env);
  if (!creds) return null;

  if (!cachedTransporter) {
    cachedTransporter = createMailgunTransport(creds);
  }
  return cachedTransporter;
}

export function resetTransporterCache(): void {
  if (cachedTransporter) {
    cachedTransporter.close();
    cachedTransporter = null;
  }
}