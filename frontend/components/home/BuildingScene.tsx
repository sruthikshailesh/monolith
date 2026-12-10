"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useCursor } from "@react-three/drei";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { FLOORS, isPenthouse, type Apartment, type Floor } from "@/lib/building";

// Building dimensions in metres.
const W = 16;
const D = 13;
const H = 3.6;
const PODIUM = 0.9;
const LOBBY = 4.2;
const TOP = PODIUM + LOBBY + FLOORS.length * H;

export const floorBase = (level: number) => PODIUM + LOBBY + (level - 1) * H;

const COLORS = {
  concrete: new THREE.Color("#9a958d"),
  concreteDark: new THREE.Color("#5d5a55"),
  wood: new THREE.Color("#9a6337"),
  interior: new THREE.Color("#15171a"),
  warm: new THREE.Color("#ffad5c"),
  gold: new THREE.Color("#f0c463"),
  sold: new THREE.Color("#3b4452"),
  leaf: new THREE.Color("#3f6a36"),
};

export type TimeOfDay = "day" | "sunset" | "night";

type SceneProps = {
  progressRef: RefObject<number>;
  hovered: number | null;
  /** Floor chosen in the picker or by clicking: it lights up and the others dim. */
  selected: number | null;
  /** Floor currently playing the "open up" transition into the floor plan. */
  opening: number | null;
  time: TimeOfDay;
  onHover: (level: number | null) => void;
  onSelect: (level: number | null) => void;
  onReady?: () => void;
};

const LIGHTING: Record<
  TimeOfDay,
  { bg: string; ambient: number; hemi: [string, string, number]; sun: [number, string, [number, number, number]]; glow: number; fog: [number, number] }
> = {
  day: { bg: "#a9bccd", ambient: 0.7, hemi: ["#dfeaf5", "#5b5146", 0.9], sun: [2.2, "#fff4e2", [-30, 50, 35]], glow: 0.35, fog: [90, 220] },
  sunset: { bg: "#3a2a2a", ambient: 0.45, hemi: ["#f2a675", "#2a1d16", 0.6], sun: [1.8, "#ff9a5a", [-45, 14, 25]], glow: 0.8, fog: [70, 180] },
  night: { bg: "#0b0c0e", ambient: 0.3, hemi: ["#8aa0bd", "#1d1610", 0.4], sun: [0.9, "#b9c7e6", [-30, 40, 35]], glow: 1, fog: [70, 160] },
};

const damp = THREE.MathUtils.damp;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** How lit a floor is, given the scroll progress (0..1). Level 1 lights first, level 5 last. */
export function floorLight(progress: number, level: number) {
  const t = ((progress - 0.08) / 0.72) * FLOORS.length;
  return clamp01(t - (level - 1));
}

// Shared geometry, reused by every mesh in the building.
const box = new THREE.BoxGeometry(1, 1, 1);
const leafGeo = new THREE.IcosahedronGeometry(1, 0);

function Box({
  material,
  position,
  size,
  ...rest
}: {
  material: THREE.Material;
  position: [number, number, number];
  size: [number, number, number];
} & Omit<React.ComponentProps<"mesh">, "position" | "scale">) {
  return <mesh geometry={box} material={material} position={position} scale={size} {...rest} />;
}

function useSharedMaterials() {
  return useMemo(
    () => ({
      glass: new THREE.MeshPhysicalMaterial({
        color: "#cfe3ea",
        transparent: true,
        opacity: 0.22,
        roughness: 0.05,
        metalness: 0,
        depthWrite: false,
      }),
      leaf: new THREE.MeshStandardMaterial({ color: COLORS.leaf, roughness: 0.9, flatShading: true }),
      podium: new THREE.MeshStandardMaterial({ color: "#4a4743", roughness: 0.95 }),
      ground: new THREE.MeshStandardMaterial({ color: "#0d0e10", roughness: 1 }),
      concrete: new THREE.MeshStandardMaterial({ color: COLORS.concrete, roughness: 0.92 }),
      wood: new THREE.MeshStandardMaterial({ color: COLORS.wood, roughness: 0.7 }),
      lobby: new THREE.MeshStandardMaterial({
        color: "#1c1814",
        emissive: "#c9874a",
        emissiveIntensity: 0.35,
        roughness: 0.3,
      }),
      gold: new THREE.MeshStandardMaterial({
        color: "#2a2418",
        emissive: COLORS.gold,
        emissiveIntensity: 1.6,
        toneMapped: false,
      }),
      trunk: new THREE.MeshStandardMaterial({ color: "#5b4632", roughness: 1 }),
      lamp: new THREE.MeshStandardMaterial({ color: "#222", emissive: "#ffcf8a", emissiveIntensity: 3, toneMapped: false }),
    }),
    [],
  );
}
type Shared = ReturnType<typeof useSharedMaterials>;

