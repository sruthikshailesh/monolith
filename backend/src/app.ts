import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { config } from "./config";
import type { Mailer } from "./mailer";
import { createRateLimiter } from "./rateLimit";
import { bookingSchema } from "./schema";
import { agencyEmail, visitorEmail } from "./templates";

export function createApp(mailer: Mailer, opts: { rateLimit?: number } = {}) {
  const allow = createRateLimiter(opts.rateLimit ?? 5, 10 * 60 * 1000);

  return new Elysia()
    .use(cors({ origin: config.corsOrigins, methods: ["GET", "POST", "OPTIONS"] }))
    .onError(({ code, error, set }) => {
      if (code === "VALIDATION") {
        set.status = 422;
        return { ok: false, error: "Please check the form: some details are missing or invalid." };
      }
      if (code === "NOT_FOUND") {
        set.status = 404;
        return { ok: false, error: "Not found" };
      }
      console.error("[api] Unhandled error:", error);
      set.status = 500;
      return { ok: false, error: "Something went wrong. Please try again." };
    })
    .get("/", () => ({ name: "monolith-backend", ok: true }))
    .get("/health", () => ({ ok: true, mail: config.dryRun ? "dry-run" : config.provider }))
    .post(
      "/api/bookings",
      async ({ body, set, request, server }) => {
        const ip =
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || server?.requestIP(request)?.address || "unknown";
        if (!allow(ip)) {
          set.status = 429;
          return { ok: false, error: "Too many requests. Please try again in a few minutes." };
        }
        // Honeypot-free trimming of free text.
        const booking = { ...body, name: body.name.trim(), message: body.message?.trim() ?? "" };

        try {
          const agency = agencyEmail(booking);
          await mailer.send({ to: config.agencyEmail || booking.email, replyTo: booking.email, ...agency });
        } catch (err) {
          console.error("[api] Failed to send booking email:", (err as Error).message);
          set.status = 502;
          return { ok: false, error: "We could not send your request right now. Please try again shortly." };
        }
        // The request has reached the agency; a failed visitor confirmation is logged but not shown as a failure.
        try {
          await mailer.send({ to: booking.email, ...visitorEmail(booking) });
        } catch (err) {
          console.error("[api] Booking delivered, but the visitor confirmation failed:", (err as Error).message);
        }
        return { ok: true };
      },
      { body: bookingSchema },
    );
}
