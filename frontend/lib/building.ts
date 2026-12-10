// Single source of truth for the Monolith building: floors, apartments and room layouts.

export type RoomKind = "living" | "bedroom" | "kitchen" | "bath" | "foyer" | "laundry";

/** Rectangles in metres. x runs left to right; y runs from the entrance (0) to the windows (depth). */
export type Rect = { x: number; y: number; w: number; h: number };

export type Room = Rect & { id: string; name: string; kind: RoomKind };

export type FurnitureKind =
  | "shower"
  | "vanity"
  | "toilet"
  | "cabinet"
  | "console"
  | "stool"
  | "washer"
  | "shelf"
  | "tallUnits"
  | "counter"
  | "hob"
  | "island"
  | "sectional"
  | "sideTable"
  | "tvUnit"
  | "floorLamp"
  | "wardrobe"
  | "desk"
  | "chair"
  | "rug"
  | "bed"
  | "nightstand"
  | "plant"
  | "armchair"
  | "bench"
  | "bookshelf"
  | "lounger"
  | "outdoorTable"
  | "planter"
  | "bathtub"
  | "piano"
  | "wineCabinet"
  | "diningTable"
  | "sideboard";

export type Furniture = Rect & { kind: FurnitureKind };

/** A wall segment with optional openings (doors / windows), in plan metres. */
export type Wall = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  exterior?: boolean;
  /** A glass balustrade instead of a full-height wall (balconies and terraces). */
  railing?: boolean;
  openings?: { from: number; to: number; window?: boolean }[];
};

export type Layout = {
  key: "1bhk" | "1bhk-balcony" | "1bhk-terrace";
  width: number;
  depth: number;
  rooms: Room[];
  furniture: Furniture[];
  walls: Wall[];
};

export type Status = "available" | "sold";

export type Apartment = {
  id: string;
  floor: number;
  unit: string;
  type: string;
  bedrooms: number;
  bathrooms: number;
  balconies: number;
  areaSqft: number;
  status: Status;
  aspect: string;
  /** Nightly stay rate in INR. Rises with every floor. */
  nightlyRate: number;
  tier: Tier;
  layout: Layout;
};

/** Each floor is its own design tier: finishes, furniture and outdoor space improve with the price. */
export type Tier = {
  level: number;
  name: string;
  summary: string;
  floor: "oakLight" | "oak" | "walnut" | "herringbone" | "travertine";
  wall: string;
  fabric: string;
  fabricAccent: string;
  cabinetry: string;
  accent: "black" | "brass" | "gold";
  highlights: string[];
};

export const TIERS: Tier[] = [
  {
    level: 1,
    name: "Essential",
    summary: "Light oak, soft whites and matte black fittings.",
    floor: "oakLight",
    wall: "#ebe6dd",
    fabric: "#9c9a95",
    fabricAccent: "#d9d4ca",
    cabinetry: "#1c1c1d",
    accent: "black",
    highlights: ["Light oak floors", "Matte black fittings", "Walk-in shower"],
  },
  {
    level: 2,
    name: "Classic",
    summary: "Natural oak, linen upholstery and a reading corner.",
    floor: "oak",
    wall: "#e9e2d6",
    fabric: "#8f8a80",
    fabricAccent: "#e3dbcd",
    cabinetry: "#26272a",
    accent: "black",
    highlights: ["Natural oak floors", "Reading armchair", "Bedroom bookshelf"],
  },
  {
    level: 3,
    name: "Signature",
    summary: "Smoked walnut, brass details and a marble-topped kitchen.",
    floor: "walnut",
    wall: "#e4dccd",
    fabric: "#6e6457",
    fabricAccent: "#cbb89c",
    cabinetry: "#3b2a1f",
    accent: "brass",
    highlights: ["Walnut floors", "Brushed brass fittings", "Upholstered bed bench"],
  },
  {
    level: 4,
    name: "Prestige",
    summary: "Herringbone oak, a freestanding bath and a private balcony.",
    floor: "herringbone",
    wall: "#e2d9c9",
    fabric: "#3f4a4f",
    fabricAccent: "#b9a58a",
    cabinetry: "#2e3a36",
    accent: "brass",
    highlights: ["Herringbone oak floors", "Freestanding bathtub", "Private balcony", "Wine cabinet"],
  },
  {
    level: 5,
    name: "Penthouse",
    summary: "Travertine floors, gold accents, a grand piano and a wraparound sky terrace.",
    floor: "travertine",
    wall: "#e6ddcd",
    fabric: "#2f4a3f",
    fabricAccent: "#d8c3a0",
    cabinetry: "#141414",
    accent: "gold",
    highlights: ["Travertine floors", "Gold accents", "Baby grand piano", "Sky terrace with loungers", "Freestanding bathtub"],
  },
];

