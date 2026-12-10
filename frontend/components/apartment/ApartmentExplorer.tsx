"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import FloorPlan, { type RoomPick } from "./FloorPlan";
import BillingPanel from "./BillingPanel";
import type { Apartment } from "@/lib/building";

const ApartmentModel = dynamic(() => import("./ApartmentModel"), { ssr: false });

// Rooms offered as tabs in the 360° tour (all rooms except the small hall).
const TOUR_ORDER = ["living", "kitchen", "dining", "study", "bedroom", "bath", "balcony", "terrace", "entry", "laundry"];

export default function ApartmentExplorer({ apartment }: { apartment: Apartment }) {
  const rooms = TOUR_ORDER.map((id) => apartment.layout.rooms.find((r) => r.id === id)!).filter(Boolean);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<RoomPick | null>(null);
  const [ready, setReady] = useState(false);
  const [billing, setBilling] = useState(false);
  const viewer = useRef<HTMLDivElement>(null);
  const room = apartment.layout.rooms.find((r) => r.id === roomId) ?? null;
  const sold = apartment.status === "sold";

  const enterRoom = useCallback(
    (id: string | null, fromPlan = false) => {
      if (fromPlan && id) {
        // Plan zooms into the room, then the 3D camera flies in.
        setZoom({ apartmentId: apartment.id, roomId: id });
        window.setTimeout(() => {
          setRoomId(id);
          if (window.innerWidth < 1024) viewer.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 450);
        window.setTimeout(() => setZoom(null), 1300);
      } else {
        setRoomId(id);
      }
    },
    [apartment.id],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !billing) setRoomId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [billing]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <div className="min-w-0">
        <div className="mb-3 flex items-center justify-between">
          <p className="eyebrow">Floor plan</p>
          <p className="text-xs text-white/40">Click a room to step inside</p>
        </div>
        <FloorPlan
          apartments={[apartment]}
          active={roomId ? { apartmentId: apartment.id, roomId } : null}
          onPick={(p) => enterRoom(p.roomId, true)}
          zoomTo={zoom}
        />
      </div>

      <div ref={viewer} className="min-w-0">
        <div className="mb-3 flex items-center justify-between">
          <p className="eyebrow">{room ? "360° room tour" : "3D apartment"}</p>
          <p className="text-xs text-white/40">{room ? "Drag to look around" : "Drag to orbit · scroll to zoom"}</p>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-3 sm:flex-wrap sm:overflow-visible" role="tablist" aria-label="Rooms">
          <Tab active={roomId === null} onClick={() => enterRoom(null)}>
            Overview
          </Tab>
          {rooms.map((r) => (
            <Tab key={r.id} active={roomId === r.id} onClick={() => enterRoom(r.id)}>
              {r.name}
            </Tab>
          ))}
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/10 bg-[#121315] touch-none">
          <ApartmentModel layout={apartment.layout} tier={apartment.tier} room={room} onReady={() => setReady(true)} />
          {!ready && (
            <div className="absolute inset-0 flex items-center justify-center">
              <p className="eyebrow animate-pulse">Furnishing the apartment…</p>
            </div>
          )}
          {room && (
            <div key={room.id} className="glass animate-pop-in pointer-events-none absolute left-4 top-4 rounded-xl px-4 py-2">
              <p className="text-sm text-white">{room.name}</p>
              <p className="text-xs text-white/50">
                {room.w.toFixed(1)} × {room.h.toFixed(1)} m · {(room.w * room.h).toFixed(1)} m²
              </p>
            </div>
          )}
          {room && (
            <button
              type="button"
              onClick={() => enterRoom(null)}
              className="glass absolute right-4 top-4 rounded-full px-4 py-2 text-xs text-white/80 hover:text-white"
            >
              ← Overview
            </button>
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={sold}
            onClick={() => setBilling(true)}
            className="rounded-full bg-glow px-6 py-3 text-sm font-medium text-graphite-950 shadow-[0_0_30px_-8px_#ffb36b] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            Proceed with this residence →
          </button>
          {sold && <p className="text-sm text-white/50">This home is sold. Book a viewing to see similar homes.</p>}
        </div>
      </div>

      <BillingPanel apartment={apartment} open={billing} onClose={() => setBilling(false)} />
    </div>
  );
}

function Tab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`shrink-0 rounded-full px-4 py-2 text-xs transition ${
        active ? "bg-white text-graphite-950" : "border border-white/15 text-white/70 hover:border-white/40 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}
