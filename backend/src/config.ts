// All configuration comes from environment variables. Bun loads .env automatically in development.
const env = process.env;

/** An env value with surrounding whitespace and quotes removed (dashboards often keep a stray space). */
function val(name: string) {
  return (env[name] ?? "").trim().replace(/^["']|["']$/g, "").trim();
}

export type MailProvider = "smtp" | "brevo" | "resend";

function pickProvider(): MailProvider {
  const p = val("MAIL_PROVIDER").toLowerCase();
  if (p === "smtp" || p === "brevo" || p === "resend") return p;
  if (val("BREVO_API_KEY")) return "brevo";
  if (val("RESEND_API_KEY")) return "resend";
  return "smtp";
}

const DEFAULT_ORIGINS = "http://localhost:3000,https://monolith-web.vercel.app,https://monolith-web-*.vercel.app";

/** Origins never end in "/"; wildcards become regular expressions. */
export function parseOrigins(list: string): (string | RegExp)[] {
  return list
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean)
    .map((o) =>
      o.includes("*") ? new RegExp(`^${o.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[a-z0-9-]+")}$`, "i") : o,
    );
}

export const config = {
  port: Number(val("PORT") || 4000),
  /**
   * Comma-separated list of allowed origins for CORS, e.g. "http://localhost:3000,https://monolith-web.vercel.app".
   * An entry may use "*" as a wildcard, e.g. "https://monolith-web-*.vercel.app" for Vercel preview deployments.
   */
  // FRONTEND_ORIGIN is accepted as an alias and added to the list.
  corsOrigins: parseOrigins([val("CORS_ORIGINS") || DEFAULT_ORIGINS, val("FRONTEND_ORIGIN")].filter(Boolean).join(",")),
  /**
   * How email is delivered:
   * - "smtp" (default): Gmail SMTP with an App Password via Nodemailer.
   * - "brevo" / "resend": HTTPS email APIs, for hosts that block outbound SMTP (Railway Free/Trial/Hobby, Render free).
   * Left unset, it picks brevo or resend when that API key is present, otherwise smtp.
   */
  provider: pickProvider(),
  smtp: {
    host: val("SMTP_HOST") || "smtp.gmail.com",
    port: Number(val("SMTP_PORT") || 465),
    user: val("GMAIL_USER"),
    // Google shows App Passwords in groups of four ("abcd efgh ijkl mnop"); the spaces are not part of it.
    pass: val("GMAIL_APP_PASSWORD").replace(/\s+/g, ""),
  },
  brevoKey: val("BREVO_API_KEY"),
  resendKey: val("RESEND_API_KEY"),
  /** The address emails come from. Must be a verified sender (Brevo) or domain (Resend) for the API providers. */
  fromEmail: val("MAIL_FROM") || val("GMAIL_USER"),
  /** Where booking requests are delivered. Defaults to the sending account. */
  agencyEmail: val("AGENCY_EMAIL") || val("RECIPIENT_EMAIL") || val("GMAIL_USER") || val("MAIL_FROM"),
  fromName: val("MAIL_FROM_NAME") || "Monolith Residences",
  /** True when emails are only logged: MAIL_DRY_RUN=true, or the chosen provider is missing its credentials. */
  dryRun: false,
};

config.dryRun =
  val("MAIL_DRY_RUN") === "true" ||
  !config.fromEmail ||
  (config.provider === "smtp" && (!config.smtp.user || !config.smtp.pass)) ||
  (config.provider === "brevo" && !config.brevoKey) ||
  (config.provider === "resend" && !config.resendKey);
