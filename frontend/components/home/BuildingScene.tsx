"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Clone, useCursor, useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { FLOORS, isPenthouse, type Apartment, type Floor } from "@/lib/building";
import { boxGeo, Hdri, PostFX, type HdriName } from "@/components/three/shared";
import { pbr } from "@/components/three/textures";
import Surroundings from "./Surroundings";

// Building dimensions in metres.
const W = 16;
const D = 13;
const H = 3.6;
const PODIUM = 0.9;
const LOBBY = 4.2;
const TOP = PODIUM + LOBBY + FLOORS.length * H;

export const floorBase = (level: number) => PODIUM + LOBBY + (level - 1) * H;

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
  {
    hdri: HdriName;
    envIntensity: number;
    bgIntensity: number;
    sun: [number, string, [number, number, number]];
    ambient: number;
    glow: number;
    fog: string;
  }
> = {
  day: { hdri: "city", envIntensity: 0.65, bgIntensity: 1, sun: [4.2, "#fff3e0", [48, 58, 34]], ambient: 0.15, glow: 0.35, fog: "#b9c3cc" },
  sunset: { hdri: "sunset", envIntensity: 0.6, bgIntensity: 0.9, sun: [3.6, "#ff9d5c", [72, 20, 38]], ambient: 0.1, glow: 0.85, fog: "#9a7a6a" },
  night: { hdri: "night", envIntensity: 0.35, bgIntensity: 0.45, sun: [0.35, "#9fb4e0", [-30, 50, 30]], ambient: 0.06, glow: 1.1, fog: "#14171d" },
};

const damp = THREE.MathUtils.damp;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** How lit a floor is, given the scroll progress (0..1). Level 1 lights first, level 5 last. */
export function floorLight(progress: number, level: number) {
  const t = ((progress - 0.08) / 0.72) * FLOORS.length;
  return clamp01(t - (level - 1));
}

const COLORS = {
  concrete: new THREE.Color("#f4f2ee"),
  wood: new THREE.Color("#ffffff"),
  warm: new THREE.Color("#ffb878"),
  gold: new THREE.Color("#ffd08a"),
  sold: new THREE.Color("#4a5566"),
};

type Size = [number, number, number];

function Box({
  material,
  position,
  size,
  tile = 2,
  shadow = true,
  ...rest
}: {
  material: THREE.Material;
  position: [number, number, number];
  size: Size;
  tile?: number;
  shadow?: boolean;
} & Omit<React.ComponentProps<"mesh">, "position" | "scale" | "geometry">) {
  return (
    <mesh
      geometry={boxGeo(size[0], size[1], size[2], tile)}
      material={material}
      position={position}
      castShadow={shadow}
      receiveShadow={shadow}
      {...rest}
    />
  );
}

function useSharedMaterials() {
  return useMemo(() => {
    const concrete = new THREE.MeshStandardMaterial({ ...pbr("concrete", 0.5, 0.5), color: COLORS.concrete, roughness: 1 });
    const darkConcrete = new THREE.MeshStandardMaterial({ ...pbr("concrete", 0.5, 0.5), color: "#8d8a85", roughness: 1 });
    return {
      concrete,
      darkConcrete,
      glass: new THREE.MeshPhysicalMaterial({
        color: "#a9bcc6",
        transparent: true,
        opacity: 0.32,
        roughness: 0.03,
        metalness: 0.1,
        envMapIntensity: 1.6,
        depthWrite: false,
      }),
      railing: new THREE.MeshPhysicalMaterial({
        color: "#d6e6ec",
        transparent: true,
        opacity: 0.22,
        roughness: 0.02,
        envMapIntensity: 1.4,
        depthWrite: false,
      }),
      frame: new THREE.MeshStandardMaterial({ color: "#2b2c2e", roughness: 0.35, metalness: 0.7 }),
      wood: new THREE.MeshStandardMaterial({ ...pbr("woodSlat"), roughness: 0.75 }),
      leaf: new THREE.MeshStandardMaterial({ color: "#3f6b34", roughness: 0.85 }),
      leafDark: new THREE.MeshStandardMaterial({ color: "#2f5530", roughness: 0.85 }),
      soil: new THREE.MeshStandardMaterial({ color: "#2b2219", roughness: 1 }),
      podium: new THREE.MeshStandardMaterial({ ...pbr("paving"), roughness: 0.9 }),
      lobby: new THREE.MeshStandardMaterial({
        color: "#000000",
        emissive: "#ffffff",
        emissiveMap: pbr("interior").map,
        emissiveIntensity: 0.55,
        toneMapped: false,
      }),
      gold: new THREE.MeshStandardMaterial({ color: "#2a2418", emissive: "#ffcf86", emissiveIntensity: 2.2, toneMapped: false }),
      spot: new THREE.MeshStandardMaterial({ color: "#222", emissive: "#ffe1b0", emissiveIntensity: 3, toneMapped: false }),
      trunk: new THREE.MeshStandardMaterial({ color: "#5b4632", roughness: 1 }),
    };
  }, []);
}
type Shared = ReturnType<typeof useSharedMaterials>;

