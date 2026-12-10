import nodemailer from "nodemailer";
import { config } from "./config";

export type Mail = { to: string; subject: string; html: string; text: string; replyTo?: string };
export type Mailer = { send: (mail: Mail) => Promise<void>; verify: () => Promise<boolean> };

export function createMailer(): Mailer {
  if (config.dryRun) {
    console.warn("[mail] Dry-run mode: GMAIL_USER / GMAIL_APP_PASSWORD not set, emails will be logged, not sent.");
    return {
      async send(mail) {
        console.log(`[mail:dry-run] to=${mail.to} subject="${mail.subject}"\n${mail.text}\n`);
      },
      async verify() {
        return true;
      },
    };
  }

  const transport = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: { user: config.smtp.user, pass: config.smtp.pass },
  });

  return {
    async send(mail) {
      await transport.sendMail({
        from: { name: config.fromName, address: config.smtp.user },
        to: mail.to,
        replyTo: mail.replyTo,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      });
    },
    async verify() {
      try {
        await transport.verify();
        return true;
      } catch (err) {
        console.error("[mail] SMTP verify failed:", (err as Error).message);
        return false;
      }
    },
  };
}
