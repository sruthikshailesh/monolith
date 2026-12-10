"use client";

import { useEffect, useState } from "react";
import BookingForm from "@/components/BookingForm";
import { FEES, formatINR, quote, type Apartment } from "@/lib/building";

const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Counts smoothly to the target number whenever it changes. */
function useCountUp(value: number, ms = 600) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const from = shown;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(from + (value - from) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, ms]);
  return shown;
}

function Line({ label, value, muted }: { label: string; value: number; muted?: boolean }) {
  const v = useCountUp(value);
  return (
    <div className={`flex justify-between py-1.5 text-sm ${muted ? "text-white/55" : "text-white/85"}`}>
      <span>{label}</span>
      <span className="tabular-nums">{formatINR(v)}</span>
    </div>
  );
}

export default function BillingPanel({ apartment, open, onClose }: { apartment: Apartment; open: boolean; onClose: () => void }) {
  const [tomorrow, setTomorrow] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");

  // Dates depend on "today", so set them on the client once the panel mounts.
  useEffect(() => {
    const now = Date.now();
    /* eslint-disable react-hooks/set-state-in-effect */
    setTomorrow(iso(new Date(now + DAY)));
    setCheckIn(iso(new Date(now + DAY)));
    setCheckOut(iso(new Date(now + 4 * DAY)));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  const [guests, setGuests] = useState(2);
  const [step, setStep] = useState<"quote" | "details" | "done">("quote");

  const nights =
    checkIn && checkOut ? Math.max(0, Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / DAY)) : 0;
  const q = quote(apartment.nightlyRate, nights);
  const total = useCountUp(q.total, 800);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div className={`fixed inset-0 z-[60] ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div
        className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-500 ${open ? "opacity-100" : "opacity-0"}`}
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Booking summary"
        className={`absolute bottom-0 right-0 top-0 flex w-full max-w-md flex-col overflow-y-auto border-l border-white/10 bg-graphite-900/95 p-6 shadow-2xl backdrop-blur-xl transition-transform duration-[650ms] ease-[cubic-bezier(.2,.8,.2,1)] sm:p-8 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="eyebrow">Your stay</p>
            <h2 className="font-display mt-1 text-3xl text-white">
              {apartment.id} · {apartment.type}
            </h2>
            <p className="mt-1 text-sm text-white/50">Level {apartment.floor} · {apartment.aspect}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 text-white/50 hover:bg-white/10 hover:text-white">
            ✕
          </button>
        </div>

        <div className={`mt-6 rounded-2xl border border-glow/30 bg-glow/10 p-5 transition-all duration-700 ${open ? "translate-y-0 opacity-100 delay-200" : "translate-y-4 opacity-0"}`}>
          <p className="text-xs uppercase tracking-[0.2em] text-glow/80">Price per night</p>
          <p className="font-display mt-1 text-4xl text-white">{formatINR(apartment.nightlyRate)}</p>
          <p className="mt-1 text-xs text-white/50">Rates rise with every floor. Level {apartment.floor} rate shown.</p>
        </div>

        {step === "quote" && (
          <div className={`transition-all duration-700 ${open ? "translate-y-0 opacity-100 delay-300" : "translate-y-4 opacity-0"}`}>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <label className="block">
                <span className="eyebrow mb-1.5 block">Check-in</span>
                <input
                  type="date"
                  value={checkIn}
                  min={tomorrow}
                  onChange={(e) => {
                    setCheckIn(e.target.value);
                    if (e.target.value >= checkOut) setCheckOut(iso(new Date(new Date(e.target.value).getTime() + DAY)));
                  }}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white [color-scheme:dark]"
                />
              </label>
              <label className="block">
                <span className="eyebrow mb-1.5 block">Check-out</span>
                <input
                  type="date"
                  value={checkOut}
                  min={checkIn ? iso(new Date(new Date(checkIn).getTime() + DAY)) : undefined}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white [color-scheme:dark]"
                />
              </label>
              <label className="col-span-2 block">
                <span className="eyebrow mb-1.5 block">Guests</span>
                <select
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white [color-scheme:dark]"
                >
                  {[1, 2, 3].map((g) => (
                    <option key={g} value={g}>
                      {g} guest{g > 1 ? "s" : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-6 divide-y divide-white/10 border-y border-white/10 py-2">
              <div className="pb-2">
                <Line label={`${formatINR(apartment.nightlyRate)} × ${nights} night${nights === 1 ? "" : "s"}`} value={q.subtotal} />
                <Line label="Cleaning fee" value={q.cleaning} muted />
                <Line label={`Service fee (${FEES.serviceRate * 100}%)`} value={q.service} muted />
                <Line label={`Taxes (${FEES.taxRate * 100}% GST)`} value={q.taxes} muted />
              </div>
              <div className="flex items-baseline justify-between pt-3">
                <span className="text-white">Total</span>
                <span className="font-display text-3xl tabular-nums text-glow">{formatINR(total)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={nights < 1}
              onClick={() => setStep("details")}
              className="mt-6 w-full rounded-full bg-glow px-6 py-3.5 text-sm font-medium text-graphite-950 transition hover:brightness-110 disabled:opacity-50"
            >
              Continue: your details
            </button>
            <p className="mt-3 text-center text-xs text-white/40">No payment is taken now. Our team confirms availability by email.</p>
          </div>
        )}

        {step === "details" && (
          <div className="animate-card-in mt-6">
            <button type="button" onClick={() => setStep("quote")} className="mb-4 text-sm text-white/50 hover:text-white">
              ← Back to summary
            </button>
            <p className="mb-4 text-sm text-white/70">
              {nights} night{nights === 1 ? "" : "s"}, {checkIn} to {checkOut} · Total <span className="text-glow">{formatINR(q.total)}</span>
            </p>
            <BookingForm
              defaultApartment={apartment.id}
              stay={{ checkIn, checkOut, nights, guests, nightlyRate: apartment.nightlyRate, total: q.total }}
              submitLabel="Request this stay"
              onSent={() => setStep("done")}
            />
          </div>
        )}

        {step === "done" && (
          <div className="animate-pop-in mt-8 text-center">
            <p className="font-display text-3xl text-white">Request received</p>
            <p className="mt-2 text-sm text-white/60">Check your inbox for a confirmation with the full summary.</p>
            <button type="button" onClick={onClose} className="mt-6 rounded-full border border-white/20 px-5 py-2.5 text-sm text-white/80 hover:bg-white/10">
              Back to the apartment
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
