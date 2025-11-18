import nodemailer from 'nodemailer';

const {
  SMTP_HOST,
  SMTP_PORT,
  SMTP_SECURE,
  SMTP_USER,
  SMTP_PASS,
  SMTP_FROM,
  APP_BASE_URL,
  NODE_ENV
} = process.env;

let transporter: nodemailer.Transporter | null = null;
let usingEthereal = false;

async function getTransporter(): Promise<nodemailer.Transporter | null> {
  try {
    if (transporter) return transporter;

    const hasSMTP = !!(SMTP_HOST && SMTP_PORT && SMTP_USER && SMTP_PASS);
    if (hasSMTP) {
      transporter = nodemailer.createTransport({
        host: SMTP_HOST!,
        port: Number(SMTP_PORT),
        secure: SMTP_SECURE === 'true',
        auth: {
          user: SMTP_USER!,
          pass: SMTP_PASS!
        }
      });
      usingEthereal = false;
      return transporter;
    }

    if (NODE_ENV !== 'production') {
      console.warn('[mailer] SMTP not configured; using Ethereal test account for development');
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      });
      usingEthereal = true;
      console.warn(`[mailer] Ethereal account: ${testAccount.user}`);
      return transporter;
    }

    console.warn('[mailer] SMTP not configured; falling back to console logging');
    return null;
  } catch (err) {
    console.error('[mailer] Failed to initialize transporter', err);
    return null;
  }
}

export async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const tp = await getTransporter();
  const from = SMTP_FROM || SMTP_USER || 'no-reply@example.com';

  if (!tp) {
    // Fallback: log the email content
    console.log(`[mailer:fallback] To: ${to}\nSubject: ${subject}\nHTML:\n${html}`);
    return;
  }

  try {
    const info = await tp.sendMail({ from, to, subject, html });
    if (usingEthereal) {
      const previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl) {
        console.log(`[mailer:preview] View email at: ${previewUrl}`);
      }
    }
  } catch (err) {
    console.error('[mailer] sendMail failed; falling back to console', err);
    console.log(`[mailer:fallback] To: ${to}\nSubject: ${subject}\nHTML:\n${html}`);
  }
}

export function getAppBaseUrl(): string {
  return APP_BASE_URL || 'http://localhost:3007';
}