function unitMaterial(a: Apartment) {
  const emissive = a.status === "sold" ? COLORS.sold : isPenthouse(a) ? COLORS.gold : COLORS.warm;
  return new THREE.MeshStandardMaterial({
    color: COLORS.interior,
    emissive,
    emissiveIntensity: 0,
    roughness: 0.4,
    toneMapped: false,
  });
}

function Slats({
  material,
  x0,
  x1,
  y0,
  y1,
  z,
  spacing = 0.17,
}: {
  material: THREE.Material;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z: number;
  spacing?: number;
}) {
  const n = Math.max(2, Math.floor((x1 - x0) / spacing));
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <Box
          key={i}
          material={material}
          position={[x0 + (i + 0.5) * ((x1 - x0) / n), (y0 + y1) / 2, z]}
          size={[0.07, y1 - y0, 0.12]}
        />
      ))}
    </>
  );
}

function Planter({ x, z, width, shared, concrete }: { x: number; z: number; width: number; shared: Shared; concrete: THREE.Material }) {
  const leaves = Math.max(3, Math.round(width / 0.55));
  return (
    <group position={[x, 0, z]}>
      <Box material={concrete} position={[0, 0.5, 0]} size={[width, 0.42, 0.5]} />
      {Array.from({ length: leaves }, (_, i) => {
        const lx = -width / 2 + (i + 0.5) * (width / leaves);
        const s = 0.24 + ((i * 37) % 7) * 0.02;
        return <mesh key={i} geometry={leafGeo} material={shared.leaf} position={[lx, 0.82, 0]} scale={[s * 1.3, s, s]} />;
      })}
    </group>
  );
}

/** One cantilevered concrete box on the front facade, holding a balcony, wood slats, a glass railing and planters. */
function FrontBox({
  side,
  depth,
  concrete,
  wood,
  unitMat,
  shared,
}: {
  side: -1 | 1;
  depth: number;
  concrete: THREE.Material;
  wood: THREE.Material;
  unitMat: THREE.Material;
  shared: Shared;
}) {
  const bw = W / 2 + 0.25;
  const xc = side * (bw / 2) + side * 0.05;
  const zBack = D / 2 - 0.4;
  const L = depth + 0.4;
  const zc = zBack + L / 2;
  const zFront = zBack + L;
  const t = 0.32;
  const innerL = xc - bw / 2 + t;
  const innerR = xc + bw / 2 - t;
  const woodW = (innerR - innerL) * 0.4;
  // Wood sits toward the middle of the building, glass toward the outside edge.
  const woodX0 = side === -1 ? innerR - woodW : innerL;
  const woodX1 = side === -1 ? innerR : innerL + woodW;
  const glassX0 = side === -1 ? innerL : innerL + woodW;
  const glassX1 = side === -1 ? innerR - woodW : innerR;
  const glassW = glassX1 - glassX0;
  const glassX = (glassX0 + glassX1) / 2;

  return (
    <group>
      <Box material={concrete} position={[xc, t / 2, zc]} size={[bw, t, L]} />
      <Box material={concrete} position={[xc, H - t / 2, zc]} size={[bw, t, L]} />
      <Box material={concrete} position={[xc - bw / 2 + t / 2, H / 2, zc]} size={[t, H, L]} />
      <Box material={concrete} position={[xc + bw / 2 - t / 2, H / 2, zc]} size={[t, H, L]} />
      <Slats material={wood} x0={woodX0} x1={woodX1} y0={t} y1={H - t} z={zFront - 0.2} />
      <Box material={shared.glass} position={[glassX, t + 0.55, zFront - 0.18]} size={[glassW, 1.1, 0.04]} />
      <Planter x={glassX} z={zFront - 0.55} width={glassW - 0.2} shared={shared} concrete={concrete} />
      {/* soffit downlight strip */}
      <Box material={unitMat} position={[xc, H - t - 0.02, zc]} size={[bw - 1.2, 0.03, 0.25]} />
    </group>
  );
}

