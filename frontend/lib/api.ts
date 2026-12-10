/** The deployed Bun + Elysia backend on Railway. Used in production when NEXT_PUBLIC_API_URL is not set. */
const PRODUCTION_API = "https://monolith-production-aedb8a4d.up.railway.app";

// NEXT_PUBLIC_* values are inlined at build time, so changing the variable on Vercel needs a redeploy.
export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL?.trim() || (process.env.NODE_ENV === "production" ? PRODUCTION_API : "http://localhost:4000")
).replace(/\/+$/, "");

/**
 * Free hosting tiers (Render, Railway with sleep enabled) put the API to sleep and it can take up to a minute to wake.
 * Ping it as soon as a booking form appears so it is awake by the time the visitor presses send.
 */
let woken: Promise<void> | null = null;
export function wakeServer() {
  woken ??= fetch(`${API_URL}/health`, { cache: "no-store" })
    .then(() => undefined)
    .catch(() => {
      woken = null;
    });
  return woken;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type StayRequest = {
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  nightlyRate: number;
  total: number;
};

export type BookingRequest = {
  name: string;
  email: string;
  phone: string;
  preferredDate: string;
  apartment: string;
  message: string;
  stay?: StayRequest;
};

export async function sendBooking(body: BookingRequest): Promise<{ ok: true } | { ok: false; error: string }> {
  // Retry network failures (a sleeping server, a dropped connection) for up to about 90 seconds.
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`${API_URL}/api/bookings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) return { ok: false, error: data.error ?? `Request failed (${res.status})` };
      return { ok: true };
    } catch (err) {
      console.warn(`[booking] attempt ${attempt + 1} could not reach ${API_URL}:`, err);
      if (attempt < 3) await wait(4000);
    }
  }
  return {
    ok: false,
    error: "Could not reach the booking server. It may be waking up, so please try again in a minute.",
  };
}
