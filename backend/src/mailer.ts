import nodemailer from "nodemailer";
import { config } from "./config";

export type Mail = { to: string; subject: string; html: string; text: string; replyTo?: string };
export type Mailer = { send: (mail: Mail) => Promise<void>; verify: () => Promise<boolean> };

type Config = typeof config;

/**
 * Builds the mailer for the configured provider:
 * - smtp: Gmail SMTP through Nodemailer (the default, and what runs locally).
 * - brevo / resend: HTTPS APIs on port 443, for hosts that block outbound SMTP ports 465/587
 *   (Railway Free, Trial and Hobby plans, Render's free tier).
 */
export function createMailer(cfg: Config = config, fetcher: typeof fetch = fetch): Mailer {
  if (cfg.dryRun) {
    console.warn(
      `[mail] Dry-run mode: emails are logged, not sent. Provider "${cfg.provider}" is missing credentials ` +
        `(smtp: GMAIL_USER + GMAIL_APP_PASSWORD, brevo: BREVO_API_KEY + MAIL_FROM, resend: RESEND_API_KEY + MAIL_FROM) or MAIL_DRY_RUN=true.`,
    );
    return {
      async send(mail) {
        console.log(`[mail:dry-run] to=${mail.to} subject="${mail.subject}"\n${mail.text}\n`);
      },
      async verify() {
        return true;
      },
    };
  }
  if (cfg.provider === "brevo") return brevoMailer(cfg, fetcher);
  if (cfg.provider === "resend") return resendMailer(cfg, fetcher);
  return smtpMailer(cfg);
}

function smtpMailer(cfg: Config): Mailer {
  const transport = nodemailer.createTransport({
    host: cfg.smtp.host,
    port: cfg.smtp.port,
    secure: cfg.smtp.port === 465,
    requireTLS: cfg.smtp.port !== 465,
    auth: { user: cfg.smtp.user, pass: cfg.smtp.pass },
    // Fail fast instead of hanging the request when the host blocks SMTP.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  const explain = (err: unknown) => {
    const e = err as { code?: string; responseCode?: number; message?: string };
    if (e.code === "ETIMEDOUT" || e.code === "ECONNECTION" || e.code === "ESOCKET" || e.code === "ENETUNREACH")
      return `${e.message}. The host is probably blocking outbound SMTP (Railway Free/Trial/Hobby and Render free do). Set MAIL_PROVIDER=brevo with BREVO_API_KEY and MAIL_FROM to send over HTTPS instead.`;
    if (e.code === "EAUTH" || e.responseCode === 535)
      return `${e.message}. Gmail rejected the login: GMAIL_APP_PASSWORD must be a 16-character App Password (2-Step Verification on), not the account password.`;
    return e.message ?? String(err);
  };

  return {
    async send(mail) {
      try {
        await transport.sendMail({
          from: { name: cfg.fromName, address: cfg.smtp.user },
          to: mail.to,
          replyTo: mail.replyTo,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
        });
      } catch (err) {
        throw new Error(`SMTP ${cfg.smtp.host}:${cfg.smtp.port} failed: ${explain(err)}`);
      }
    },
    async verify() {
      try {
        await transport.verify();
        return true;
      } catch (err) {
        console.error(`[mail] SMTP verify failed: ${explain(err)}`);
        return false;
      }
    },
  };
}

async function readError(res: Response) {
  const body = await res.text().catch(() => "");
  let hint = "";
  if (/unrecogni[sz]ed IP/i.test(body))
    hint = " (Brevo blocks unknown server IPs: Brevo > Security > Authorised IPs > deactivate blocking, since Railway's IPs change)";
  else if (res.status === 401) hint = " (check the API key: Brevo > SMTP & API > API keys)";
  else if (/sender/i.test(body)) hint = " (MAIL_FROM must be a verified sender: Brevo > Senders)";
  return `HTTP ${res.status} ${body.slice(0, 300)}${hint}`;
}

/** Brevo transactional email API. The sender (MAIL_FROM) must be verified under Brevo > Senders. */
function brevoMailer(cfg: Config, fetcher: typeof fetch): Mailer {
  const headers = { "api-key": cfg.brevoKey, "content-type": "application/json", accept: "application/json" };
  return {
    async send(mail) {
      const res = await fetcher("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers,
        body: JSON.stringify({
          sender: { name: cfg.fromName, email: cfg.fromEmail },
          to: [{ email: mail.to }],
          ...(mail.replyTo ? { replyTo: { email: mail.replyTo } } : {}),
          subject: mail.subject,
          htmlContent: mail.html,
          textContent: mail.text,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) throw new Error(`Brevo send failed: ${await readError(res)}`);
    },
    async verify() {
      const res = await fetcher("https://api.brevo.com/v3/account", { headers, signal: AbortSignal.timeout(10_000) }).catch(
        (e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as unknown as Response,
      );
      if (!res.ok) console.error(`[mail] Brevo key check failed: ${await readError(res)}`);
      return res.ok;
    },
  };
}

/** Resend email API. Without a verified domain, Resend only delivers to the account owner's address. */
function resendMailer(cfg: Config, fetcher: typeof fetch): Mailer {
  return {
    async send(mail) {
      const res = await fetcher("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${cfg.resendKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          from: `${cfg.fromName} <${cfg.fromEmail}>`,
          to: [mail.to],
          ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) throw new Error(`Resend send failed: ${await readError(res)}`);
    },
    async verify() {
      return true;
    },
  };
}