function unitMaterial(a: Apartment) {
  const emissive = a.status === "sold" ? COLORS.sold : isPenthouse(a) ? COLORS.gold : COLORS.warm;
  return new THREE.MeshStandardMaterial({
    color: "#000000",
    emissive,
    emissiveMap: pbr("interior").map,
    emissiveIntensity: 0,
    roughness: 0.5,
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
  spacing = 0.16,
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
          size={[0.06, y1 - y0, 0.11]}
          tile={3}
        />
      ))}
    </>
  );
}

const leafGeo = new THREE.IcosahedronGeometry(1, 1);

function PlanterShrubs({ width }: { width: number }) {
  const { scene } = useGLTF("/models/shrub_02.glb");
  useEffect(() => {
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
  }, [scene]);
  // shrub_02 is ~5.3 m wide; squash it into a 40 cm deep, ~60 cm tall planting strip.
  const n = Math.max(1, Math.round(width / 2.2));
  const seg = width / n;
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <Clone
          key={i}
          object={scene}
          position={[-width / 2 + seg * (i + 0.5), 0.7, 0]}
          rotation={[0, i % 2 ? Math.PI : 0, 0]}
          scale={[(seg / 5.3) * 1.05, 0.32, 0.2]}
        />
      ))}
    </>
  );
}

function Planter({ x, z, width, shared }: { x: number; z: number; width: number; shared: Shared }) {
  return (
    <group position={[x, 0, z]}>
      <Box material={shared.darkConcrete} position={[0, 0.5, 0]} size={[width, 0.42, 0.5]} />
      <Box material={shared.soil} position={[0, 0.72, 0]} size={[width - 0.08, 0.02, 0.42]} shadow={false} />
      <Suspense fallback={null}>
        <PlanterShrubs width={width - 0.1} />
      </Suspense>
      {/* trailing greenery over the edge */}
      {Array.from({ length: Math.round(width / 0.9) }, (_, i) => (
        <mesh
          key={`t${i}`}
          geometry={leafGeo}
          material={shared.leafDark}
          position={[-width / 2 + 0.4 + i * 0.9, 0.48, 0.27]}
          scale={[0.16, 0.26, 0.05]}
        />
      ))}
    </group>
  );
}

/** Mullioned glazing across an opening: glass, slim aluminium frames and a sill. */
function Glazing({ x0, x1, y0, y1, z, shared, step = 1.35 }: { x0: number; x1: number; y0: number; y1: number; z: number; shared: Shared; step?: number }) {
  const n = Math.max(1, Math.round((x1 - x0) / step));
  return (
    <group>
      <Box material={shared.glass} position={[(x0 + x1) / 2, (y0 + y1) / 2, z]} size={[x1 - x0, y1 - y0, 0.03]} shadow={false} />
      {Array.from({ length: n + 1 }, (_, i) => (
        <Box key={i} material={shared.frame} position={[x0 + ((x1 - x0) * i) / n, (y0 + y1) / 2, z + 0.03]} size={[0.06, y1 - y0, 0.08]} shadow={false} />
      ))}
      <Box material={shared.frame} position={[(x0 + x1) / 2, y1 - 0.03, z + 0.03]} size={[x1 - x0, 0.06, 0.08]} shadow={false} />
      <Box material={shared.frame} position={[(x0 + x1) / 2, y0 + 0.03, z + 0.03]} size={[x1 - x0, 0.06, 0.08]} shadow={false} />
    </group>
  );
}