function FloorBlock({
  floor,
  shared,
  progressRef,
  hovered,
  selected,
  opening: openingLevel,
  glow,
  onHover,
  onSelect,
  dragRef,
}: {
  floor: Floor;
  shared: Shared;
  progressRef: RefObject<number>;
  hovered: number | null;
  selected: number | null;
  opening: number | null;
  glow: number;
  onHover: (level: number | null) => void;
  onSelect: (level: number | null) => void;
  dragRef: RefObject<number>;
}) {
  const level = floor.level;
  const [a, b] = floor.apartments;
  const matA = useMemo(() => unitMaterial(a), [a]);
  const matB = useMemo(() => unitMaterial(b ?? a), [a, b]);
  const concrete = useMemo(() => new THREE.MeshStandardMaterial({ color: COLORS.concrete.clone(), roughness: 0.92 }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ color: COLORS.wood.clone(), roughness: 0.7 }), []);
  const shell = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false }),
    [],
  );

  const isHovered = hovered === level && openingLevel === null;
  useCursor(isHovered);
  const group = useRef<THREE.Group>(null);
  const interiors = useRef<THREE.Group>(null);
  const plan = useRef<THREE.Group>(null);

  useFrame((_, dt) => {
    const lit = Math.max(floorLight(progressRef.current ?? 0, level), selected === level || isHovered ? 1 : 0);
    const dimmed = selected !== null && selected !== level;
    const boost = isHovered ? 1.35 : 1;
    const dimFactor = dimmed ? 0.12 : 1;
    for (const [mat, apt] of [
      [matA, a],
      [matB, b ?? a],
    ] as const) {
      const base = apt.status === "sold" ? 0.3 : isPenthouse(apt) ? 1.15 : 0.95;
      mat.emissiveIntensity = damp(mat.emissiveIntensity, base * lit * boost * dimFactor * glow, 5, dt);
    }
    const shade = dimmed ? 0.35 : 1;
    concrete.color.lerp(COLORS.concrete.clone().multiplyScalar(shade), 1 - Math.exp(-6 * dt));
    wood.color.lerp(COLORS.wood.clone().multiplyScalar(shade), 1 - Math.exp(-6 * dt));
    const shellTarget = isHovered ? 0.07 : 0;
    shell.opacity = damp(shell.opacity, shellTarget, 8, dt);

    // "Opening" transition: floors above lift away, this floor slides out and its interiors
    // fold down into a lit floor plan.
    const opening = openingLevel === level;
    const above = openingLevel !== null && level > openingLevel;
    if (group.current) {
      group.current.position.y = damp(group.current.position.y, floorBase(level) + (above ? 14 : 0), 3, dt);
      group.current.position.z = damp(group.current.position.z, opening ? 3 : 0, 3, dt);
    }
    if (interiors.current) {
      const sy = damp(interiors.current.scale.y, opening ? 0.02 : 1, 4, dt);
      interiors.current.scale.y = sy;
      interiors.current.visible = sy > 0.04;
    }
    if (plan.current) {
      const sy = damp(plan.current.scale.y, opening ? 1 : 0.001, 3, dt);
      plan.current.scale.y = sy;
      plan.current.visible = sy > 0.01;
    }
  });

  // Alternate the cantilever depth floor by floor, like the reference: staggered boxes.
  const deepLeft = level % 2 === 1;
  const unitInnerW = W / 2 - 0.4;
  const innerH = H - 0.4;

  return (
    <group ref={group} position={[0, floorBase(level), 0]}>
      {/* slab */}
      <Box material={concrete} position={[0, 0.15, 0]} size={[W, 0.3, D]} />
      {/* lit interiors, one per apartment (fold away while the floor opens) */}
      <group ref={interiors} position={[0, 0.3, 0]}>
        <Box material={matA} position={[-W / 4, innerH / 2, 0]} size={[unitInnerW, innerH, D - 0.8]} />
        <Box material={matB} position={[W / 4, innerH / 2, 0]} size={[unitInnerW, innerH, D - 0.8]} />
      </group>
      <group ref={plan} position={[0, 0.3, 0]} scale={[1, 0.001, 1]} visible={false}>
        <PlanModel apartment={a} side={-1} />
        {b && <PlanModel apartment={b} side={1} />}
      </group>
      {/* back wall + windows */}
      <Box material={concrete} position={[0, H / 2, -D / 2 + 0.15]} size={[W, H, 0.3]} />
      {[-6, -2.5, 2.5, 6].map((x) => (
        <Box key={x} material={x < 0 ? matA : matB} position={[x, 0.45 + 1.15, -D / 2 - 0.02]} size={[1.6, 2.3, 0.04]} />
      ))}
      {/* side walls + windows */}
      {([-1, 1] as const).map((s) => (
        <group key={s}>
          <Box material={concrete} position={[s * (W / 2 - 0.15), H / 2, 0]} size={[0.3, H, D]} />
          {[-0.8, 2.6].map((z) => (
            <Box key={z} material={s < 0 ? matA : matB} position={[s * (W / 2 + 0.02), 0.45 + 1.15, z]} size={[0.04, 2.3, 1.3]} />
          ))}
        </group>
      ))}
      <FrontBox side={-1} depth={deepLeft ? 2.8 : 1.5} concrete={concrete} wood={wood} unitMat={matA} shared={shared} />
      <FrontBox side={1} depth={deepLeft ? 1.5 : 2.8} concrete={concrete} wood={wood} unitMat={matB} shared={shared} />
      {/* interaction + highlight shell */}
      <mesh
        geometry={box}
        material={shell}
        position={[0, H / 2, 0.9]}
        scale={[W + 1.2, H - 0.02, D + 4.4]}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          onHover(level);
        }}
        onPointerOut={() => onHover(null)}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if ((dragRef.current ?? 0) > 6) return;
          onSelect(level);
        }}
      />
    </group>
  );
}

