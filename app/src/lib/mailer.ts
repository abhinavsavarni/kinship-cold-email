import nodemailer from "nodemailer";

const { SMTP_HOST = "smtp.gmail.com", SMTP_PORT = "465", SMTP_USER, SMTP_PASS, TEST_RECIPIENT } = process.env;

export const smtpConfigured = () => !!(SMTP_USER && SMTP_PASS && TEST_RECIPIENT);
export const testRecipient = () => TEST_RECIPIENT ?? null;

export async function sendTestEmail(opts: {
  intendedTo: string; subject: string; body: string; attachment?: { name: string; base64: string };
}) {
  if (!smtpConfigured()) throw new Error("SMTP isn't configured. Set SMTP_USER, SMTP_PASS and TEST_RECIPIENT in .env.local, or use 'Open in Gmail'.");
  const transport = nodemailer.createTransport({
    host: SMTP_HOST, port: Number(SMTP_PORT), secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  const banner = `[TEST SEND: in production this would go to ${opts.intendedTo || "the founder"}]\n\n`;
  const info = await transport.sendMail({
    from: SMTP_USER,
    to: TEST_RECIPIENT, // never the founder: hard-wired for the assignment
    subject: `[TEST] ${opts.subject}`,
    text: banner + opts.body,
    attachments: opts.attachment ? [{ filename: opts.attachment.name, content: Buffer.from(opts.attachment.base64, "base64") }] : [],
  });
  return { messageId: info.messageId, deliveredTo: TEST_RECIPIENT, sentAt: new Date().toISOString() };
}
