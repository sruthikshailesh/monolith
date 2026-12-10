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
  | "plant";

export type Furniture = Rect & { kind: FurnitureKind };

/** A wall segment with optional openings (doors / windows), in plan metres. */
export type Wall = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  exterior?: boolean;
  openings?: { from: number; to: number; window?: boolean }[];
};

export type Layout = {
  key: "1bhk";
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
  layout: Layout;
};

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
    f("console", 3.0, 0.1, 1.4, 0.45),
    f("stool", 4.8, 0.8, 0.4, 0.4),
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

const SQFT_PER_M2 = 10.7639;

/** Nightly rate rises with every floor; the penthouse level carries the top rate. */
export function nightlyRateFor(floor: number) {
  return 8500 + (floor - 1) * 1750;
}

function apt(floor: number, unit: string, status: Status, aspect: string): Apartment {
  const layout = RESIDENCE;
  return {
    id: `L${floor}-${unit}`,
    floor,
    unit,
    type: floor === 5 ? "1 BHK Penthouse" : "1 BHK Residence",
    bedrooms: 1,
    bathrooms: 1,
    balconies: 1,
    areaSqft: Math.round(layout.width * layout.depth * SQFT_PER_M2),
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