const KIND_COLORS: Record<string, string> = {
  living: "#c99a63",
  bedroom: "#c18f5a",
  kitchen: "#d9d4cc",
  bath: "#e4e1dc",
  foyer: "#b98a58",
  laundry: "#cfcac2",
};
const kindMaterials = new Map<string, THREE.MeshStandardMaterial>();
function kindMaterial(kind: string) {
  let m = kindMaterials.get(kind);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: KIND_COLORS[kind] ?? "#ddd",
      emissive: KIND_COLORS[kind] ?? "#ddd",
      emissiveIntensity: 0.3,
      roughness: 0.8,
    });
    kindMaterials.set(kind, m);
  }
  return m;
}
const wallMaterial = new THREE.MeshStandardMaterial({ color: "#1d1c1b", roughness: 0.6 });
const furnitureMaterial = new THREE.MeshStandardMaterial({ color: "#8a837a", emissive: "#3a342d", emissiveIntensity: 0.4, roughness: 0.8 });

/** The apartment's plan extruded as a miniature model: room floors, low dark walls and furniture blocks. */
function PlanModel({ apartment, side }: { apartment: Apartment; side: -1 | 1 }) {
  const { layout } = apartment;
  const areaW = W / 2 - 0.5;
  const areaD = D - 0.8;
  const sx = areaW / layout.width;
  const sz = areaD / layout.depth;
  const x0 = side === -1 ? -W / 2 + 0.3 : 0.2;
  const zBack = -D / 2 + 0.4; // the plan's entrance side faces the core at the back; windows face the front
  const X = (x: number) => x0 + x * sx;
  const Z = (y: number) => zBack + y * sz;
  return (
    <group>
      {layout.rooms.map((room) => (
        <Box
          key={room.id}
          material={kindMaterial(room.kind)}
          position={[X(room.x + room.w / 2), 0.03, Z(room.y + room.h / 2)]}
          size={[room.w * sx - 0.04, 0.06, room.h * sz - 0.04]}
        />
      ))}
      {layout.walls.map((w, i) => {
        const horizontal = w.y1 === w.y2;
        const len = horizontal ? (w.x2 - w.x1) * sx : (w.y2 - w.y1) * sz;
        return (
          <Box
            key={i}
            material={wallMaterial}
            position={[X((w.x1 + w.x2) / 2), 0.55, Z((w.y1 + w.y2) / 2)]}
            size={horizontal ? [len + 0.1, 1.1, 0.1] : [0.1, 1.1, len + 0.1]}
          />
        );
      })}
      {layout.furniture
        .filter((it) => it.kind !== "rug")
        .map((it, i) => (
          <Box
            key={i}
            material={furnitureMaterial}
            position={[X(it.x + it.w / 2), 0.2, Z(it.y + it.h / 2)]}
            size={[it.w * sx, 0.4, it.h * sz]}
          />
        ))}
    </group>
  );
}

