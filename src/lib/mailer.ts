/**
 * Transactional email via SMTP (SMTP2Go in production). When SMTP_HOST is not
 * configured, emails are not sent and callers fall back to showing a link.
 */
import nodemailer from "nodemailer";

export function mailConfigured() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
}

export async function sendMail(to: string, subject: string, text: string, html?: string): Promise<boolean> {
  if (!mailConfigured()) return false;
  try {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    });
    await transport.sendMail({ from: process.env.EMAIL_FROM ?? "Bell Piano Academy <no-reply@example.com>", to, subject, text, html });
    return true;
  } catch (e) {
    console.error("sendMail failed", e);
    return false;
  }
}

export function appUrl(path = "") {
  return (process.env.AUTH_URL ?? process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "") + path;
}
