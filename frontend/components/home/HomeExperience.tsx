"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import { FLOORS, availableCount, formatArea, formatINR, getFloor, isPenthouse } from "@/lib/building";
import type { TimeOfDay } from "./BuildingScene";

const BuildingScene = dynamic(() => import("./BuildingScene"), {
  ssr: false,
  loading: () => null,
});

const REVEAL_START = 0.08;
const REVEAL_SPAN = 0.72;

function litLevel(progress: number) {
  const t = ((progress - REVEAL_START) / REVEAL_SPAN) * FLOORS.length;
  return Math.max(0, Math.min(FLOORS.length, Math.floor(t + 0.001)));
}

/** Hover widget: a frosted card that follows the pointer and shows the floor's details. */
function FloorWidget({ level, x, y }: { level: number; x: number; y: number }) {
  const floor = getFloor(level);
  if (!floor) return null;
  const avail = availableCount(floor);
  const w = 300;
  const left = Math.min(x + 22, (typeof window !== "undefined" ? window.innerWidth : 1200) - w - 16);
  const top = Math.max(80, y - 90);
  const gold = floor.apartments.some(isPenthouse);
  return (
    <div className="pointer-events-none fixed z-40" style={{ left, top, width: w }}>
      <div key={level} className="glass animate-pop-in rounded-2xl p-5">
        <p className={`eyebrow ${gold ? "!text-gold" : ""}`}>Level {String(level).padStart(2, "0")}</p>
        <p className="font-display mt-1 text-2xl text-white">{floor.name}</p>
        <p className="mt-1 text-xs text-white/55">{floor.tagline}</p>
        <p className={`mt-2 text-xs ${gold ? "text-gold" : "text-white/70"}`}>
          {floor.apartments[0].tier.name} tier · {floor.apartments[0].tier.summary}
        </p>
        <p className="mt-3 text-sm text-white/80">
          {floor.apartments.length} residences · <span className="text-glow">{avail} available</span>
        </p>
        <ul className="mt-3 space-y-2">
          {floor.apartments.map((a) => (
            <li key={a.id} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-sm">
              <span>
                <span className="font-medium text-white">{a.id}</span>
                <span className="ml-2 text-white/55">{a.type}</span>
              </span>
              <span className="flex items-center gap-2 text-xs text-white/60">
                {formatArea(a.areaSqft)}
                <StatusDot available={a.status === "available"} gold={isPenthouse(a)} />
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-white/70">
          From <span className="text-white">{formatINR(floor.apartments[0].nightlyRate)}</span> / night
        </p>
        <p className="mt-2 text-[11px] uppercase tracking-[0.2em] text-white/40">Click to select this floor</p>
      </div>
    </div>
  );
}

export function StatusDot({ available, gold }: { available: boolean; gold?: boolean }) {
  return (
    <span
      title={available ? "Available" : "Sold"}
      className={`inline-block h-2 w-2 rounded-full ${
        available ? (gold ? "bg-gold shadow-[0_0_8px_#d8b25a]" : "bg-glow shadow-[0_0_8px_#ffb36b]") : "bg-white/20"
      }`}
    />
  );
}

export default function HomeExperience() {
  const router = useRouter();
  const sectionRef = useRef<HTMLElement>(null);
  const progressRef = useRef(0);
  const [progress, setProgress] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [opening, setOpening] = useState<number | null>(null);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [time, setTime] = useState<TimeOfDay>("night");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      const p = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0;
      progressRef.current = p;
      setProgress(p);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const selectFloor = useCallback(
    (level: number | null) => {
      if (opening !== null) return;
      setSelected(level);
      if (level !== null) setHovered(null);
    },
    [opening],
  );

  const openTimer = useRef<number | undefined>(undefined);

  // Next.js keeps visited pages alive (React <Activity>) so Back restores them instantly. Effects
  // re-run when the page is shown again, so reset the "opening" transition here; otherwise the
  // building would come back with its floors still lifted and the UI hidden.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setOpening(null);
    setSelected(null);
    setHovered(null);
    /* eslint-enable react-hooks/set-state-in-effect */
    const onPageShow = () => {
      setOpening(null);
      setSelected(null);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      window.clearTimeout(openTimer.current);
    };
  }, []);

  const openFloor = useCallback(
    (level: number | null) => {
      if (level === null || opening !== null) return;
      setHovered(null);
      setSelected(level);
      setOpening(level);
      // Let the "floor opens" animation play, then hand over to the floor plan page.
      openTimer.current = window.setTimeout(() => startTransition(() => router.push(`/floors/${level}`)), 1500);
    },
    [opening, router],
  );

  useEffect(() => {
    for (const f of FLOORS) router.prefetch(`/floors/${f.level}`);
  }, [router]);

  const titleOpacity = Math.max(0, 1 - progress / 0.12);
  const lit = litLevel(progress);
  const showUi = opening === null;

  return (
    <section ref={sectionRef} id="residences" className="relative" style={{ height: "520vh" }}>
      <div
        className="sticky top-0 h-screen w-full overflow-hidden"
        onPointerMove={(e) => setPointer({ x: e.clientX, y: e.clientY })}
      >
        <div className="absolute inset-0">
          <BuildingScene
            progressRef={progressRef}
            hovered={hovered}
            selected={selected}
            opening={opening}
            time={time}
            onHover={setHovered}
            onSelect={selectFloor}
            onReady={() => setReady(true)}
          />
        </div>

        {/* vignette */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(11,12,14,0.6)_100%)]" />

        {/* Hero title */}
        <div
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center transition-opacity duration-300"
          style={{ opacity: showUi ? titleOpacity : 0 }}
        >
          <p className="eyebrow animate-rise">A residence in five levels</p>
          <h1 className="font-display animate-rise mt-4 [text-shadow:0_2px_30px_rgba(0,0,0,0.45)] text-5xl !font-extralight tracking-[0.42em] text-white sm:text-7xl md:text-8xl [animation-delay:150ms]">
            MONOLITH
          </h1>
          <p className="font-display animate-rise mt-5 text-lg text-white/70 sm:text-2xl [animation-delay:300ms]">
            Living above the ordinary.
          </p>
          <p className="eyebrow animate-rise mt-16 [animation-delay:600ms]">Scroll to light the building</p>
          <div className="mt-3 h-10 w-px animate-pulse bg-gradient-to-b from-white/60 to-transparent" />
        </div>

        {/* Level counter */}
        <div
          className="pointer-events-none absolute bottom-8 right-6 text-right transition-opacity duration-500 sm:right-10"
          style={{ opacity: showUi && progress > 0.06 ? 1 : 0 }}
        >
          <p className="eyebrow">Now lit</p>
          <p className="font-display text-5xl text-white">
            {lit === 0 ? "—" : `L${lit}`}
            <span className="text-white/30"> / L5</span>
          </p>
          <div className="mt-2 flex justify-end gap-3 text-xs text-white/50">
            <span className="flex items-center gap-1.5"><StatusDot available /> Available</span>
            <span className="flex items-center gap-1.5"><StatusDot available gold /> Penthouse</span>
            <span className="flex items-center gap-1.5"><StatusDot available={false} /> Sold</span>
          </div>
        </div>

        {/* Floor picker */}
        <nav
          aria-label="Choose a floor"
          className="absolute left-4 top-1/2 z-30 -translate-y-1/2 transition-all duration-500 sm:left-8"
          style={{ opacity: showUi && progress > 0.04 ? 1 : 0, transform: `translateY(-50%) translateX(${showUi ? 0 : -20}px)` }}
        >
          <p className="eyebrow mb-3 hidden sm:block">Floors</p>
          <ul className="glass flex flex-col gap-1 rounded-2xl p-2">
            {[...FLOORS].reverse().map((f) => {
              const active = hovered === f.level;
              const gold = f.apartments.some(isPenthouse);
              return (
                <li key={f.level}>
                  <button
                    type="button"
                    onMouseEnter={(e) => {
                      setHovered(f.level);
                      const r = e.currentTarget.getBoundingClientRect();
                      setPointer({ x: r.right, y: r.top + r.height / 2 });
                    }}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={(e) => {
                      setHovered(f.level);
                      const r = e.currentTarget.getBoundingClientRect();
                      setPointer({ x: r.right, y: r.top + r.height / 2 });
                    }}
                    onBlur={() => setHovered(null)}
                    onClick={() => selectFloor(selected === f.level ? null : f.level)}
                    aria-pressed={selected === f.level}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition ${
                      selected === f.level
                        ? "bg-glow/20 text-white ring-1 ring-glow/50"
                        : active
                          ? "bg-white/15 text-white"
                          : "text-white/60 hover:text-white"
                    }`}
                  >
                    <span className={`font-display text-lg ${gold ? "text-gold" : ""}`}>L{f.level}</span>
                    <span className="hidden sm:inline">
                      {availableCount(f)}/{f.apartments.length} available
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {showUi && hovered !== null && hovered !== selected && (
          <FloorWidget level={hovered} x={pointer.x} y={pointer.y} />
        )}

        {/* Selected floor card */}
        {showUi && selected !== null && (
          <SelectedFloorCard level={selected} onClose={() => setSelected(null)} onOpen={() => openFloor(selected)} />
        )}

        {/* Day / sunset / night switch */}
        <div
          className="absolute right-4 top-20 z-30 transition-opacity duration-500 sm:right-8"
          style={{ opacity: showUi ? 1 : 0 }}
        >
          <div className="glass flex rounded-full p-1 text-xs" role="radiogroup" aria-label="Lighting">
            {(["day", "sunset", "night"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={time === t}
                onClick={() => setTime(t)}
                className={`rounded-full px-3 py-1.5 capitalize transition ${
                  time === t ? "bg-white text-graphite-950" : "text-white/70 hover:text-white"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Loading screen */}
        <div
          className={`absolute inset-0 z-50 flex flex-col items-center justify-center bg-graphite-950 transition-opacity duration-1000 ${
            ready ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          <p className="font-display text-2xl !font-extralight tracking-[0.5em] text-white/80">MONOLITH</p>
          <div className="mt-6 h-px w-40 overflow-hidden bg-white/10">
            <div className="h-full w-1/2 animate-[loader_1.2s_ease-in-out_infinite] bg-glow" />
          </div>
          <p className="eyebrow mt-4">Drawing the building</p>
        </div>

        {/* Opening overlay */}
        {opening !== null && (
          <div className="pointer-events-none absolute inset-x-0 bottom-12 flex justify-center">
            <div className="glass animate-pop-in rounded-full px-6 py-3 text-sm text-white/80">
              Opening <span className="text-glow">{getFloor(opening)?.name}</span> floor plan…
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function SelectedFloorCard({ level, onClose, onOpen }: { level: number; onClose: () => void; onOpen: () => void }) {
  const floor = getFloor(level);
  if (!floor) return null;
  const gold = floor.apartments.some(isPenthouse);
  return (
    <aside
      key={level}
      className="glass animate-card-in absolute bottom-4 left-4 right-4 z-40 rounded-3xl p-6 sm:bottom-auto sm:left-auto sm:right-8 sm:top-1/2 sm:w-[360px] sm:-translate-y-1/2"
      aria-live="polite"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute right-4 top-4 rounded-full p-1 text-white/50 hover:bg-white/10 hover:text-white"
      >
        ✕
      </button>
      <p className={`eyebrow ${gold ? "!text-gold" : ""}`}>{gold ? "Penthouse level" : "Selected floor"}</p>
      <h2 className="font-display mt-1 text-4xl text-white">Level {level}</h2>
      <p className="mt-1 text-sm text-white/60">{floor.tagline}</p>
      <p className="mt-4 text-sm text-white/80">
        {floor.apartments.length} apartments · <span className="text-glow">{availableCount(floor)} available</span>
      </p>
      <ul className="mt-3 space-y-2">
        {floor.apartments.map((a) => (
          <li key={a.id} className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2.5 text-sm">
            <span>
              <span className="font-medium text-white">{a.id}</span>
              <span className="ml-2 text-white/55">{a.type}</span>
              <span className="block text-xs text-white/45">
                {formatArea(a.areaSqft)} · {formatINR(a.nightlyRate)} / night
              </span>
            </span>
            <span className="flex items-center gap-2 text-xs text-white/60">
              {a.status === "available" ? "Available" : "Sold"}
              <StatusDot available={a.status === "available"} gold={isPenthouse(a)} />
            </span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onOpen}
        className="mt-5 w-full rounded-full bg-glow px-5 py-3 text-sm font-medium text-graphite-950 transition hover:brightness-110"
      >
        View floor plan →
      </button>
    </aside>
  );
}