const room = (id: string, name: string, kind: RoomKind, x: number, y: number, w: number, h: number): Room => ({
  id,
  name,
  kind,
  x,
  y,
  w,
  h,
});
const f = (kind: FurnitureKind, x: number, y: number, w: number, h: number): Furniture => ({ kind, x, y, w, h });

/**
 * The Monolith one-bedroom residence. Every home in the building uses this plan: an entry with a
 * laundry nook, a marble bathroom, an open L-shaped kitchen with a dining island, a living area
 * with a sectional sofa, and a bedroom with a double bed, desk and full-width wardrobe.
 */
export const RESIDENCE: Layout = {
  key: "1bhk",
  width: 7.6,
  depth: 10.2,
  rooms: [
    room("bath", "Bathroom", "bath", 0, 0, 2.7, 4.3),
    room("entry", "Entry", "foyer", 2.7, 0, 2.9, 1.9),
    room("laundry", "Laundry", "laundry", 5.6, 0, 2.0, 1.9),
    room("hall", "Hall", "foyer", 2.7, 1.9, 1.3, 2.4),
    room("kitchen", "Kitchen & Dining", "kitchen", 4.0, 1.9, 3.6, 4.3),
    room("bedroom", "Bedroom", "bedroom", 0, 4.3, 4.0, 5.9),
    room("living", "Living Room", "living", 4.0, 6.2, 3.6, 4.0),
  ],
  furniture: [
    f("shower", 0.1, 0.1, 2.0, 1.8),
    f("vanity", 0.1, 2.2, 0.6, 1.3),
    f("toilet", 2.0, 3.0, 0.6, 0.45),
    f("cabinet", 0.1, 3.65, 0.9, 0.55),
    // Console and stool sit east of the front door (opening 3.3 to 4.3) so the door swings clear.
    f("console", 4.45, 0.1, 1.05, 0.45),
    f("stool", 4.75, 0.75, 0.4, 0.4),
    f("shelf", 5.7, 0.1, 1.8, 0.45),
    f("washer", 6.85, 1.2, 0.65, 0.6),
    f("tallUnits", 4.4, 1.95, 1.8, 0.65),
    f("counter", 6.2, 1.95, 1.3, 0.65),
    f("hob", 6.85, 2.6, 0.65, 1.9),
    f("island", 5.3, 4.6, 2.0, 0.85),
    f("stool", 5.6, 4.05, 0.42, 0.42),
    f("stool", 5.55, 5.6, 0.42, 0.42),
    f("stool", 6.15, 5.6, 0.42, 0.42),
    f("stool", 6.75, 5.6, 0.42, 0.42),
    f("tvUnit", 4.05, 6.9, 0.35, 2.3),
    f("sectional", 5.5, 6.6, 2.0, 2.9),
    f("sideTable", 4.95, 8.3, 0.5, 0.5),
    f("floorLamp", 7.15, 6.15, 0.3, 0.3),
    f("plant", 4.5, 9.55, 0.45, 0.45),
    f("wardrobe", 0.1, 4.4, 3.8, 0.6),
    f("desk", 0.1, 5.1, 0.6, 1.5),
    f("chair", 0.8, 5.6, 0.5, 0.5),
    f("rug", 1.1, 6.4, 2.7, 3.2),
    f("bed", 0.15, 7.0, 2.15, 1.75),
    f("nightstand", 0.15, 9.05, 0.45, 0.45),
    f("plant", 3.3, 9.6, 0.4, 0.4),
  ],
  walls: [
    // exterior
    { x1: 0, y1: 0, x2: 7.6, y2: 0, exterior: true, openings: [{ from: 3.3, to: 4.3 }] },
    { x1: 0, y1: 0, x2: 0, y2: 10.2, exterior: true },
    { x1: 7.6, y1: 0, x2: 7.6, y2: 10.2, exterior: true, openings: [{ from: 7.0, to: 9.6, window: true }] },
    {
      x1: 0,
      y1: 10.2,
      x2: 7.6,
      y2: 10.2,
      exterior: true,
      openings: [
        { from: 1.0, to: 3.4, window: true },
        { from: 4.4, to: 7.3, window: true },
      ],
    },
    // bathroom
    { x1: 2.7, y1: 0, x2: 2.7, y2: 4.3, openings: [{ from: 2.0, to: 2.85 }] },
    { x1: 0, y1: 4.3, x2: 4.0, y2: 4.3 },
    // laundry nook
    { x1: 5.6, y1: 0, x2: 5.6, y2: 1.9, openings: [{ from: 0.75, to: 1.65 }] },
    // bedroom
    { x1: 4.0, y1: 4.3, x2: 4.0, y2: 10.2, openings: [{ from: 5.1, to: 6.6 }] },
  ],
};