function Palm({ position, height = 7, shared }: { position: [number, number, number]; height?: number; shared: Shared }) {
  return (
    <group position={position}>
      <mesh material={shared.trunk} position={[0, height / 2, 0]}>
        <cylinderGeometry args={[0.12, 0.2, height, 6]} />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => {
        const ang = (i / 7) * Math.PI * 2;
        return (
          <mesh
            key={i}
            geometry={leafGeo}
            material={shared.leaf}
            position={[Math.cos(ang) * 1.1, height - 0.2, Math.sin(ang) * 1.1]}
            rotation={[0, -ang, 0.5]}
            scale={[1.4, 0.12, 0.35]}
          />
        );
      })}
    </group>
  );
}

function Site({ shared, lift }: { shared: Shared; lift: boolean }) {
  return (
    <group>
      <mesh material={shared.ground} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[400, 400]} />
      </mesh>
      {/* planted podium */}
      <Box material={shared.podium} position={[0, PODIUM / 2, 1]} size={[W + 10, PODIUM, D + 10]} />
      {/* recessed lobby */}
      <Box material={shared.lobby} position={[0, PODIUM + (LOBBY - 0.3) / 2, -0.5]} size={[W - 4, LOBBY - 0.3, D - 4]} />
      <Box material={shared.concrete} position={[0, PODIUM + LOBBY - 0.15, 0]} size={[W, 0.3, D]} />
      {/* lobby glazing mullions */}
      {Array.from({ length: 9 }, (_, i) => (
        <Box
          key={`mul${i}`}
          material={shared.trunk}
          position={[-(W - 4) / 2 + (i * (W - 4)) / 8, PODIUM + (LOBBY - 0.3) / 2, -0.5 + (D - 4) / 2 + 0.03]}
          size={[0.08, LOBBY - 0.3, 0.06]}
        />
      ))}
      {[
        [-W / 2 + 0.4, D / 2 - 0.4],
        [W / 2 - 0.4, D / 2 - 0.4],
        [-W / 2 + 0.4, -D / 2 + 0.4],
        [W / 2 - 0.4, -D / 2 + 0.4],
      ].map(([x, z]) => (
        <Box key={`${x}${z}`} material={shared.concrete} position={[x, PODIUM + LOBBY / 2, z]} size={[0.7, LOBBY, 0.7]} />
      ))}
      {/* wood slat gate and boundary */}
      <Slats material={shared.wood} x0={-W / 2 - 4} x1={-2.5} y0={PODIUM} y1={PODIUM + 2} z={D / 2 + 5.6} spacing={0.22} />
      <Slats material={shared.wood} x0={2.5} x1={W / 2 + 4} y0={PODIUM} y1={PODIUM + 2} z={D / 2 + 5.6} spacing={0.22} />
      {/* planter beds */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box material={shared.podium} position={[s * (W / 2 + 2.5), PODIUM + 0.3, D / 2 + 2]} size={[3.6, 0.6, 5]} />
          {Array.from({ length: 6 }, (_, i) => (
            <mesh
              key={i}
              geometry={leafGeo}
              material={shared.leaf}
              position={[s * (W / 2 + 1.3 + (i % 3) * 1.1), PODIUM + 0.85, D / 2 + 0.4 + Math.floor(i / 3) * 2.6]}
              scale={0.6}
            />
          ))}
        </group>
      ))}
      <Palm position={[-W / 2 - 3.5, PODIUM, D / 2 + 3]} height={9} shared={shared} />
      <Palm position={[-W / 2 - 1.8, PODIUM, D / 2 + 1.4]} height={6.5} shared={shared} />
      {/* street lamps */}
      {[-14, 15].map((x) => (
        <group key={x} position={[x, 0, D / 2 + 9]}>
          <mesh material={shared.trunk} position={[0, 2.5, 0]}>
            <cylinderGeometry args={[0.06, 0.08, 5, 6]} />
          </mesh>
          <mesh material={shared.lamp} position={[0, 5.1, 0]}>
            <sphereGeometry args={[0.22, 12, 12]} />
          </mesh>
          <pointLight position={[0, 4.8, 0]} color="#ffcf8a" intensity={18} distance={14} />
        </group>
      ))}
      {/* tall vertical wood strip on the east side */}
      <group>
        <Box material={shared.concrete} position={[W / 2 + 0.25, (PODIUM + TOP) / 2 + LOBBY / 2, -D / 2 + 0.25]} size={[0.5, TOP - PODIUM - LOBBY, 0.5]} />
        {Array.from({ length: 16 }, (_, i) => (
          <Box
            key={i}
            material={shared.wood}
            position={[W / 2 + 0.2, (PODIUM + LOBBY + TOP) / 2, -D / 2 + 0.7 + i * 0.18]}
            size={[0.1, TOP - PODIUM - LOBBY, 0.08]}
          />
        ))}
      </group>
      {/* crown */}
      <Crown shared={shared} lift={lift} />
    </group>
  );
}

