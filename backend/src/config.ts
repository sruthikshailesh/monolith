// All configuration comes from environment variables. Bun loads .env automatically in development.
const env = process.env;

export const config = {
  port: Number(env.PORT ?? 4000),
  /** Comma-separated list of allowed origins for CORS, e.g. "http://localhost:3000,https://monolith.vercel.app". */
  corsOrigins: (env.CORS_ORIGINS ?? "http://localhost:3000")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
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