/** The plan for a given floor: the base residence, upgraded furniture and outdoor space by tier. */
export function layoutFor(floor: number): Layout {
  const base = RESIDENCE;
  const furniture = [...base.furniture];
  const rooms = [...base.rooms];
  let walls = [...base.walls];
  let depth = base.depth;
  let key: Layout["key"] = "1bhk";

  if (floor >= 2) furniture.push(f("armchair", 4.5, 6.35, 0.8, 0.8), f("bookshelf", 3.55, 6.8, 0.35, 1.6));
  if (floor >= 3) furniture.push(f("bench", 2.4, 7.15, 0.4, 1.45));
  if (floor >= 4) {
    // swap the shower for a freestanding tub, add a wine cabinet beside the tall units
    const i = furniture.findIndex((it) => it.kind === "shower");
    furniture[i] = f("bathtub", 0.25, 0.25, 1.8, 0.85);
    furniture.push(f("wineCabinet", 4.05, 4.4, 0.35, 0.65));
  }
  if (floor >= 5) {
    const i = furniture.findIndex((it) => it.kind === "armchair");
    furniture[i] = f("piano", 4.45, 6.3, 1.0, 1.3);
  }

  if (floor === 4) {
    key = "1bhk-balcony";
    depth = 11.6;
    rooms.push(room("balcony", "Balcony", "living", 4.0, 10.2, 3.6, 1.4));
    furniture.push(f("lounger", 4.5, 10.45, 0.7, 0.9), f("outdoorTable", 5.6, 10.6, 0.5, 0.5), f("planter", 6.4, 10.35, 1.05, 0.4));
    walls = walls.map((w) =>
      w.y1 === 10.2 && w.y2 === 10.2
        ? { ...w, openings: [{ from: 1.0, to: 3.4, window: true }, { from: 4.4, to: 5.4 }, { from: 5.5, to: 7.3, window: true }] }
        : w,
    );
    walls.push(
      { x1: 4.0, y1: 11.6, x2: 7.6, y2: 11.6, railing: true },
      { x1: 7.6, y1: 10.2, x2: 7.6, y2: 11.6, railing: true },
      { x1: 4.0, y1: 10.2, x2: 4.0, y2: 11.6, railing: true },
    );
  }
  let width = base.width;
  if (floor === 5) {
    // The penthouse adds a 3.4 m east wing (study + formal dining) and a full-width sky terrace.
    key = "1bhk-terrace";
    depth = 12.8;
    width = 11.0;
    rooms.push(
      room("study", "Study", "living", 7.6, 0, 3.4, 4.3),
      room("dining", "Dining Room", "living", 7.6, 4.3, 3.4, 5.9),
      room("terrace", "Sky Terrace", "living", 0, 10.2, 11.0, 2.6),
    );
    furniture.push(
      f("desk", 10.25, 0.6, 0.65, 1.6),
      f("chair", 9.6, 1.15, 0.5, 0.5),
      f("bookshelf", 7.7, 0.15, 2.4, 0.38),
      f("armchair", 8.0, 2.8, 0.85, 0.85),
      f("plant", 10.35, 3.55, 0.45, 0.45),
      f("rug", 8.0, 5.0, 2.6, 4.4),
      f("diningTable", 8.65, 5.6, 1.3, 2.4),
      f("sideboard", 10.55, 5.6, 0.4, 2.4),
      f("plant", 7.8, 9.5, 0.45, 0.45),
      f("lounger", 0.4, 10.6, 0.75, 1.8),
      f("lounger", 1.35, 10.6, 0.75, 1.8),
      f("outdoorTable", 5.0, 11.0, 1.6, 0.9),
      f("lounger", 8.2, 10.6, 0.75, 1.8),
      f("planter", 2.6, 12.2, 1.8, 0.45),
      f("planter", 9.4, 10.4, 1.4, 0.45),
      f("plant", 10.4, 12.2, 0.45, 0.45),
    );
    walls = walls.map((w) => {
      if (w.y1 === 10.2 && w.y2 === 10.2)
        return { ...w, exterior: false, openings: [{ from: 1.0, to: 2.2 }, { from: 2.25, to: 3.4, window: true }, { from: 4.4, to: 5.6 }, { from: 5.65, to: 7.3, window: true }] };
      if (w.x1 === 7.6 && w.x2 === 7.6) return { ...w, exterior: false, openings: [{ from: 2.4, to: 3.3 }, { from: 5.2, to: 8.8 }] };
      return w;
    });
    walls.push(
      { x1: 7.6, y1: 0, x2: 11.0, y2: 0, exterior: true },
      { x1: 11.0, y1: 0, x2: 11.0, y2: 10.2, exterior: true, openings: [{ from: 0.8, to: 3.6, window: true }, { from: 4.8, to: 9.6, window: true }] },
      { x1: 7.6, y1: 10.2, x2: 11.0, y2: 10.2, openings: [{ from: 7.9, to: 10.7, window: true }] },
      { x1: 7.6, y1: 4.3, x2: 11.0, y2: 4.3, openings: [{ from: 8.0, to: 9.0 }] },
      { x1: 0, y1: 12.8, x2: 11.0, y2: 12.8, railing: true },
      { x1: 0, y1: 10.2, x2: 0, y2: 12.8, railing: true },
      { x1: 11.0, y1: 10.2, x2: 11.0, y2: 12.8, railing: true },
    );
  }
  return { key, width, depth, rooms, furniture, walls };
}

