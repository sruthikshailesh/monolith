export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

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
  try {
    const res = await fetch(`${API_URL}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) return { ok: false, error: data.error ?? `Request failed (${res.status})` };
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach the booking server. Please try again shortly." };
  }
}