function Crown({ shared, lift }: { shared: Shared; lift: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (g.current) g.current.position.y = damp(g.current.position.y, lift ? 14 : 0, 3, dt);
  });
  return (
    <group ref={g}>
      <Box material={shared.concrete} position={[0, TOP + 0.22, 0.4]} size={[W + 0.8, 0.45, D + 1.6]} />
      {[
        [-W / 2 - 0.2, 0],
        [W / 2 + 0.2, 0],
      ].map(([x]) => (
        <Box key={x} material={shared.concrete} position={[x, TOP + 1.2, 0.4]} size={[0.5, 1.6, D + 2.2]} />
      ))}
      <Box material={shared.concrete} position={[0, TOP + 2.15, D / 2 + 1.5]} size={[W + 0.9, 0.5, 0.6]} />
      <Box material={shared.concrete} position={[0, TOP + 2.15, -D / 2 - 0.7]} size={[W + 0.9, 0.5, 0.6]} />
      <Box material={shared.concrete} position={[-W / 2 - 0.2, TOP + 2.15, 0.4]} size={[0.5, 0.5, D + 2.2]} />
      <Box material={shared.concrete} position={[W / 2 + 0.2, TOP + 2.15, 0.4]} size={[0.5, 0.5, D + 2.2]} />
      <Box material={shared.gold} position={[0, TOP + 1.88, D / 2 + 1.5]} size={[W - 1, 0.04, 0.3]} />
      <Box material={shared.concrete} position={[2.5, TOP + 1.1, -2]} size={[4, 1.6, 3]} />
    </group>
  );
}