const SQFT_PER_M2 = 10.7639;

/** Nightly rate rises with every floor; the penthouse level carries the top rate. */
export function nightlyRateFor(floor: number) {
  return 8500 + (floor - 1) * 1750;
}

const layouts = new Map<number, Layout>();

function apt(floor: number, unit: string, status: Status, aspect: string): Apartment {
  if (!layouts.has(floor)) layouts.set(floor, layoutFor(floor));
  const layout = layouts.get(floor)!;
  const tier = TIERS[floor - 1];
  return {
    id: `L${floor}-${unit}`,
    floor,
    unit,
    type: floor === 5 ? "Penthouse · 1 BHK + Study" : `1 BHK ${tier.name}`,
    bedrooms: 1,
    bathrooms: 1,
    balconies: floor >= 4 ? 1 : 0,
    // interior area plus half of any balcony or terrace, as is common in sales brochures
    areaSqft: Math.round((layout.width * RESIDENCE.depth + (layout.depth - RESIDENCE.depth) * (floor === 4 ? 3.6 : layout.width) * 0.5) * SQFT_PER_M2),
    tier,
    status,
    aspect,
    nightlyRate: nightlyRateFor(floor),
    layout,
  };
}

export type Floor = {
  level: number;
  name: string;
  tagline: string;
  apartments: Apartment[];
};

export const FLOORS: Floor[] = [
  {
    level: 1,
    name: "Level 1",
    tagline: "Garden-facing residences above the planted podium.",
    apartments: [
      apt(1, "A", "available", "West wing"),
      apt(1, "B", "sold", "East wing"),
    ],
  },
  {
    level: 2,
    name: "Level 2",
    tagline: "Treetop views through the wood slat screens.",
    apartments: [
      apt(2, "A", "available", "West wing"),
      apt(2, "B", "available", "East wing"),
    ],
  },
  {
    level: 3,
    name: "Level 3",
    tagline: "Mid-air living with deep cantilevered balconies.",
    apartments: [
      apt(3, "A", "sold", "West wing"),
      apt(3, "B", "available", "East wing"),
    ],
  },
  {
    level: 4,
    name: "Level 4",
    tagline: "Corner homes with open skylines on three sides.",
    apartments: [
      apt(4, "A", "available", "West wing"),
      apt(4, "B", "sold", "East wing"),
    ],
  },
  {
    level: 5,
    name: "Level 5 · Penthouse",
    tagline: "Two penthouses beneath the crown, each with a private sky terrace.",
    apartments: [
      apt(5, "A", "available", "West wing"),
      apt(5, "B", "sold", "East wing"),
    ],
  },
];

export const ALL_APARTMENTS: Apartment[] = FLOORS.flatMap((f) => f.apartments);

export function getFloor(level: number | string): Floor | undefined {
  const n = typeof level === "string" ? Number(level) : level;
  return FLOORS.find((f) => f.level === n);
}

export function getApartment(level: number | string, id: string): Apartment | undefined {
  return getFloor(level)?.apartments.find((a) => a.id.toLowerCase() === id.toLowerCase());
}

export function isPenthouse(a: Apartment) {
  return a.floor === 5;
}

export function availableCount(floor: Floor) {
  return floor.apartments.filter((a) => a.status === "available").length;
}

export const formatArea = (sqft: number) => `${sqft.toLocaleString("en-US")} sq ft`;

export const formatINR = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export const FEES = { cleaning: 2500, serviceRate: 0.05, taxRate: 0.12 };

export function quote(nightlyRate: number, nights: number) {
  const subtotal = nightlyRate * nights;
  const service = Math.round(subtotal * FEES.serviceRate);
  const cleaning = nights > 0 ? FEES.cleaning : 0;
  const taxes = Math.round((subtotal + service + cleaning) * FEES.taxRate);
  return { subtotal, service, cleaning, taxes, total: subtotal + service + cleaning + taxes };
}
