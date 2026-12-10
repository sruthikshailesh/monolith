"use client";

import type { Apartment, Furniture, Room, Wall } from "@/lib/building";

const FILL: Record<Room["kind"], string> = {
  living: "#2e271f",
  bedroom: "#2a241e",
  kitchen: "#25272a",
  bath: "#262a2c",
  foyer: "#29241f",
  laundry: "#242628",
};

const OUTDOOR_FILL: Record<string, string> = { balcony: "#24291f", terrace: "#24291f" };

/** Simple top-down furniture symbols drawn from the shared furniture list. */
function FurnitureGlyph({ it }: { it: Furniture }) {
  const stroke = "rgba(232,228,220,0.38)";
  const sw = 0.04;
  const { x, y, w, h } = it;
  switch (it.kind) {
    case "rug":
      return <rect x={x} y={y} width={w} height={h} fill="rgba(255,255,255,0.035)" stroke={stroke} strokeWidth={sw} strokeDasharray="0.1 0.08" />;
    case "stool":
    case "sideTable":
    case "floorLamp":
    case "plant":
      return <circle cx={x + w / 2} cy={y + h / 2} r={w / 2} fill="none" stroke={stroke} strokeWidth={sw} />;
    case "bed":
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="none" stroke={stroke} strokeWidth={sw} />
          <rect x={x + 0.1} y={y + 0.12} width={0.45} height={h / 2 - 0.18} fill="none" stroke={stroke} strokeWidth={sw} />
          <rect x={x + 0.1} y={y + h / 2 + 0.06} width={0.45} height={h / 2 - 0.18} fill="none" stroke={stroke} strokeWidth={sw} />
          <line x1={x + w * 0.55} x2={x + w * 0.55} y1={y} y2={y + h} stroke={stroke} strokeWidth={sw} />
        </g>
      );
    case "sectional":
      return (
        <path
          d={`M ${x + w - 0.9} ${y} H ${x + w} V ${y + h} H ${x} V ${y + h - 1.0} H ${x + w - 0.9} Z`}
          fill="none"
          stroke={stroke}
          strokeWidth={sw}
        />
      );
    case "toilet":
      return <ellipse cx={x + w / 2 - 0.05} cy={y + h / 2} rx={w / 2} ry={h / 2} fill="none" stroke={stroke} strokeWidth={sw} />;
    case "shower":
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="none" stroke={stroke} strokeWidth={sw} />
          <line x1={x} y1={y + h} x2={x + w} y2={y} stroke={stroke} strokeWidth={sw} />
        </g>
      );
    case "hob":
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="none" stroke={stroke} strokeWidth={sw} />
          {[0.35, 0.75].map((f) => (
            <circle key={f} cx={x + w / 2} cy={y + h * f} r={0.12} fill="none" stroke={stroke} strokeWidth={sw} />
          ))}
        </g>
      );
    case "armchair":
    case "bench":
      return <rect x={x} y={y} width={w} height={h} rx={0.12} fill="none" stroke={stroke} strokeWidth={sw} />;
    case "bathtub":
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} rx={0.2} fill="none" stroke={stroke} strokeWidth={sw} />
          <rect x={x + 0.1} y={y + 0.1} width={w - 0.2} height={h - 0.2} rx={0.15} fill="none" stroke={stroke} strokeWidth={sw / 2} />
        </g>
      );
    case "piano":
      return (
        <path
          d={`M ${x} ${y} H ${x + w} V ${y + h * 0.45} C ${x + w} ${y + h * 0.9} ${x + w * 0.55} ${y + h} ${x + w * 0.35} ${y + h} C ${x + w * 0.1} ${y + h} ${x} ${y + h * 0.8} ${x} ${y + h * 0.55} Z`}
          fill="none"
          stroke={stroke}
          strokeWidth={sw}
        />
      );
    case "outdoorTable":
      return w > 1 ? (
        <rect x={x} y={y} width={w} height={h} fill="none" stroke={stroke} strokeWidth={sw} />
      ) : (
        <circle cx={x + w / 2} cy={y + h / 2} r={w / 2} fill="none" stroke={stroke} strokeWidth={sw} />
      );
    case "diningTable":
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="none" stroke={stroke} strokeWidth={sw} />
          {Array.from({ length: Math.max(2, Math.round(Math.max(w, h) / 0.7)) }, (_, k) => {
            const n = Math.max(2, Math.round(Math.max(w, h) / 0.7));
            return h > w ? (
              <g key={k}>
                <rect x={x - 0.5} y={y + ((k + 0.5) * h) / n - 0.2} width={0.4} height={0.4} fill="none" stroke={stroke} strokeWidth={sw / 2} />
                <rect x={x + w + 0.1} y={y + ((k + 0.5) * h) / n - 0.2} width={0.4} height={0.4} fill="none" stroke={stroke} strokeWidth={sw / 2} />
              </g>
            ) : null;
          })}
        </g>
      );
    case "lounger":
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} rx={0.08} fill="none" stroke={stroke} strokeWidth={sw} />
          <line x1={x} x2={x + w} y1={y + Math.min(0.5, h * 0.3)} y2={y + Math.min(0.5, h * 0.3)} stroke={stroke} strokeWidth={sw / 2} />
        </g>
      );
    case "planter":
      return <rect x={x} y={y} width={w} height={h} fill="rgba(110,150,90,0.18)" stroke={stroke} strokeWidth={sw} />;
    case "bookshelf":
    case "wineCabinet":
    case "wardrobe":
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="none" stroke={stroke} strokeWidth={sw} />
          <line x1={x} y1={y} x2={x + w} y2={y + h} stroke={stroke} strokeWidth={sw / 2} />
        </g>
      );
    default:
      return <rect x={x} y={y} width={w} height={h} fill="none" stroke={stroke} strokeWidth={sw} />;
  }
}