function CameraRig({
  progressRef,
  selected: picked,
  opening,
  dragRef,
}: {
  progressRef: RefObject<number>;
  selected: number | null;
  opening: number | null;
  dragRef: RefObject<number>;
}) {
  const { camera, gl, size } = useThree();
  const state = useRef({ az: 0.5, targetAz: 0.5, lookY: 6, radius: 48, camY: 12 });
  const look = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const el = gl.domElement;
    let down = false;
    let lastX = 0;
    let startX = 0;
    const onDown = (e: PointerEvent) => {
      down = true;
      lastX = startX = e.clientX;
      dragRef.current = 0;
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      dragRef.current = Math.abs(e.clientX - startX);
      state.current.targetAz = THREE.MathUtils.clamp(state.current.targetAz - dx * 0.006, -1.3, 1.6);
    };
    const onUp = () => {
      down = false;
    };
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [gl, dragRef]);

  useFrame(({ pointer }, dt) => {
    const s = state.current;
    const p = progressRef.current ?? 0;
    const narrow = size.width < 768;
    const baseRadius = (narrow ? 92 : 66) - p * 6;
    const selected = opening;
    const focusY = opening ? floorBase(opening) : picked ? floorBase(picked) + H / 2 : 11 + p * 4;
    const radius = opening ? (narrow ? 22 : 14) : picked ? baseRadius - 14 : baseRadius;
    s.az = damp(s.az, s.targetAz + pointer.x * 0.08, 3, dt);
    s.lookY = damp(s.lookY, focusY, 2.5, dt);
    s.radius = damp(s.radius, radius, 2.5, dt);
    s.camY = damp(s.camY, focusY + (selected ? (narrow ? 40 : 30) : 4 + pointer.y * 1.5), 2.5, dt);
    if (selected) s.targetAz = damp(s.targetAz, 0, 3, dt);
    camera.position.set(Math.sin(s.az) * s.radius, s.camY, Math.cos(s.az) * s.radius + (selected ? 3 : 0));
    look.set(selected || narrow ? 0 : -3, s.lookY, selected ? 2 : 0);
    camera.lookAt(look);
  });
  return null;
}

function Lighting({ time }: { time: TimeOfDay }) {
  const { scene } = useThree();
  const ambient = useRef<THREE.AmbientLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const bg = useMemo(() => new THREE.Color("#0b0c0e"), []);
  const fog = useMemo(() => new THREE.Fog("#0b0c0e", 70, 160), []);
  useEffect(() => {
    scene.background = bg;
    scene.fog = fog;
  }, [scene, bg, fog]);
  const tmp = useMemo(() => new THREE.Color(), []);
  const sunPos = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const L = LIGHTING[time];
    const k = 1 - Math.exp(-3 * dt);
    bg.lerp(tmp.set(L.bg), k);
    fog.color.copy(bg);
    fog.near = damp(fog.near, L.fog[0], 3, dt);
    fog.far = damp(fog.far, L.fog[1], 3, dt);
    if (ambient.current) ambient.current.intensity = damp(ambient.current.intensity, L.ambient, 3, dt);
    if (hemi.current) {
      hemi.current.color.lerp(tmp.set(L.hemi[0]), k);
      hemi.current.groundColor.lerp(tmp.set(L.hemi[1]), k);
      hemi.current.intensity = damp(hemi.current.intensity, L.hemi[2], 3, dt);
    }
    if (sun.current) {
      sun.current.intensity = damp(sun.current.intensity, L.sun[0], 3, dt);
      sun.current.color.lerp(tmp.set(L.sun[1]), k);
      sun.current.position.lerp(sunPos.set(...L.sun[2]), k);
    }
  });
  return (
    <>
      <ambientLight ref={ambient} intensity={0.35} />
      <hemisphereLight ref={hemi} args={["#8aa0bd", "#1d1610", 0.45]} />
      <directionalLight ref={sun} position={[-30, 40, 35]} intensity={1.1} color="#ffd9b0" />
      <directionalLight position={[35, 20, -20]} intensity={0.35} color="#7f95b5" />
    </>
  );
}

function Scene({ progressRef, hovered, selected, opening, time, onHover, onSelect }: SceneProps) {
  const shared = useSharedMaterials();
  const dragRef = useRef(0);
  const glow = LIGHTING[time].glow;
  return (
    <>
      <Lighting time={time} />
      <CameraRig progressRef={progressRef} selected={selected} opening={opening} dragRef={dragRef} />
      <Site shared={shared} lift={opening !== null} />
      {FLOORS.map((f) => (
        <FloorBlock
          key={f.level}
          floor={f}
          shared={shared}
          progressRef={progressRef}
          hovered={hovered}
          selected={selected}
          opening={opening}
          glow={glow}
          onHover={onHover}
          onSelect={onSelect}
          dragRef={dragRef}
        />
      ))}
    </>
  );
}

export default function BuildingScene(props: SceneProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ fov: 32, near: 0.5, far: 400, position: [20, 14, 45] }}
      gl={{ antialias: true }}
      onPointerMissed={() => props.opening === null && props.onSelect(null)}
      onCreated={() => props.onReady?.()}
      style={{ touchAction: "pan-y" }}
    >
      <Scene {...props} />
    </Canvas>
  );
}