/** One cantilevered concrete box on the front facade: balcony, wood slats, glass railing, planters. */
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
  const t = 0.3;
  const innerL = xc - bw / 2 + t;
  const innerR = xc + bw / 2 - t;
  const woodW = (innerR - innerL) * 0.4;
  const woodX0 = side === -1 ? innerR - woodW : innerL;
  const woodX1 = side === -1 ? innerR : innerL + woodW;
  const glassX0 = side === -1 ? innerL : innerL + woodW;
  const glassX1 = side === -1 ? innerR - woodW : innerR;
  const glassW = glassX1 - glassX0;
  const glassX = (glassX0 + glassX1) / 2;

  return (
    <group>
      {/* frame: floor plate, roof plate (slightly inset to avoid touching the next floor), side fins */}
      <Box material={concrete} position={[xc, t / 2, zc]} size={[bw, t, L]} />
      <Box material={concrete} position={[xc, H - t / 2 - 0.01, zc]} size={[bw - 0.002, t - 0.02, L - 0.002]} />
      <Box material={concrete} position={[xc - bw / 2 + t / 2, H / 2, zc]} size={[t, H - 0.04, L + 0.004]} />
      <Box material={concrete} position={[xc + bw / 2 - t / 2, H / 2, zc]} size={[t, H - 0.04, L + 0.004]} />
      {/* balcony deck */}
      <Box material={wood} position={[xc, t + 0.015, zc + 0.2]} size={[bw - 2 * t, 0.03, L - 0.4]} tile={1.5} shadow={false} />
      <Slats material={wood} x0={woodX0} x1={woodX1} y0={t + 0.03} y1={H - t} z={zFront - 0.2} />
      <Box material={shared.railing} position={[glassX, t + 0.55, zFront - 0.12]} size={[glassW, 1.1, 0.025]} shadow={false} />
      <Box material={shared.frame} position={[glassX, t + 1.11, zFront - 0.12]} size={[glassW, 0.04, 0.05]} shadow={false} />
      <Planter x={glassX} z={zFront - 0.48} width={glassW - 0.2} shared={shared} />
      {/* glazing on the back of the balcony, in front of the lit interior */}
      <Glazing x0={innerL} x1={innerR} y0={t} y1={H - t} z={zBack + 0.02} shared={shared} />
      {/* soffit downlights */}
      {[-0.3, 0, 0.3].map((f) => (
        <mesh key={f} material={unitMat} position={[xc + f * bw, H - t - 0.025, zc + 0.3]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.07, 16]} />
        </mesh>
      ))}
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
    m = new THREE.MeshStandardMaterial({ color: KIND_COLORS[kind] ?? "#ddd", emissive: KIND_COLORS[kind] ?? "#ddd", emissiveIntensity: 0.35, roughness: 0.8 });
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
  const zBack = -D / 2 + 0.4;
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
          shadow={false}
        />
      ))}
      {layout.walls.map((w, i) => {
        const horizontal = w.y1 === w.y2;
        const len = horizontal ? (w.x2 - w.x1) * sx : (w.y2 - w.y1) * sz;
        return (
          <Box
            key={i}
            material={wallMaterial}
            position={[X((w.x1 + w.x2) / 2), w.railing ? 0.3 : 0.55, Z((w.y1 + w.y2) / 2)]}
            size={horizontal ? [len + 0.1, w.railing ? 0.6 : 1.1, 0.1] : [0.1, w.railing ? 0.6 : 1.1, len + 0.1]}
            shadow={false}
          />
        );
      })}
      {layout.furniture
        .filter((it) => it.kind !== "rug")
        .map((it, i) => (
          <Box key={i} material={furnitureMaterial} position={[X(it.x + it.w / 2), 0.2, Z(it.y + it.h / 2)]} size={[it.w * sx, 0.4, it.h * sz]} shadow={false} />
        ))}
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
  const concrete = useMemo(() => shared.concrete.clone(), [shared]);
  const wood = useMemo(() => shared.wood.clone(), [shared]);
  const shell = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false }), []);
  const dimColor = useMemo(() => new THREE.Color(), []);

  const isHovered = hovered === level && openingLevel === null;
  useCursor(isHovered);
  const group = useRef<THREE.Group>(null);
  const interiors = useRef<THREE.Group>(null);
  const plan = useRef<THREE.Group>(null);

  useFrame((_, dt) => {
    const lit = Math.max(floorLight(progressRef.current ?? 0, level), selected === level || isHovered ? 1 : 0);
    const dimmed = selected !== null && selected !== level;
    const boost = isHovered || selected === level ? 1.3 : 1;
    const dimFactor = dimmed ? 0.15 : 1;
    for (const [mat, apt] of [
      [matA, a],
      [matB, b ?? a],
    ] as const) {
      const base = apt.status === "sold" ? 0.25 : isPenthouse(apt) ? 1.25 : 1.05;
      mat.emissiveIntensity = damp(mat.emissiveIntensity, (0.06 + base * lit) * boost * dimFactor * glow, 5, dt);
    }
    const k = 1 - Math.exp(-6 * dt);
    concrete.color.lerp(dimColor.copy(COLORS.concrete).multiplyScalar(dimmed ? 0.4 : 1), k);
    wood.color.lerp(dimColor.copy(COLORS.wood).multiplyScalar(dimmed ? 0.4 : 1), k);
    shell.opacity = damp(shell.opacity, isHovered ? 0.06 : 0, 8, dt);

    // "Opening" transition: floors above lift away, this floor slides out and its interiors fold
    // down into a lit floor plan. Everything eases back when `opening` is cleared.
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

  const deepLeft = level % 2 === 1;
  const unitInnerW = W / 2 - 0.5;
  const innerH = H - 0.6;

  return (
    <group ref={group} position={[0, floorBase(level), 0]}>
      <Box material={concrete} position={[0, 0.15, 0]} size={[W, 0.3, D]} />
      <group ref={interiors} position={[0, 0.3, 0]}>
        <Box material={matA} position={[-W / 4, innerH / 2, 0]} size={[unitInnerW, innerH, D - 1]} shadow={false} tile={unitInnerW} />
        <Box material={matB} position={[W / 4, innerH / 2, 0]} size={[unitInnerW, innerH, D - 1]} shadow={false} tile={unitInnerW} />
      </group>
      <group ref={plan} position={[0, 0.3, 0]} scale={[1, 0.001, 1]} visible={false}>
        <PlanModel apartment={a} side={-1} />
        {b && <PlanModel apartment={b} side={1} />}
      </group>
      {/* back wall with punched windows */}
      <Box material={concrete} position={[0, H - 0.4, -D / 2 + 0.15]} size={[W, 0.8, 0.3]} />
      <Box material={concrete} position={[0, 0.5, -D / 2 + 0.15]} size={[W, 0.4, 0.3]} />
      {[-W / 2 + 0.6, -4.3, -0.15, 0.15, 4.3, W / 2 - 0.6].map((x, i) => (
        <Box key={i} material={concrete} position={[x, H / 2, -D / 2 + 0.15]} size={[i === 2 || i === 3 ? 0.3 : 1.2, H - 0.02, 0.3]} />
      ))}
      <Glazing x0={-W / 2 + 1.2} x1={-4.9} y0={0.7} y1={H - 0.8} z={-D / 2 - 0.02} shared={shared} />
      <Glazing x0={-3.7} x1={-0.3} y0={0.7} y1={H - 0.8} z={-D / 2 - 0.02} shared={shared} />
      <Glazing x0={0.3} x1={3.7} y0={0.7} y1={H - 0.8} z={-D / 2 - 0.02} shared={shared} />
      <Glazing x0={4.9} x1={W / 2 - 1.2} y0={0.7} y1={H - 0.8} z={-D / 2 - 0.02} shared={shared} />
      {/* side walls with tall windows */}
      {([-1, 1] as const).map((s) => (
        <group key={s}>
          <Box material={concrete} position={[s * (W / 2 - 0.15), H / 2, -D / 2 + 1.6]} size={[0.3, H - 0.02, 3.2]} />
          <Box material={concrete} position={[s * (W / 2 - 0.15), H / 2, 1.0]} size={[0.3, H - 0.02, 1.8]} />
          <Box material={concrete} position={[s * (W / 2 - 0.15), H / 2, D / 2 - 0.6]} size={[0.3, H - 0.02, 1.2]} />
          <Box material={concrete} position={[s * (W / 2 - 0.15), H - 0.35, -0.6]} size={[0.3, 0.7, 1.4]} />
          <Box material={concrete} position={[s * (W / 2 - 0.15), H - 0.35, 3.45]} size={[0.3, 0.7, 2.7]} />
          <group rotation={[0, (s * Math.PI) / 2, 0]} position={[s * (W / 2 + 0.02), 0, 0]}>
            <Glazing x0={s === 1 ? 0 : -0.8} x1={s === 1 ? 1.4 : 0.6} y0={0.3} y1={H - 0.7} z={0} shared={shared} step={1.4} />
          </group>
          <group rotation={[0, (s * Math.PI) / 2, 0]} position={[s * (W / 2 + 0.02), 0, 0]}>
            <Glazing x0={s === 1 ? -4.8 : 2.1} x1={s === 1 ? -2.1 : 4.8} y0={0.3} y1={H - 0.7} z={0} shared={shared} step={1.35} />
          </group>
        </group>
      ))}
      <FrontBox side={-1} depth={deepLeft ? 2.8 : 1.5} concrete={concrete} wood={wood} unitMat={matA} shared={shared} />
      <FrontBox side={1} depth={deepLeft ? 1.5 : 2.8} concrete={concrete} wood={wood} unitMat={matB} shared={shared} />
      {/* interaction + hover highlight shell */}
      <mesh
        geometry={boxGeo(W + 1.2, H - 0.02, D + 4.4)}
        material={shell}
        position={[0, H / 2, 0.9]}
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

function Podium({ shared, lift }: { shared: Shared; lift: boolean }) {
  return (
    <group>
      {/* planted podium */}
      <Box material={shared.podium} position={[0, PODIUM / 2, 1]} size={[W + 10, PODIUM, D + 10]} tile={2.5} />
      {/* recessed lobby: lit interior behind full-height glazing */}
      <Box material={shared.lobby} position={[0, PODIUM + (LOBBY - 0.3) / 2, -0.6]} size={[W - 4, LOBBY - 0.3, D - 4.4]} shadow={false} tile={W - 4} />
      <Glazing x0={-(W - 4) / 2} x1={(W - 4) / 2} y0={PODIUM} y1={PODIUM + LOBBY - 0.3} z={-0.6 + (D - 4.4) / 2 + 0.05} shared={shared} step={1.5} />
      <Box material={shared.concrete} position={[0, PODIUM + LOBBY - 0.15, 0]} size={[W, 0.3, D]} />
      {/* soffit downlights over the entrance */}
      {[-4, -2, 0, 2, 4].map((x) => (
        <mesh key={x} material={shared.spot} position={[x, PODIUM + LOBBY - 0.31, D / 2 - 1]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.09, 16]} />
        </mesh>
      ))}
      {[
        [-W / 2 + 0.4, D / 2 - 0.4],
        [W / 2 - 0.4, D / 2 - 0.4],
        [-W / 2 + 0.4, -D / 2 + 0.4],
        [W / 2 - 0.4, -D / 2 + 0.4],
      ].map(([x, z]) => (
        <Box key={`${x}${z}`} material={shared.concrete} position={[x, PODIUM + LOBBY / 2, z]} size={[0.7, LOBBY, 0.7]} />
      ))}
      {/* entrance steps and canopy path */}
      {[0, 1, 2].map((i) => (
        <Box key={i} material={shared.concrete} position={[0, PODIUM - 0.15 - i * 0.25, D / 2 + 5.4 + i * 0.4]} size={[4, 0.3, 0.4]} />
      ))}
      {/* wood slat gate and boundary walls */}
      <Slats material={shared.wood} x0={-W / 2 - 4} x1={-2.5} y0={PODIUM} y1={PODIUM + 2} z={D / 2 + 5.6} spacing={0.2} />
      <Slats material={shared.wood} x0={2.5} x1={W / 2 + 4} y0={PODIUM} y1={PODIUM + 2} z={D / 2 + 5.6} spacing={0.2} />
      {/* planter beds with shrubs */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box material={shared.darkConcrete} position={[s * (W / 2 + 2.5), PODIUM + 0.3, D / 2 + 2]} size={[3.6, 0.6, 5]} />
          <Box material={shared.soil} position={[s * (W / 2 + 2.5), PODIUM + 0.61, D / 2 + 2]} size={[3.4, 0.02, 4.8]} shadow={false} />
          {Array.from({ length: 10 }, (_, i) => (
            <mesh
              key={i}
              geometry={leafGeo}
              material={i % 3 ? shared.leaf : shared.leafDark}
              position={[s * (W / 2 + 1.1 + (i % 4) * 0.9), PODIUM + 0.85, D / 2 + 0.2 + Math.floor(i / 4) * 1.6 + (i % 2) * 0.4]}
              scale={[0.55, 0.45, 0.55]}
              castShadow
            />
          ))}
        </group>
      ))}
      {/* tall vertical wood strip on the east side */}
      <Box material={shared.concrete} position={[W / 2 + 0.25, (PODIUM + LOBBY + TOP) / 2, -D / 2 + 0.25]} size={[0.5, TOP - PODIUM - LOBBY, 0.5]} />
      {Array.from({ length: 16 }, (_, i) => (
        <Box
          key={i}
          material={shared.wood}
          position={[W / 2 + 0.2, (PODIUM + LOBBY + TOP) / 2, -D / 2 + 0.7 + i * 0.18]}
          size={[0.1, TOP - PODIUM - LOBBY, 0.08]}
          tile={3}
        />
      ))}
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
      {[-W / 2 - 0.2, W / 2 + 0.2].map((x) => (
        <Box key={x} material={shared.concrete} position={[x, TOP + 1.2, 0.4]} size={[0.5, 1.5, D + 2.2]} />
      ))}
      <Box material={shared.concrete} position={[0, TOP + 2.15, D / 2 + 1.5]} size={[W + 0.9, 0.5, 0.6]} />
      <Box material={shared.concrete} position={[0, TOP + 2.15, -D / 2 - 0.7]} size={[W + 0.9, 0.5, 0.6]} />
      <Box material={shared.concrete} position={[-W / 2 - 0.2, TOP + 2.15, 0.4]} size={[0.52, 0.5, D + 2.2]} />
      <Box material={shared.concrete} position={[W / 2 + 0.2, TOP + 2.15, 0.4]} size={[0.52, 0.5, D + 2.2]} />
      <Box material={shared.gold} position={[0, TOP + 1.88, D / 2 + 1.5]} size={[W - 1, 0.04, 0.3]} shadow={false} />
      <Box material={shared.darkConcrete} position={[2.5, TOP + 1.1, -2]} size={[4, 1.5, 3]} />
      {/* rooftop garden */}
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} geometry={leafGeo} material={shared.leaf} position={[-6 + i * 1.2, TOP + 0.75, 4.5 + (i % 2) * 0.6]} scale={0.45} castShadow />
      ))}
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
    const baseRadius = (narrow ? 92 : 64) - p * 8;
    const focusY = opening ? floorBase(opening) : picked ? floorBase(picked) + H / 2 : 10 + p * 4;
    const radius = opening ? (narrow ? 22 : 14) : picked ? baseRadius - 14 : baseRadius;
    s.az = damp(s.az, s.targetAz + pointer.x * 0.08, 3, dt);
    s.lookY = damp(s.lookY, focusY, 2.5, dt);
    s.radius = damp(s.radius, radius, 2.5, dt);
    s.camY = damp(s.camY, focusY + (opening ? (narrow ? 40 : 30) : 3 + pointer.y * 1.5), 2.5, dt);
    if (opening) s.targetAz = damp(s.targetAz, 0, 3, dt);
    camera.position.set(Math.sin(s.az) * s.radius, s.camY, Math.cos(s.az) * s.radius + (opening ? 3 : 0));
    look.set(opening || narrow ? 0 : -3, s.lookY, opening ? 2 : 0);
    camera.lookAt(look);
  });
  return null;
}