const CORE = 3; // lift + stair core width between the two homes, metres

/** Draws a wall as thick dark strokes, leaving gaps for doors and thin blue lines for windows. */
function WallLines({ wall }: { wall: Wall }) {
  const horizontal = wall.y1 === wall.y2;
  const start = horizontal ? wall.x1 : wall.y1;
  const end = horizontal ? wall.x2 : wall.y2;
  const cuts = [...(wall.openings ?? [])].sort((p, q) => p.from - q.from);
  const segs: { a: number; b: number; kind: "wall" | "window" }[] = [];
  let cur = start;
  for (const o of cuts) {
    if (o.from > cur) segs.push({ a: cur, b: o.from, kind: "wall" });
    if (o.window) segs.push({ a: o.from, b: o.to, kind: "window" });
    cur = o.to;
  }
  if (cur < end) segs.push({ a: cur, b: end, kind: "wall" });
  const t = wall.exterior ? 0.24 : 0.14;
  if (wall.railing)
    return (
      <line x1={wall.x1} y1={wall.y1} x2={wall.x2} y2={wall.y2} stroke="#8fc6d6" strokeWidth={0.06} strokeDasharray="0.18 0.1" />
    );
  const frontDoors = wall.exterior && horizontal && wall.y1 === 0 ? cuts.filter((o) => !o.window) : [];
  return (
    <g>
      {/* front door swing: leaf opens into the entry, hinged on the left jamb */}
      {frontDoors.map((o, i) => {
        const r = o.to - o.from;
        return (
          <g key={`door${i}`}>
            <line x1={o.from} y1={0} x2={o.from} y2={r} stroke="#f1ece2" strokeWidth={0.05} />
            <path d={`M ${o.from} ${r} A ${r} ${r} 0 0 0 ${o.to} 0`} fill="none" stroke="rgba(241,236,226,0.5)" strokeWidth={0.03} strokeDasharray="0.08 0.06" />
          </g>
        );
      })}
      {segs.map((s, i) => {
        const p1 = horizontal ? [s.a, wall.y1] : [wall.x1, s.a];
        const p2 = horizontal ? [s.b, wall.y1] : [wall.x1, s.b];
        return s.kind === "wall" ? (
          <line key={i} x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke="#f1ece2" strokeWidth={t} strokeLinecap="square" />
        ) : (
          <g key={i}>
            <line x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke="#8fc6d6" strokeWidth={0.06} />
            <line
              x1={p1[0] + (horizontal ? 0 : 0.1)}
              y1={p1[1] + (horizontal ? 0.1 : 0)}
              x2={p2[0] + (horizontal ? 0 : 0.1)}
              y2={p2[1] + (horizontal ? 0.1 : 0)}
              stroke="#8fc6d6"
              strokeWidth={0.03}
            />
          </g>
        );
      })}
    </g>
  );
}

