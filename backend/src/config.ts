// All configuration comes from environment variables. Bun loads .env automatically in development.
const env = process.env;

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
  port: Number(env.PORT ?? 4000),
  /**
   * Comma-separated list of allowed origins for CORS, e.g. "http://localhost:3000,https://monolith-web.vercel.app".
   * An entry may use "*" as a wildcard, e.g. "https://monolith-web-*.vercel.app" for Vercel preview deployments.
   */
  corsOrigins: parseOrigins(env.CORS_ORIGINS ?? DEFAULT_ORIGINS),
  smtp: {
    host: env.SMTP_HOST ?? "smtp.gmail.com",
    port: Number(env.SMTP_PORT ?? 465),
    user: env.GMAIL_USER ?? "",
    pass: env.GMAIL_APP_PASSWORD ?? "",
  },
  /** Where booking requests are delivered. Defaults to the sending Gmail account. */
  agencyEmail: env.AGENCY_EMAIL || env.GMAIL_USER || "",
  fromName: env.MAIL_FROM_NAME ?? "Monolith Residences",
  /** When true (or when SMTP credentials are missing) emails are logged instead of sent. */
  dryRun: env.MAIL_DRY_RUN === "true" || !env.GMAIL_USER || !env.GMAIL_APP_PASSWORD,
};
