"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import FloorPlan from "@/components/apartment/FloorPlan";
import { StatusDot } from "@/components/home/HomeExperience";
import { formatArea, formatINR, isPenthouse, type Floor } from "@/lib/building";

/** Top-down view of a floor. Hovering (or tapping) a home shows a card with its key facts. */
export default function FloorView({ floor }: { floor: Floor }) {
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [pinned, setPinned] = useState<string | null>(null);
  const shown = hover ?? pinned;
  const apt = floor.apartments.find((a) => a.id === shown);

  return (
    <div className="relative" onPointerLeave={() => setHover(null)}>
      <div className="animate-[unfold_0.9s_cubic-bezier(.2,.7,.2,1)_both]">
        <FloorPlan
          apartments={floor.apartments}
          mode="apartments"
          hoveredApartment={shown}
          onApartmentHover={(id, e) => {
            if (e?.pointerType === "touch") return;
            setHover(id);
            if (e) setPos({ x: e.clientX, y: e.clientY });
          }}
          onApartmentClick={(id) => {
            // On touch screens the first tap shows the card; the card's button opens the apartment.
            if (window.matchMedia("(hover: none)").matches && pinned !== id) {
              setPinned(id);
              return;
            }
            router.push(`/floors/${floor.level}/${id}`);
          }}
        />
      </div>
      {apt && (
        <div
          className="pointer-events-none fixed z-40 hidden w-72 [@media(hover:hover)]:block"
          style={{ left: Math.min(pos.x + 20, (typeof window !== "undefined" ? window.innerWidth : 1200) - 300), top: pos.y - 40 }}
        >
          <ApartmentCard apt={apt} />
        </div>
      )}
      {pinned && apt && (
        <div className="mt-4 [@media(hover:hover)]:hidden">
          <ApartmentCard apt={apt} />
          <Link
            href={`/floors/${floor.level}/${apt.id}`}
            className="mt-3 block rounded-full bg-glow px-5 py-3 text-center text-sm font-medium text-graphite-950"
          >
            Open {apt.id} →
          </Link>
        </div>
      )}
    </div>
  );
}

export function ApartmentCard({ apt }: { apt: Floor["apartments"][number] }) {
  const available = apt.status === "available";
  return (
    <div key={apt.id} className="glass animate-pop-in rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <p className={`eyebrow ${isPenthouse(apt) ? "!text-gold" : ""}`}>{apt.id}</p>
        <span className="flex items-center gap-2 text-xs text-white/70">
          <StatusDot available={available} gold={isPenthouse(apt)} />
          {available ? "Available" : "Sold"}
        </span>
      </div>
      <p className="font-display mt-1 text-2xl text-white">{apt.type}</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <Fact k="Area" v={formatArea(apt.areaSqft)} />
        <Fact k="Bedrooms" v={apt.bedrooms} />
        <Fact k="Bathrooms" v={apt.bathrooms} />
        <Fact k="Balconies" v={apt.balconies} />
        <Fact k="Aspect" v={apt.aspect} />
        <Fact k="Per night" v={formatINR(apt.nightlyRate)} />
      </dl>
      <p className="mt-4 text-[11px] uppercase tracking-[0.18em] text-white/40">{apt.tier.name} finishes</p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {apt.tier.highlights.map((h) => (
          <li key={h} className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-white/70">
            {h}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Fact({ k, v }: { k: string; v: string | number }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-[0.18em] text-white/40">{k}</dt>
      <dd className="text-white/90">{v}</dd>
    </div>
  );
}