function Lighting({ time }: { time: TimeOfDay }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const ambient = useRef<THREE.AmbientLight>(null);
  const { scene } = useThree();
  const tmp = useMemo(() => new THREE.Color(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const fog = useMemo(() => new THREE.Fog("#14171d", 120, 320), []);
  useEffect(() => {
    scene.fog = fog;
    return () => {
      scene.fog = null;
    };
  }, [scene, fog]);
  useFrame((_, dt) => {
    const L = LIGHTING[time];
    const k = 1 - Math.exp(-3 * dt);
    fog.color.lerp(tmp.set(L.fog), k);
    if (sun.current) {
      sun.current.intensity = damp(sun.current.intensity, L.sun[0], 3, dt);
      sun.current.color.lerp(tmp.set(L.sun[1]), k);
      sun.current.position.lerp(pos.set(...L.sun[2]), k);
    }
    if (ambient.current) ambient.current.intensity = damp(ambient.current.intensity, L.ambient, 3, dt);
  });
  return (
    <>
      <ambientLight ref={ambient} intensity={0.1} />
      <directionalLight
        ref={sun}
        position={[-30, 50, 30]}
        intensity={1}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={45}
        shadow-camera-bottom={-45}
        shadow-camera-far={200}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
    </>
  );
}

function Scene({ progressRef, hovered, selected, opening, time, onHover, onSelect }: SceneProps) {
  const shared = useSharedMaterials();
  const dragRef = useRef(0);
  const L = LIGHTING[time];
  return (
    <>
      <Suspense fallback={null}>
        <Hdri name={L.hdri} background blur={0.02} intensity={L.envIntensity} backgroundIntensity={L.bgIntensity} />
      </Suspense>
      <Lighting time={time} />
      <CameraRig progressRef={progressRef} selected={selected} opening={opening} dragRef={dragRef} />
      <Surroundings time={time} />
      <Podium shared={shared} lift={opening !== null} />
      {FLOORS.map((f) => (
        <FloorBlock
          key={f.level}
          floor={f}
          shared={shared}
          progressRef={progressRef}
          hovered={hovered}
          selected={selected}
          opening={opening}
          glow={L.glow}
          onHover={onHover}
          onSelect={onSelect}
          dragRef={dragRef}
        />
      ))}
      <PostFX bloom={time === "night" ? 0.9 : 0.5} aoRadius={2} aoIntensity={2} />
    </>
  );
}

export default function BuildingScene(props: SceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      gl={{ antialias: false, powerPreference: "high-performance" }}
      camera={{ fov: 32, near: 0.5, far: 600, position: [20, 14, 45] }}
      onPointerMissed={() => props.opening === null && props.onSelect(null)}
      onCreated={() => props.onReady?.()}
      style={{ touchAction: "pan-y" }}
    >
      <Scene {...props} />
    </Canvas>
  );
}
