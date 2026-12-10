"use client";

import { useEffect, useState, type FormEvent } from "react";
import { FLOORS } from "@/lib/building";
import { sendBooking, wakeServer, type StayRequest } from "@/lib/api";

const input =
  "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-white/30 outline-none transition focus:border-glow/60 focus:bg-white/[0.07]";

export default function BookingForm({
  defaultApartment = "",
  stay,
  defaultDate = "",
  submitLabel = "Request a viewing",
  onSent,
}: {
  defaultApartment?: string;
  stay?: StayRequest;
  defaultDate?: string;
  submitLabel?: string;
  onSent?: () => void;
}) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  const [today, setToday] = useState<string | undefined>(undefined);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setToday(new Date().toISOString().slice(0, 10)), []);
  useEffect(() => {
    void wakeServer();
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (k: string) => String(form.get(k) ?? "").trim();
    setState("sending");
    setError("");
    const result = await sendBooking({
      name: get("name"),
      email: get("email"),
      phone: get("phone"),
      preferredDate: get("preferredDate"),
      apartment: get("apartment"),
      message: get("message"),
      stay,
    });
    if (result.ok) {
      setState("sent");
      onSent?.();
    } else {
      setState("error");
      setError(result.error);
    }
  }

  if (state === "sent") {
    return (
      <div className="animate-pop-in rounded-2xl border border-glow/30 bg-glow/10 p-8 text-center">
        <p className="font-display text-3xl text-white">Thank you.</p>
        <p className="mt-2 text-sm text-white/70">
          Your request is with our team. We have sent a confirmation to your inbox and will be in touch within one working day.
        </p>
        <button type="button" className="mt-5 text-sm text-glow hover:underline" onClick={() => setState("idle")}>
          Send another request
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <label className="block">
        <span className="eyebrow mb-1.5 block">Name</span>
        <input name="name" required minLength={2} maxLength={100} autoComplete="name" className={input} placeholder="Your full name" />
      </label>
      <label className="block">
        <span className="eyebrow mb-1.5 block">Email</span>
        <input name="email" type="email" required maxLength={200} autoComplete="email" className={input} placeholder="you@example.com" />
      </label>
      <label className="block">
        <span className="eyebrow mb-1.5 block">Phone</span>
        <input
          name="phone"
          type="tel"
          required
          pattern="[0-9+()\-\s]{7,20}"
          autoComplete="tel"
          className={input}
          placeholder="+91 98765 43210"
        />
      </label>
      <label className="block">
        <span className="eyebrow mb-1.5 block">{stay ? "Viewing date (optional)" : "Preferred date"}</span>
        <input
          name="preferredDate"
          type="date"
          required={!stay}
          min={today}
          defaultValue={defaultDate}
          className={`${input} [color-scheme:dark]`}
        />
      </label>
      <label className="block sm:col-span-2">
        <span className="eyebrow mb-1.5 block">Apartment</span>
        <select name="apartment" defaultValue={defaultApartment} className={`${input} [color-scheme:dark]`}>
          <option value="">Any apartment / not sure yet</option>
          {FLOORS.map((f) => (
            <optgroup key={f.level} label={f.name}>
              {f.apartments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id} · {a.type}
                  {a.status === "sold" ? " (sold)" : ""}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="block sm:col-span-2">
        <span className="eyebrow mb-1.5 block">Message</span>
        <textarea name="message" rows={4} maxLength={2000} className={input} placeholder="Anything we should know before your visit?" />
      </label>
      {state === "error" && (
        <p role="alert" className="text-sm text-red-300 sm:col-span-2">
          {error}
        </p>
      )}
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={state === "sending"}
          className="w-full rounded-full bg-glow px-6 py-3.5 text-sm font-medium text-graphite-950 transition hover:brightness-110 disabled:opacity-60 sm:w-auto"
        >
          {state === "sending" ? "Sending…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