export type RoomPick = { apartmentId: string; roomId: string };

/**
 * A 2D floor plan drawn from each apartment's room layout. With two apartments it draws the whole
 * floor plate: home A on the left, the lift core in the middle, home B on the right.
 */
export default function FloorPlan({
  apartments,
  active,
  onPick,
  zoomTo,
  mode = "rooms",
  hoveredApartment,
  onApartmentHover,
  onApartmentClick,
}: {
  apartments: Apartment[];
  active?: RoomPick | null;
  onPick?: (pick: RoomPick) => void;
  /** When set, the plan zooms into this room (used for the plan → 3D transition). */
  zoomTo?: RoomPick | null;
  /** "rooms": each room is clickable. "apartments": each whole apartment is hoverable / clickable. */
  mode?: "rooms" | "apartments";
  hoveredApartment?: string | null;
  onApartmentHover?: (id: string | null, e?: React.PointerEvent) => void;
  onApartmentClick?: (id: string) => void;
}) {
  const roomsClickable = mode === "rooms";
  const pad = 1.2;
  const offsets: number[] = [];
  let x = pad;
  apartments.forEach((a, i) => {
    offsets.push(x);
    x += a.layout.width + (i < apartments.length - 1 ? CORE : 0);
  });
  const totalW = x + pad;
  const totalH = Math.max(...apartments.map((a) => a.layout.depth)) + pad * 2 + 1.2;

  let transform = "none";
  if (zoomTo) {
    const i = apartments.findIndex((a) => a.id === zoomTo.apartmentId);
    const room = apartments[i]?.layout.rooms.find((r) => r.id === zoomTo.roomId);
    if (room) {
      const cx = ((offsets[i] + room.x + room.w / 2) / totalW) * 100;
      const cy = ((pad + 1.2 + room.y + room.h / 2) / totalH) * 100;
      const scale = Math.min(6, Math.max(2.5, Math.min(totalW / room.w, totalH / room.h) * 0.7));
      transform = `translate(${50 - cx}%, ${50 - cy}%) scale(${scale})`;
    }
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#141518]">
      <svg
        viewBox={`0 0 ${totalW} ${totalH}`}
        className="mx-auto block max-h-[78vh] w-full transition-[transform,opacity,filter] duration-[900ms] ease-[cubic-bezier(.6,0,.2,1)]"
        style={{
          transform,
          transformOrigin: "50% 50%",
          opacity: zoomTo ? 0.15 : 1,
          filter: zoomTo ? "blur(2px)" : "none",
        }}
        role="img"
        aria-label="Floor plan"
      >
        <defs>
          <pattern id="grid" width="1" height="1" patternUnits="userSpaceOnUse">
            <path d="M 1 0 L 0 0 0 1" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="0.03" />
          </pattern>
        </defs>
        <rect width={totalW} height={totalH} fill="url(#grid)" />
        {apartments.map((a, i) => {
          const ox = offsets[i];
          const oy = pad + 1.2;
          const sold = a.status === "sold";
          return (
            <g
              key={a.id}
              transform={`translate(${ox} ${oy})`}
              opacity={sold ? 0.6 : 1}
              className={mode === "apartments" ? "cursor-pointer" : undefined}
              onPointerEnter={mode === "apartments" ? (e) => onApartmentHover?.(a.id, e) : undefined}
              onPointerMove={mode === "apartments" ? (e) => onApartmentHover?.(a.id, e) : undefined}
              onPointerLeave={mode === "apartments" ? () => onApartmentHover?.(null) : undefined}
              onClick={mode === "apartments" ? () => onApartmentClick?.(a.id) : undefined}
            >
              <text x={0} y={-0.45} fontSize={0.45} fill="#e8e4dc" style={{ letterSpacing: "0.06em" }}>
                {a.id}
                <tspan dx={0.25} fill="rgba(232,228,220,0.5)">
                  {a.type}
                </tspan>
              </text>
              <text x={a.layout.width} y={-0.45} fontSize={0.32} textAnchor="end" fill={sold ? "#888" : "#ffb36b"} style={{ letterSpacing: "0.12em" }}>
                {sold ? "SOLD" : "AVAILABLE"}
              </text>
              {a.layout.rooms.map((room) => {
                const isActive = active?.apartmentId === a.id && active.roomId === room.id;
                return (
                  <g
                    key={room.id}
                    className={roomsClickable ? "group cursor-pointer" : undefined}
                    onClick={roomsClickable ? () => onPick?.({ apartmentId: a.id, roomId: room.id }) : undefined}
                    role={roomsClickable ? "button" : undefined}
                    tabIndex={roomsClickable ? 0 : undefined}
                    aria-label={roomsClickable ? `${a.id} ${room.name}, open in 3D` : undefined}
                    onKeyDown={
                      roomsClickable
                        ? (e) => {
                            if (e.key === "Enter" || e.key === " ") onPick?.({ apartmentId: a.id, roomId: room.id });
                          }
                        : undefined
                    }
                  >
                    <rect
                      x={room.x}
                      y={room.y}
                      width={room.w}
                      height={room.h}
                      fill={isActive ? "#5a4228" : hoveredApartment === a.id ? "#3b3024" : OUTDOOR_FILL[room.id] ?? FILL[room.kind]}
                      stroke="none"
                      className="transition-[fill] duration-200 group-hover:fill-[#4a3a28]"
                    />
                    <text
                      x={room.x + room.w / 2}
                      y={room.y + room.h / 2}
                      fontSize={Math.min(0.4, room.w / 8.5)}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#e8e4dc"
                      className="pointer-events-none select-none"
                    >
                      {room.name}
                    </text>
                    <text
                      x={room.x + room.w / 2}
                      y={room.y + room.h / 2 + 0.45}
                      fontSize={Math.min(0.26, room.w / 11)}
                      textAnchor="middle"
                      fill="rgba(232,228,220,0.45)"
                      className="pointer-events-none select-none"
                    >
                      {room.w.toFixed(1)} × {room.h.toFixed(1)} m
                    </text>
                  </g>
                );
              })}
              <g className="pointer-events-none">
                {a.layout.furniture.map((it, k) => (
                  <FurnitureGlyph key={k} it={it} />
                ))}
                {a.layout.walls.map((w, k) => (
                  <WallLines key={k} wall={w} />
                ))}
              </g>
              {hoveredApartment === a.id && (
                <rect x={-0.15} y={-0.15} width={a.layout.width + 0.3} height={a.layout.depth + 0.3} fill="none" stroke="#ffb36b" strokeWidth={0.08} />
              )}
            </g>
          );
        })}
        {apartments.length > 1 && (
          <g transform={`translate(${offsets[0] + apartments[0].layout.width} ${pad + 1.2})`}>
            <rect width={CORE} height={Math.min(...apartments.map((a) => a.layout.depth))} fill="#1a1b1e" stroke="#555" strokeWidth={0.08} />
            <text x={CORE / 2} y={2} fontSize={0.32} textAnchor="middle" fill="#888">
              LIFT
            </text>
            <rect x={0.6} y={2.6} width={1.8} height={1.8} fill="none" stroke="#666" strokeWidth={0.06} />
            <text x={CORE / 2} y={6} fontSize={0.32} textAnchor="middle" fill="#888">
              STAIRS
            </text>
            {Array.from({ length: 8 }, (_, k) => (
              <line key={k} x1={0.4} x2={2.6} y1={6.6 + k * 0.35} y2={6.6 + k * 0.35} stroke="#555" strokeWidth={0.05} />
            ))}
          </g>
        )}
        <text x={pad} y={totalH - 0.35} fontSize={0.3} fill="rgba(232,228,220,0.4)">
          {mode === "rooms" ? "Entrance at top · windows along the bottom" : "Hover a home for details · click to open it"}
        </text>
      </svg>
    </div>
  );
}
