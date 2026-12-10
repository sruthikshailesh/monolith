"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Clone, OrbitControls, RoundedBox, useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Furniture, Layout, Room, Tier, Wall } from "@/lib/building";
import { boxGeo, Hdri, PostFX } from "@/components/three/shared";
import { pbr, type TexKind } from "@/components/three/textures";

// A furnished, walk-in model of one residence. Floors and walls use scanned PBR textures, the loose
// furniture (sofa, armchairs, tables, plants, lamps, art) are real CC0 models from Poly Haven, and the
// built-ins (kitchen, wardrobe, bath, bed) are modelled here so they fit the plan to the centimetre.
// Finishes come from the floor's design tier, so every level looks and feels different.

const WALL_H = 2.7;
const DOOR_H = 2.15;
const SILL = 0.06;
const WIN_TOP = 2.5;

type V3 = [number, number, number];
type Face = "left" | "right" | "up" | "down";
const FACE: Record<Face, number> = { down: 0, up: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 };

const MODELS = {
  armchair: "/models/modern_arm_chair_01.glb",
  lounge: "/models/mid_century_lounge_chair.glb",
  coffee: "/models/modern_coffee_table_01.glb",
  coffeeRound: "/models/coffee_table_round_01.glb",
  side: "/models/side_table_01.glb",
  plantTall: "/models/potted_plant_01.glb",
  plantBush: "/models/potted_plant_02.glb",
  plantSmall: "/models/potted_plant_04.glb",
  pendant: "/models/modern_ceiling_lamp_01.glb",
  chandelier: "/models/Chandelier_03.glb",
  vase: "/models/ceramic_vase_01.glb",
  diningChair: "/models/dining_chair_02.glb",
  cabinet: "/models/modern_wooden_cabinet.glb",
  shrub: "/models/shrub_02.glb",
} as const;

// ---------------------------------------------------------------------------------------------
// Materials

function useTierMaterials(tier: Tier) {
  return useMemo(() => {
    const accent = {
      black: new THREE.MeshStandardMaterial({ color: "#1b1b1c", roughness: 0.45, metalness: 0.6 }),
      brass: new THREE.MeshStandardMaterial({ color: "#b48a4a", roughness: 0.28, metalness: 1 }),
      gold: new THREE.MeshStandardMaterial({ color: "#d4a956", roughness: 0.18, metalness: 1 }),
    }[tier.accent];
    const lux = tier.level >= 3;
    return {
      floorKind: tier.floor as TexKind,
      wall: (() => {
        const t = pbr("plaster", 1, 1);
        return new THREE.MeshStandardMaterial({ normalMap: t.normalMap, normalScale: new THREE.Vector2(0.12, 0.12), color: tier.wall, roughness: 0.9 });
      })(),
      cap: new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.7 }),
      skirting: new THREE.MeshStandardMaterial({ color: tier.level >= 4 ? tier.cabinetry : "#f1eee8", roughness: 0.5 }),
      ceiling: new THREE.MeshStandardMaterial({ color: "#f4f2ee", roughness: 0.95 }),
      tile: new THREE.MeshStandardMaterial({ ...pbr("tile", 1, 1), roughness: 0.25 }),
      marble: new THREE.MeshStandardMaterial({ ...pbr("marble", 1, 1), roughness: 0.12 }),
      deck: new THREE.MeshStandardMaterial({ ...pbr("deck", 1, 1), roughness: 0.8 }),
      cab: new THREE.MeshStandardMaterial({ color: tier.cabinetry, roughness: lux ? 0.42 : 0.6, metalness: 0.02, envMapIntensity: 0.7 }),
      cabEdge: new THREE.MeshStandardMaterial({ color: new THREE.Color(tier.cabinetry).multiplyScalar(0.6), roughness: 0.6 }),
      veneer: new THREE.MeshStandardMaterial({ ...pbr(tier.level >= 3 ? "walnut" : "oak", 1, 1), roughness: 0.55 }),
      fabric: new THREE.MeshStandardMaterial({ ...pbr("fabric", 2, 2), color: tier.fabric, roughness: 1 }),
      fabricAccent: new THREE.MeshStandardMaterial({ ...pbr("fabric", 2, 2), color: tier.fabricAccent, roughness: 1 }),
      linen: new THREE.MeshStandardMaterial({ ...pbr("fabric", 3, 3), color: "#f3efe7", roughness: 1 }),
      sheer: new THREE.MeshStandardMaterial({ color: "#f4efe6", roughness: 1, transparent: true, opacity: 0.82, side: THREE.DoubleSide }),
      rug: new THREE.MeshStandardMaterial({ ...pbr("rug", 3, 3), color: tier.level >= 4 ? tier.fabricAccent : "#bdb6aa", roughness: 1 }),
      accent,
      chrome: new THREE.MeshStandardMaterial({ color: "#d9d9d9", roughness: 0.12, metalness: 1 }),
      basin: new THREE.MeshStandardMaterial({ color: "#e6e3de", roughness: 0.2 }),
      porcelain: new THREE.MeshPhysicalMaterial({ color: "#fbfaf7", roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 }),
      glass: new THREE.MeshPhysicalMaterial({
        color: "#dfecef",
        transparent: true,
        opacity: 0.16,
        roughness: 0.02,
        metalness: 0,
        envMapIntensity: 1.5,
        depthWrite: false,
      }),
      frame: new THREE.MeshStandardMaterial({ color: "#232426", roughness: 0.35, metalness: 0.7 }),
      mirror: new THREE.MeshStandardMaterial({ color: "#e8eef0", roughness: 0.02, metalness: 1 }),
      screen: new THREE.MeshPhysicalMaterial({ color: "#060708", roughness: 0.08, clearcoat: 1 }),
      steel: new THREE.MeshStandardMaterial({ color: "#c7c9cb", roughness: 0.3, metalness: 0.9 }),
      blackGlass: new THREE.MeshStandardMaterial({ color: "#0b0b0c", roughness: 0.22, metalness: 0.4 }),
      lacquer: new THREE.MeshPhysicalMaterial({ color: "#060606", roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03 }),
      keys: new THREE.MeshStandardMaterial({ color: "#f6f3ec", roughness: 0.3 }),
      soil: new THREE.MeshStandardMaterial({ color: "#2b2219", roughness: 1 }),
      concrete: new THREE.MeshStandardMaterial({ ...pbr("concrete", 1, 1), color: "#d9d6d0", roughness: 0.9 }),
      teak: new THREE.MeshStandardMaterial({ ...pbr("deck", 1, 1), color: "#d9b28a", roughness: 0.7 }),
      glow: new THREE.MeshStandardMaterial({ color: "#fff6e8", emissive: "#ffd7a0", emissiveIntensity: 2.4, toneMapped: false }),
      downlight: new THREE.MeshStandardMaterial({ color: "#fff", emissive: "#fff1dc", emissiveIntensity: 3, toneMapped: false }),
      bottle: new THREE.MeshStandardMaterial({ color: "#2b0d12", roughness: 0.15, metalness: 0.2 }),
      book: ["#7b5a3c", "#d7cfc0", "#3b4a52", "#a3473a", "#2c2c2c", "#c9a66b"].map(
        (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }),
      ),
    };
  }, [tier]);
}
type Mats = ReturnType<typeof useTierMaterials>;

/** A copy of a tiled material whose textures repeat once every `tile` metres over a w × h surface. */
function surface(mat: THREE.MeshStandardMaterial, w: number, h: number, tile: number, ox = 0, oy = 0) {
  const m = mat.clone();
  for (const k of ["map", "normalMap", "roughnessMap"] as const) {
    const t = mat[k];
    if (!t) continue;
    const c = t.clone();
    c.repeat.set(w / tile, h / tile);
    c.offset.set(ox / tile, oy / tile);
    m[k] = c;
  }
  return m;
}

// ---------------------------------------------------------------------------------------------
// Primitives

function B({ m, p, s, r, shadow = true, tile = 1 }: { m: THREE.Material; p: V3; s: V3; r?: V3; shadow?: boolean; tile?: number }) {
  return <mesh geometry={boxGeo(s[0], s[1], s[2], tile)} material={m} position={p} rotation={r} castShadow={shadow} receiveShadow />;
}
function RB({ m, p, s, radius = 0.05, r }: { m: THREE.Material; p: V3; s: V3; radius?: number; r?: V3 }) {
  return (
    <RoundedBox args={s} radius={Math.min(radius, Math.min(...s) / 2 - 0.001)} smoothness={3} material={m} position={p} rotation={r} castShadow receiveShadow />
  );
}
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 32);
function C({ m, p, r, h, rot }: { m: THREE.Material; p: V3; r: number; h: number; rot?: V3 }) {
  return <mesh geometry={cylGeo} material={m} position={p} rotation={rot} scale={[r, h, r]} castShadow receiveShadow />;
}

/** A Poly Haven model at real-world scale, standing on the floor, centred on `p`, facing `face`. */
function Model({
  url,
  p,
  face = "down",
  scale = 1,
  fitLength,
  y = 0,
  hang = false,
}: {
  url: string;
  p: [number, number];
  face?: Face;
  scale?: number;
  /** Scale so the model's longest horizontal side matches this length (m). */
  fitLength?: number;
  y?: number;
  /** Hang from `y` (ceiling lamps) instead of standing on it. */
  hang?: boolean;
}) {
  const { scene } = useGLTF(url);
  const box = useMemo(() => new THREE.Box3().setFromObject(scene), [scene]);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const s = fitLength ? fitLength / Math.max(size.x, size.z) : scale;
  const baseY = hang ? y - box.max.y * s : y - box.min.y * s;
  return (
    <group position={[p[0], 0, p[1]]} rotation={[0, FACE[face], 0]}>
      <Clone object={scene} scale={s} position={[-center.x * s, baseY, -center.z * s]} castShadow receiveShadow />
    </group>
  );
}

// ---------------------------------------------------------------------------------------------
// Plan → scene coordinates

function useCoords(layout: Layout) {
  return useMemo(
    () => ({
      X: (x: number) => x - layout.width / 2,
      Z: (y: number) => y - layout.depth / 2,
    }),
    [layout],
  );
}
type Coords = ReturnType<typeof useCoords>;

const OUTDOOR = new Set(["balcony", "terrace"]);
const WET = new Set(["bath", "laundry"]);

function Floors({ layout, mats, ceiling }: { layout: Layout; mats: Mats; ceiling: boolean }) {
  const { X, Z } = useCoords(layout);
  const floorMats = useMemo(() => {
    const base = mats.floorKind === "travertine" ? 1.8 : mats.floorKind === "herringbone" ? 1.6 : 2.2;
    const wood = new THREE.MeshStandardMaterial({ ...pbr(mats.floorKind, 1, 1), roughness: mats.floorKind === "travertine" ? 0.35 : 0.55 });
    return layout.rooms.map((r) =>
      OUTDOOR.has(r.id)
        ? surface(mats.deck, r.w, r.h, 1.6, r.x, r.y)
        : WET.has(r.id)
          ? surface(mats.tile, r.w, r.h, 1.2, r.x, r.y)
          : surface(wood, r.w, r.h, base, r.x, r.y),
    );
  }, [layout, mats]);
  const indoor = layout.rooms.filter((r) => !OUTDOOR.has(r.id));
  return (
    <>
      {layout.rooms.map((r, i) => (
        <mesh key={r.id} material={floorMats[i]} position={[X(r.x + r.w / 2), 0, Z(r.y + r.h / 2)]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[r.w, r.h]} />
        </mesh>
      ))}
      {/* slab edge under the whole home */}
      <B m={mats.concrete} p={[0, -0.16, 0]} s={[layout.width + 0.3, 0.3, layout.depth + 0.3]} shadow={false} tile={3} />
      {ceiling &&
        indoor.map((r) => (
          <group key={`c${r.id}`}>
            <B m={mats.ceiling} p={[X(r.x + r.w / 2), WALL_H + 0.03, Z(r.y + r.h / 2)]} s={[r.w + 0.12, 0.06, r.h + 0.12]} />
            {/* recessed downlights on a grid */}
            {Array.from({ length: Math.max(1, Math.round(r.w / 1.4)) }, (_, a) =>
              Array.from({ length: Math.max(1, Math.round(r.h / 1.6)) }, (_, b) => {
                const nx = Math.max(1, Math.round(r.w / 1.4));
                const nz = Math.max(1, Math.round(r.h / 1.6));
                return (
                  <mesh
                    key={`${a}-${b}`}
                    material={mats.downlight}
                    position={[X(r.x + ((a + 0.5) * r.w) / nx), WALL_H - 0.001, Z(r.y + ((b + 0.5) * r.h) / nz)]}
                    rotation={[Math.PI / 2, 0, 0]}
                  >
                    <circleGeometry args={[0.045, 20]} />
                  </mesh>
                );
              }),
            )}
          </group>
        ))}
    </>
  );
}

/** Direction (+1 / -1) from a wall towards the inside of the home, along the wall's normal. */
function insideSign(wall: Wall, layout: Layout) {
  const horizontal = wall.y1 === wall.y2;
  const cx = layout.width / 2;
  const cy = Math.min(layout.depth, 10.2) / 2;
  return horizontal ? (wall.y1 < cy ? 1 : -1) : wall.x1 < cx ? 1 : -1;
}

function WallMesh({ wall, layout, c, mats, showCap }: { wall: Wall; layout: Layout; c: Coords; mats: Mats; showCap: boolean }) {
  const { X, Z } = c;
  const horizontal = wall.y1 === wall.y2;
  const start = horizontal ? wall.x1 : wall.y1;
  const end = horizontal ? wall.x2 : wall.y2;
  const fixed = horizontal ? wall.y1 : wall.x1;
  const at = (along: number, y: number, off = 0): V3 =>
    horizontal ? [X(along), y, Z(fixed) + off] : [X(fixed) + off, y, Z(along)];
  const dims = (len: number, h: number, thick: number): V3 => (horizontal ? [len, h, thick] : [thick, h, len]);

  if (wall.railing) {
    // Frameless glass balustrade with a slim top rail and base channel.
    const len = end - start;
    return (
      <group>
        <B m={mats.glass} p={at((start + end) / 2, 0.58)} s={dims(len, 1.0, 0.02)} shadow={false} />
        <B m={mats.frame} p={at((start + end) / 2, 1.1)} s={dims(len, 0.04, 0.06)} />
        <B m={mats.frame} p={at((start + end) / 2, 0.05)} s={dims(len, 0.1, 0.08)} />
      </group>
    );
  }

  const t = wall.exterior ? 0.24 : 0.12;
  const pieces: { a: number; b: number; y0: number; y1: number; glass?: boolean }[] = [];
  let cur = start;
  for (const o of [...(wall.openings ?? [])].sort((p, q) => p.from - q.from)) {
    if (o.from > cur) pieces.push({ a: cur, b: o.from, y0: 0, y1: WALL_H });
    if (o.window) {
      pieces.push({ a: o.from, b: o.to, y0: 0, y1: SILL });
      pieces.push({ a: o.from, b: o.to, y0: WIN_TOP, y1: WALL_H });
      pieces.push({ a: o.from, b: o.to, y0: SILL, y1: WIN_TOP, glass: true });
    } else {
      pieces.push({ a: o.from, b: o.to, y0: DOOR_H, y1: WALL_H });
    }
    cur = o.to;
  }
  if (cur < end) pieces.push({ a: cur, b: end, y0: 0, y1: WALL_H });
  const sign = insideSign(wall, layout);

  return (
    <group>
      {pieces.map((p, i) => {
        const mid = (p.a + p.b) / 2;
        if (p.glass) return <B key={i} m={mats.glass} p={at(mid, (p.y0 + p.y1) / 2)} s={dims(p.b - p.a, p.y1 - p.y0, 0.02)} shadow={false} />;
        const len = p.b - p.a + (p.y0 === 0 && p.y1 === WALL_H ? t : 0);
        return (
          <group key={i}>
            <B m={mats.wall} p={at(mid, (p.y0 + p.y1) / 2)} s={dims(len, p.y1 - p.y0, t)} tile={2} />
            {p.y0 === 0 && p.y1 > 1 && <B m={mats.skirting} p={at(mid, 0.05)} s={dims(len, 0.1, t + 0.024)} shadow={false} />}
          </group>
        );
      })}
      {/* front door: a solid leaf hinged on the left jamb, standing open into the entry */}
      {wall.exterior &&
        horizontal &&
        fixed === 0 &&
        (wall.openings ?? [])
          .filter((o) => !o.window)
          .map((o, i) => {
            const leaf = o.to - o.from - 0.04;
            const open = 1.25; // radians, about 72 degrees
            return (
              <group key={`d${i}`}>
                <group position={[X(o.from + 0.02), 0, Z(0) + t / 2]} rotation={[0, -open, 0]}>
                  <B m={mats.cab} p={[leaf / 2, (DOOR_H - 0.02) / 2, 0.025]} s={[leaf, DOOR_H - 0.02, 0.045]} />
                  <B m={mats.accent} p={[leaf - 0.08, 1.05, 0.065]} s={[0.02, 0.32, 0.02]} />
                </group>
                {/* the shared lobby corridor outside the door */}
                <B m={mats.wall} p={[X((o.from + o.to) / 2), WALL_H / 2, Z(0) - 1.6]} s={[o.to - o.from + 3, WALL_H, 0.1]} shadow={false} />
                <B m={mats.concrete} p={[X((o.from + o.to) / 2), -0.01, Z(0) - 0.85]} s={[o.to - o.from + 3, 0.02, 1.5]} shadow={false} />
              </group>
            );
          })}
      {/* door frames */}
      {(wall.openings ?? [])
        .filter((o) => !o.window)
        .flatMap((o) => [o.from, o.to])
        .map((v, i) => (
          <B key={`j${i}`} m={mats.skirting} p={at(v, DOOR_H / 2)} s={dims(0.04, DOOR_H, t + 0.03)} shadow={false} />
        ))}
      {/* window frames, mullions and sheer curtains */}
      {(wall.openings ?? [])
        .filter((o) => o.window)
        .map((o, i) => {
          const n = Math.max(1, Math.round((o.to - o.from) / 1.3));
          const posts = Array.from({ length: n + 1 }, (_, k) => o.from + ((o.to - o.from) * k) / n);
          return (
            <group key={`w${i}`}>
              {posts.map((v, k) => (
                <B key={k} m={mats.frame} p={at(v, (SILL + WIN_TOP) / 2)} s={dims(0.05, WIN_TOP - SILL, 0.1)} shadow={false} />
              ))}
              <B m={mats.frame} p={at((o.from + o.to) / 2, WIN_TOP - 0.025)} s={dims(o.to - o.from, 0.05, 0.1)} shadow={false} />
              <B m={mats.frame} p={at((o.from + o.to) / 2, SILL + 0.025)} s={dims(o.to - o.from, 0.05, 0.1)} shadow={false} />
              {wall.exterior && <Curtains wall={wall} from={o.from} to={o.to} at={at} sign={sign} horizontal={horizontal} mats={mats} />}
            </group>
          );
        })}
      {showCap && (
        <B m={mats.cap} p={at((start + end) / 2, WALL_H + 0.015)} s={dims(end - start + t, 0.03, t + 0.01)} shadow={false} />
      )}
    </group>
  );
}

/** Gathered sheer curtains at both ends of a window, on a ceiling track. */
function Curtains({
  from,
  to,
  at,
  sign,
  horizontal,
  mats,
}: {
  wall: Wall;
  from: number;
  to: number;
  at: (along: number, y: number, off?: number) => V3;
  sign: number;
  horizontal: boolean;
  mats: Mats;
}) {
  const off = sign * 0.2;
  const folds = 6;
  const width = Math.min(0.55, (to - from) * 0.18);
  const h = WALL_H - 0.08;
  return (
    <group>
      <B m={mats.frame} p={at((from + to) / 2, WALL_H - 0.04, off)} s={horizontal ? [to - from + 0.6, 0.03, 0.05] : [0.05, 0.03, to - from + 0.6]} shadow={false} />
      {[from - 0.15, to + 0.15 - width].map((s0, side) =>
        Array.from({ length: folds }, (_, k) => {
          const v = s0 + (k + 0.5) * (width / folds);
          const wiggle = (k % 2 ? 1 : -1) * 0.025;
          return (
            <mesh
              key={`${side}-${k}`}
              geometry={cylGeo}
              material={mats.sheer}
              position={at(v, h / 2, off + wiggle * sign)}
              scale={horizontal ? [width / folds / 1.6, h, 0.035] : [0.035, h, width / folds / 1.6]}
              castShadow
            />
          );
        }),
      )}
    </group>
  );
}

// ---------------------------------------------------------------------------------------------
// Furniture

type PieceProps = { it: Furniture; layout: Layout; c: Coords; mats: Mats; tier: Tier };

function facingFromWall(it: Furniture, layout: Layout): Face {
  // Built-ins face away from the nearest wall.
  const d = { left: it.x, right: layout.width - (it.x + it.w), up: it.y, down: Math.min(layout.depth, 10.2) - (it.y + it.h) };
  const nearest = (Object.keys(d) as (keyof typeof d)[]).reduce((a, b) => (d[a] < d[b] ? a : b));
  return ({ left: "right", right: "left", up: "down", down: "up" } as const)[nearest];
}

function Piece({ it, layout, c, mats, tier }: PieceProps) {
  const { X, Z } = c;
  const cx = X(it.x + it.w / 2);
  const cz = Z(it.y + it.h / 2);
  const { w, h } = it;
  const L = X(it.x);
  const R = X(it.x + it.w);
  const T = Z(it.y);
  const Bt = Z(it.y + it.h);
  const A = mats.accent;

  switch (it.kind) {
    case "shower":
      return (
        <group>
          <B m={mats.marble} p={[cx, 0.015, cz]} s={[w, 0.03, h]} />
          {/* tiled walls behind the shower */}
          <B tile={1.6} m={mats.tile} p={[L + 0.01, 1.2, cz]} s={[0.02, 2.4, h]} />
          <B tile={1.6} m={mats.tile} p={[cx, 1.2, T + 0.01]} s={[w, 2.4, 0.02]} />
          <B m={mats.glass} p={[R, 1.05, cz + h * 0.1]} s={[0.015, 2.05, h * 0.8]} shadow={false} />
          <B m={A} p={[R, 2.08, cz + h * 0.1]} s={[0.025, 0.025, h * 0.8]} />
          <C m={A} p={[L + 0.55, 2.2, T + 0.45]} r={0.15} h={0.015} />
          <B m={A} p={[L + 0.55, 2.42, T + 0.24]} s={[0.02, 0.02, 0.42]} />
          <B m={A} p={[L + 0.03, 1.1, T + 1.0]} s={[0.04, 0.12, 0.12]} />
          <B m={mats.marble} p={[L + 0.08, 1.3, T + 0.5]} s={[0.12, 0.02, 0.5]} />
        </group>
      );
    case "bathtub":
      return (
        <group>
          <B tile={1.6} m={mats.tile} p={[L - 0.14, 1.2, cz]} s={[0.02, 2.4, h + 0.4]} />
          <B tile={1.6} m={mats.tile} p={[cx, 1.2, T - 0.14]} s={[w + 0.3, 2.4, 0.02]} />
          {/* freestanding tub: a hollow shell (base + four rolled rims) with a water surface inside */}
          <RB m={mats.porcelain} p={[cx, 0.12, cz]} s={[w, 0.24, h]} radius={0.1} />
          {[-1, 1].map((sd) => (
            <group key={sd}>
              <RB m={mats.porcelain} p={[cx + sd * (w / 2 - 0.05), 0.31, cz]} s={[0.1, 0.58, h]} radius={0.045} />
              <RB m={mats.porcelain} p={[cx, 0.31, cz + sd * (h / 2 - 0.05)]} s={[w, 0.58, 0.1]} radius={0.045} />
            </group>
          ))}
          <RB m={mats.basin} p={[cx, 0.25, cz]} s={[w - 0.16, 0.04, h - 0.16]} radius={0.015} />
          <mesh position={[cx, 0.44, cz]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[w - 0.18, h - 0.18]} />
            <meshPhysicalMaterial color="#cfe4ea" roughness={0.02} transparent opacity={0.45} />
          </mesh>
          {/* floor-standing filler */}
          <C m={A} p={[R + 0.18, 0.5, cz]} r={0.018} h={1.0} />
          <B m={A} p={[R + 0.08, 0.98, cz]} s={[0.2, 0.025, 0.025]} />
          <Suspense fallback={null}>
            <Model url={MODELS.plantSmall} p={[L + 0.1, Bt + 0.25]} />
          </Suspense>
        </group>
      );
    case "vanity":
      return (
        <group>
          <B tile={1.6} m={mats.tile} p={[L - 0.08, 1.3, cz]} s={[0.02, 1.2, h]} />
          <RB m={mats.veneer} p={[cx, 0.6, cz]} s={[w, 0.36, h]} radius={0.015} />
          <B m={mats.marble} p={[cx, 0.81, cz]} s={[w + 0.02, 0.05, h + 0.02]} />
          <RB m={mats.porcelain} p={[cx + 0.05, 0.88, cz]} s={[0.38, 0.1, 0.5]} radius={0.05} />
          <B m={A} p={[L + 0.06, 0.98, cz]} s={[0.025, 0.2, 0.025]} />
          <B m={A} p={[L + 0.12, 1.07, cz]} s={[0.14, 0.02, 0.02]} />
          <RB m={mats.mirror} p={[L - 0.05, 1.6, cz]} s={[0.02, 0.85, Math.min(h - 0.2, 0.75)]} radius={0.009} />
          <B m={mats.glow} p={[L - 0.04, 1.6, cz]} s={[0.01, 0.9, Math.min(h - 0.2, 0.75) + 0.06]} shadow={false} />
        </group>
      );
    case "toilet":
      return (
        <group>
          <B tile={1.6} m={mats.tile} p={[R + 0.08, 0.6, cz]} s={[0.04, 1.2, 0.7]} />
          <RB m={mats.porcelain} p={[cx - 0.02, 0.4, cz]} s={[0.55, 0.32, 0.38]} radius={0.13} />
          <RB m={mats.porcelain} p={[cx - 0.02, 0.57, cz]} s={[0.5, 0.03, 0.36]} radius={0.012} />
          <B m={A} p={[R + 0.055, 1.0, cz]} s={[0.01, 0.15, 0.22]} />
        </group>
      );
    case "cabinet":
      return (
        <group>
          <RB m={mats.veneer} p={[cx, 0.45, cz]} s={[w, 0.9, h]} radius={0.01} />
          <B m={A} p={[cx, 0.6, Bt + 0.01]} s={[w * 0.5, 0.015, 0.015]} />
          <Suspense fallback={null}>
            <Model url={MODELS.vase} p={[cx + w * 0.25, cz]} y={0.9} scale={0.8} />
          </Suspense>
        </group>
      );
    case "console":
      return (
        <group>
          <B m={mats.veneer} p={[cx, 0.82, cz]} s={[w, 0.04, h]} />
          <B m={A} p={[L + 0.04, 0.4, cz]} s={[0.03, 0.8, h - 0.04]} />
          <B m={A} p={[R - 0.04, 0.4, cz]} s={[0.03, 0.8, h - 0.04]} />
          <B m={mats.veneer} p={[cx, 0.15, cz]} s={[w - 0.1, 0.03, h - 0.06]} />
          <RB m={mats.mirror} p={[cx, 1.6, T + 0.015]} s={[w * 0.7, 1.0, 0.02]} radius={0.009} />
          <Suspense fallback={null}>
            <Model url={MODELS.vase} p={[cx + w * 0.3, cz]} y={0.84} />
            <Model url={MODELS.plantSmall} p={[cx - w * 0.3, cz]} y={0.84} />
          </Suspense>
        </group>
      );
    case "stool": {
      const bar = it.y > 3;
      const hgt = bar ? 0.72 : 0.46;
      return (
        <group>
          <RB m={mats.fabric} p={[cx, hgt, cz]} s={[w * 0.9, 0.07, w * 0.9]} radius={0.03} />
          {[0, 1, 2, 3].map((k) => {
            const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
            return <C key={k} m={A} p={[cx + Math.cos(a) * w * 0.33, hgt / 2, cz + Math.sin(a) * w * 0.33]} r={0.012} h={hgt} />;
          })}
          {bar && <B m={A} p={[cx, 0.25, cz]} s={[w * 0.66, 0.015, w * 0.66]} />}
        </group>
      );
    }
    case "shelf":
      return (
        <group>
          {[0.95, 1.45, 1.95].map((y) => (
            <B key={y} m={mats.veneer} p={[cx, y, cz]} s={[w, 0.03, h]} />
          ))}
          <RB m={mats.linen} p={[cx + w * 0.3, 1.58, cz]} s={[0.42, 0.24, 0.32]} radius={0.04} />
          <RB m={mats.linen} p={[cx - w * 0.25, 1.08, cz]} s={[0.38, 0.22, 0.32]} radius={0.04} />
          <B m={mats.cab} p={[cx - 0.3, 0.45, cz]} s={[1.0, 0.9, h]} />
          <B m={mats.marble} p={[cx - 0.3, 0.91, cz]} s={[1.02, 0.03, h + 0.02]} />
        </group>
      );
    case "washer":
      return (
        <group>
          {[0.43, 1.3].map((y) => (
            <group key={y}>
              <RB m={mats.porcelain} p={[cx, y, cz]} s={[w, 0.84, h]} radius={0.02} />
              <C m={mats.blackGlass} p={[cx, y - 0.05, T - 0.005]} r={0.19} h={0.02} rot={[Math.PI / 2, 0, 0]} />
              <C m={mats.chrome} p={[cx, y - 0.05, T - 0.002]} r={0.215} h={0.012} rot={[Math.PI / 2, 0, 0]} />
              <B m={mats.screen} p={[cx, y + 0.34, T - 0.003]} s={[w * 0.7, 0.08, 0.01]} />
            </group>
          ))}
        </group>
      );
    case "tallUnits":
      return (
        <group>
          <B m={mats.cab} p={[cx, 1.2, cz]} s={[w, 2.4, h]} />
          {[0.25, 0.75].map((f) => (
            <B key={f} m={mats.cabEdge} p={[L + w * f + (f === 0.25 ? w * 0.25 : -w * 0.25), 1.2, Bt + 0.003]} s={[0.006, 2.36, 0.006]} shadow={false} />
          ))}
          {/* built-in oven and microwave */}
          <B m={mats.blackGlass} p={[cx + w * 0.25, 0.95, Bt + 0.004]} s={[0.58, 0.58, 0.01]} />
          <B m={mats.blackGlass} p={[cx + w * 0.25, 1.48, Bt + 0.004]} s={[0.58, 0.38, 0.01]} />
          <B m={mats.steel} p={[cx + w * 0.25, 1.21, Bt + 0.03]} s={[0.5, 0.02, 0.025]} />
          {[0.3, 0.9, 1.6].map((y) => (
            <B key={y} m={A} p={[cx - w * 0.25 + 0.38, y, Bt + 0.02]} s={[0.015, 0.25, 0.02]} />
          ))}
        </group>
      );
    case "counter":
    case "hob": {
      const face = facingFromWall(it, layout);
      const along = face === "left" || face === "right";
      const frontX = face === "left" ? L : face === "right" ? R : cx;
      const frontZ = face === "up" ? T : face === "down" ? Bt : cz;
      const len = along ? h : w;
      const n = Math.max(1, Math.round(len / 0.6));
      return (
        <group>
          <B m={mats.cab} p={[cx, 0.46, cz]} s={[w, 0.84, h]} />
          <B m={mats.cabEdge} p={[cx, 0.05, cz]} s={[w - 0.08, 0.1, h - 0.08]} shadow={false} />
          {Array.from({ length: n - 1 }, (_, k) => {
            const v = -len / 2 + ((k + 1) * len) / n;
            return (
              <B
                key={k}
                m={mats.cabEdge}
                p={along ? [frontX + (face === "left" ? -0.003 : 0.003), 0.5, cz + v] : [cx + v, 0.5, frontZ + (face === "up" ? -0.003 : 0.003)]}
                s={along ? [0.006, 0.76, 0.006] : [0.006, 0.76, 0.006]}
                shadow={false}
              />
            );
          })}
          <B m={mats.marble} p={[cx, 0.9, cz]} s={[w + 0.02, 0.04, h + 0.02]} />
          {/* stone splashback and wall cabinets */}
          <B
            m={mats.marble}
            p={along ? [face === "left" ? R - 0.01 : L + 0.01, 1.2, cz] : [cx, 1.2, face === "down" ? T + 0.01 : Bt - 0.01]}
            s={along ? [0.02, 0.56, h] : [w, 0.56, 0.02]}
          />
          <B
            m={mats.cab}
            p={along ? [face === "left" ? R - 0.18 : L + 0.18, 1.95, cz] : [cx, 1.95, face === "down" ? T + 0.18 : Bt - 0.18]}
            s={along ? [0.35, 0.9, h] : [w, 0.9, 0.35]}
          />
          <B
            m={mats.glow}
            p={along ? [face === "left" ? R - 0.3 : L + 0.3, 1.495, cz] : [cx, 1.495, face === "down" ? T + 0.3 : Bt - 0.3]}
            s={along ? [0.03, 0.01, h - 0.1] : [w - 0.1, 0.01, 0.03]}
            shadow={false}
          />
          {it.kind === "hob" ? (
            <>
              <B m={mats.blackGlass} p={[cx, 0.925, cz + (along ? 0 : 0)]} s={along ? [0.52, 0.01, 0.6] : [0.6, 0.01, 0.52]} />
              {[-1, 1].map((a) =>
                [-1, 1].map((b) => (
                  <mesh key={`${a}${b}`} position={[cx + a * 0.13, 0.931, cz + b * 0.14]} rotation={[-Math.PI / 2, 0, 0]}>
                    <ringGeometry args={[0.07, 0.08, 32]} />
                    <meshStandardMaterial color="#3a3a3a" roughness={0.4} />
                  </mesh>
                )),
              )}
            </>
          ) : (
            <>
              <B m={mats.steel} p={[cx - 0.1, 0.915, cz]} s={along ? [0.4, 0.01, 0.5] : [0.5, 0.01, 0.4]} />
              <C m={A} p={[cx - 0.1, 1.08, face === "down" ? T + 0.07 : cz]} r={0.014} h={0.32} />
              <B m={A} p={[cx - 0.1, 1.23, face === "down" ? T + 0.14 : cz]} s={[0.022, 0.022, 0.16]} />
            </>
          )}
        </group>
      );
    }
    case "island":
      return (
        <group>
          <B m={mats.cab} p={[cx, 0.44, cz]} s={[w - 0.1, 0.88, h - 0.25]} />
          <B m={mats.marble} p={[cx, 0.905, cz]} s={[w, 0.05, h]} />
          {/* waterfall ends */}
          <B m={mats.marble} p={[L + 0.025, 0.45, cz]} s={[0.05, 0.9, h]} />
          <B m={mats.marble} p={[R - 0.025, 0.45, cz]} s={[0.05, 0.9, h]} />
          <Suspense fallback={null}>
            {tier.level >= 5 ? (
              <Model url={MODELS.chandelier} p={[cx, cz]} y={WALL_H} hang scale={0.75} />
            ) : (
              [-0.28, 0.28].map((f) => <Model key={f} url={MODELS.pendant} p={[cx + f * w, cz]} y={WALL_H} hang scale={0.85} />)
            )}
            <Model url={MODELS.vase} p={[cx + 0.55, cz]} y={0.93} />
          </Suspense>
          <pointLight position={[cx, 1.75, cz]} intensity={2.2} distance={4} decay={2} color="#ffd3a0" />
          <C m={mats.veneer} p={[cx - 0.4, 0.945, cz]} r={0.2} h={0.03} />
        </group>
      );
    case "sectional":
      return (
        <group>
          <Sofa p={[R - 0.48, cz - 0.4]} face="left" len={Math.min(h - 0.6, 2.3)} mats={mats} />
          <Suspense fallback={null}>
            <Model url={tier.level >= 4 ? MODELS.coffeeRound : MODELS.coffee} p={[cx - 0.35, cz - 0.4]} face="left" scale={tier.level >= 4 ? 0.75 : 0.85} />
          </Suspense>
          {/* chaise / ottoman in the tier fabric */}
          <RB m={mats.fabric} p={[R - 0.5, 0.21, Bt - 0.38]} s={[0.85, 0.42, 0.7]} radius={0.08} />
          <RB m={mats.fabricAccent} p={[R - 0.5, 0.44, Bt - 0.38]} s={[0.7, 0.05, 0.55]} radius={0.02} />
        </group>
      );
    case "sideTable":
      return (
        <Suspense fallback={null}>
          <Model url={MODELS.side} p={[cx, cz]} face="right" scale={0.9} />
        </Suspense>
      );
    case "floorLamp":
      return (
        <group>
          <C m={A} p={[cx, 0.015, cz]} r={0.15} h={0.03} />
          <C m={A} p={[cx, 0.78, cz]} r={0.012} h={1.55} />
          <mesh position={[cx, 1.52, cz]} castShadow>
            <cylinderGeometry args={[0.15, 0.2, 0.3, 32, 1, true]} />
            <meshStandardMaterial color="#f4ead8" emissive="#ffcf8f" emissiveIntensity={0.9} side={THREE.DoubleSide} />
          </mesh>
          <pointLight position={[cx, 1.4, cz]} intensity={1.2} distance={3.5} decay={2} color="#ffcf8f" />
        </group>
      );
    case "plant":
      return (
        <Suspense fallback={null}>
          <Model url={(Math.round(it.x * 10) % 2 ? MODELS.plantBush : MODELS.plantTall) as string} p={[cx, cz]} scale={0.9} />
        </Suspense>
      );
    case "tvUnit": {
      const face = facingFromWall(it, layout);
      return (
        <group>
          <Suspense fallback={null}>
            <Model url={MODELS.cabinet} p={[cx + 0.06, cz]} face={face} fitLength={h - 0.05} />
          </Suspense>
          {/* wall-mounted TV on a veneer panel */}
          <B m={mats.veneer} p={[L + 0.02, 1.4, cz]} s={[0.03, 1.8, h * 0.85]} />
          <RB m={mats.screen} p={[L + 0.07, 1.35, cz]} s={[0.04, 0.78, 1.36]} radius={0.01} />
          <Suspense fallback={null}>
            <Model url={MODELS.vase} p={[cx + 0.06, cz + h * 0.36]} y={0.56} scale={0.9} />
          </Suspense>
        </group>
      );
    }
    case "wardrobe":
      return (
        <group>
          <B m={mats.cab} p={[cx, 1.25, cz]} s={[w, 2.5, h]} />
          {Array.from({ length: Math.round(w / 0.55) - 1 }, (_, k) => {
            const v = L + ((k + 1) * w) / Math.round(w / 0.55);
            return <B key={k} m={mats.cabEdge} p={[v, 1.25, Bt + 0.003]} s={[0.006, 2.44, 0.006]} shadow={false} />;
          })}
          {Array.from({ length: Math.round(w / 1.1) }, (_, k) => {
            const v = L + ((k + 0.5) * w) / Math.round(w / 1.1);
            return (
              <group key={`h${k}`}>
                <B m={A} p={[v - 0.04, 1.15, Bt + 0.02]} s={[0.012, 0.5, 0.02]} />
                <B m={A} p={[v + 0.04, 1.15, Bt + 0.02]} s={[0.012, 0.5, 0.02]} />
              </group>
            );
          })}
        </group>
      );
    case "desk":
      return (
        <group>
          <B m={mats.veneer} p={[cx, 0.74, cz]} s={[w, 0.035, h]} />
          {[-1, 1].map((s) => (
            <B key={s} m={A} p={[cx, 0.37, cz + s * (h / 2 - 0.04)]} s={[w - 0.06, 0.72, 0.025]} />
          ))}
          <RB m={mats.screen} p={[facingFromWall(it, layout) === "right" ? L + 0.14 : R - 0.14, 1.0, cz]} s={[0.02, 0.34, 0.58]} radius={0.008} />
          <B m={mats.steel} p={[facingFromWall(it, layout) === "right" ? L + 0.16 : R - 0.16, 0.8, cz]} s={[0.12, 0.1, 0.02]} />
          <RB m={mats.linen} p={[cx, 0.765, cz - h * 0.3]} s={[0.2, 0.015, 0.28]} radius={0.004} />
          <Suspense fallback={null}>
            <Model url={MODELS.plantSmall} p={[cx, cz + h * 0.4]} y={0.76} />
          </Suspense>
        </group>
      );
    case "chair": {
      const desk = layout.furniture.find((f) => f.kind === "desk" && Math.abs(f.y + f.h / 2 - (it.y + it.h / 2)) < 1.2);
      const face: Face = desk && desk.x < it.x ? "left" : "right";
      return (
        <Suspense fallback={null}>
          <Model url={MODELS.diningChair} p={[cx, cz]} face={face} />
        </Suspense>
      );
    }
    case "rug":
      return <RB m={mats.rug} p={[cx, 0.009, cz]} s={[w, 0.018, h]} radius={0.008} />;
    case "bed": {
      const headX = L;
      return (
        <group>
          {/* upholstered headboard and wall panel */}
          <B m={mats.veneer} p={[headX + 0.02, 1.3, cz]} s={[0.04, 2.0, h + 1.4]} />
          <RB m={mats.fabric} p={[headX + 0.09, 0.85, cz]} s={[0.1, 0.95, h + 0.2]} radius={0.04} />
          <RB m={mats.fabric} p={[cx + 0.05, 0.17, cz]} s={[w - 0.08, 0.3, h]} radius={0.04} />
          <RB m={mats.linen} p={[cx + 0.05, 0.42, cz]} s={[w - 0.12, 0.22, h - 0.04]} radius={0.07} />
          {/* duvet folded back + throw */}
          <RB m={mats.linen} p={[cx + w * 0.12, 0.55, cz]} s={[w * 0.72, 0.07, h + 0.02]} radius={0.03} />
          <RB m={mats.fabricAccent} p={[R - 0.38, 0.6, cz]} s={[0.5, 0.04, h + 0.06]} radius={0.015} />
          {[-1, 1].map((s) => (
            <group key={s}>
              <RB m={mats.linen} p={[headX + 0.34, 0.63, cz + s * h * 0.24]} s={[0.36, 0.16, h * 0.44]} radius={0.07} r={[0, 0, -0.15]} />
              <RB m={mats.fabricAccent} p={[headX + 0.5, 0.62, cz + s * h * 0.17]} s={[0.14, 0.32, h * 0.3]} radius={0.06} r={[0, 0, -0.35]} />
            </group>
          ))}
          <Artwork p={[headX + 0.06, 1.75, cz]} face="right" w={Math.min(1.4, h * 0.8)} h={0.8} seed={tier.level} mats={mats} />
        </group>
      );
    }
    case "nightstand":
      return (
        <group>
          <RB m={mats.veneer} p={[cx, 0.25, cz]} s={[w, 0.5, h]} radius={0.015} />
          <B m={A} p={[cx + w / 2 + 0.001, 0.32, cz]} s={[0.01, 0.015, 0.16]} />
          <C m={A} p={[cx, 0.51, cz]} r={0.06} h={0.02} />
          <C m={A} p={[cx, 0.66, cz]} r={0.01} h={0.3} />
          <mesh position={[cx, 0.84, cz]} castShadow>
            <cylinderGeometry args={[0.09, 0.12, 0.16, 32, 1, true]} />
            <meshStandardMaterial color="#f4ead8" emissive="#ffcf8f" emissiveIntensity={0.8} side={THREE.DoubleSide} />
          </mesh>
          <pointLight position={[cx, 0.85, cz]} intensity={0.6} distance={2.5} decay={2} color="#ffcf8f" />
        </group>
      );
    case "armchair":
      return (
        <Suspense fallback={null}>
          <Model url={layout.key === "1bhk-terrace" && it.x > 7.6 ? MODELS.lounge : MODELS.armchair} p={[cx, cz]} face={it.x > 7.6 ? "up" : "right"} />
        </Suspense>
      );
    case "bench":
      return (
        <group>
          <RB m={mats.fabric} p={[cx, 0.42, cz]} s={[w, 0.1, h]} radius={0.04} />
          <B m={A} p={[cx, 0.2, cz]} s={[w - 0.06, 0.4, h - 0.1]} r={[0, 0, 0]} />
          <B m={mats.fabric} p={[cx, 0.2, cz]} s={[w - 0.1, 0.38, h - 0.14]} />
        </group>
      );
    case "bookshelf": {
      const face = facingFromWall(it, layout);
      const along = face === "left" || face === "right";
      const len = along ? h : w;
      const rows = [0.05, 0.45, 0.85, 1.25, 1.65, 2.05];
      return (
        <group>
          <B m={mats.veneer} p={along ? [face === "left" ? R - 0.01 : L + 0.01, 1.06, cz] : [cx, 1.06, face === "down" ? T + 0.01 : Bt - 0.01]} s={along ? [0.02, 2.12, len] : [len, 2.12, 0.02]} />
          {rows.map((y) => (
            <B key={y} m={mats.veneer} p={[cx, y + 0.015, cz]} s={[w, 0.03, h]} />
          ))}
          {[-len / 2, len / 2].map((v) => (
            <B key={v} m={mats.veneer} p={along ? [cx, 1.06, cz + v] : [cx + v, 1.06, cz]} s={along ? [w, 2.12, 0.03] : [0.03, 2.12, h]} />
          ))}
          {rows.slice(0, -1).flatMap((y, r) =>
            Array.from({ length: Math.floor(len / 0.06) }, (_, k) => {
              const seed = (k * 31 + r * 17) % 11;
              if (seed > 7 || (k > len / 0.06 / 2 && r % 2)) return null;
              const bh = 0.22 + (seed % 4) * 0.035;
              const v = -len / 2 + 0.06 + k * 0.055;
              return (
                <B
                  key={`${r}-${k}`}
                  m={mats.book[(k + r * 3) % mats.book.length]}
                  p={along ? [cx, y + 0.03 + bh / 2, cz + v] : [cx + v, y + 0.03 + bh / 2, cz]}
                  s={along ? [w * 0.75, bh, 0.045] : [0.045, bh, h * 0.75]}
                />
              );
            }),
          )}
          <Suspense fallback={null}>
            <Model url={MODELS.vase} p={along ? [cx, cz + len * 0.3] : [cx + len * 0.3, cz]} y={1.28} scale={0.6} />
            <Model url={MODELS.plantSmall} p={along ? [cx, cz - len * 0.32] : [cx - len * 0.32, cz]} y={0.48} />
          </Suspense>
        </group>
      );
    }
    case "lounger": {
      const longZ = h > w;
      return (
        <group rotation={[0, 0, 0]}>
          <B m={mats.teak} p={[cx, 0.2, cz]} s={[w, 0.05, h]} />
          {[-1, 1].map((a) =>
            [-1, 1].map((b) => (
              <B key={`${a}${b}`} m={mats.teak} p={[cx + a * (w / 2 - 0.05), 0.1, cz + b * (h / 2 - 0.05)]} s={[0.05, 0.2, 0.05]} />
            )),
          )}
          <RB m={mats.linen} p={longZ ? [cx, 0.27, cz + h * 0.1] : [cx + w * 0.1, 0.27, cz]} s={longZ ? [w - 0.06, 0.09, h * 0.75] : [w * 0.75, 0.09, h - 0.06]} radius={0.04} />
          <RB
            m={mats.linen}
            p={longZ ? [cx, 0.45, T + 0.25] : [L + 0.25, 0.45, cz]}
            s={longZ ? [w - 0.06, 0.08, 0.6] : [0.6, 0.08, h - 0.06]}
            radius={0.035}
            r={longZ ? [-0.95, 0, 0] : [0, 0, 0.95]}
          />
        </group>
      );
    }
    case "outdoorTable": {
      const big = w > 1;
      return (
        <group>
          {big ? <B m={mats.teak} p={[cx, 0.74, cz]} s={[w, 0.04, h]} /> : <C m={mats.marble} p={[cx, 0.5, cz]} r={w / 2} h={0.03} />}
          <C m={mats.frame} p={[cx, big ? 0.36 : 0.25, cz]} r={0.03} h={big ? 0.72 : 0.5} />
          <C m={mats.frame} p={[cx, 0.01, cz]} r={0.2} h={0.02} />
          {big && (
            <Suspense fallback={null}>
              {[-0.45, 0.45].map((f) => (
                <group key={f}>
                  <Model url={MODELS.diningChair} p={[cx + f * w * 0.7, Z(it.y) - 0.35]} face="down" />
                  <Model url={MODELS.diningChair} p={[cx + f * w * 0.7, Bt + 0.35]} face="up" />
                </group>
              ))}
              <Model url={MODELS.vase} p={[cx, cz]} y={0.76} scale={0.8} />
            </Suspense>
          )}
        </group>
      );
    }
    case "planter":
      return (
        <group>
          <B m={mats.concrete} p={[cx, 0.3, cz]} s={[w, 0.6, h]} />
          <B m={mats.soil} p={[cx, 0.58, cz]} s={[w - 0.06, 0.02, h - 0.06]} shadow={false} />
          <Suspense fallback={null}>
            <PlanterShrub w={w} p={[cx, cz]} />
          </Suspense>
        </group>
      );
    case "piano":
      return <Piano cx={cx} cz={cz} w={w} h={h} mats={mats} />;
    case "wineCabinet":
      return (
        <group>
          <B m={mats.cab} p={[cx, 1.0, cz]} s={[w, 2.0, h]} />
          <B m={mats.blackGlass} p={[R + 0.003, 1.05, cz]} s={[0.006, 1.7, h - 0.08]} />
          {Array.from({ length: 7 }, (_, r) =>
            Array.from({ length: 3 }, (_, k) => (
              <C key={`${r}-${k}`} m={mats.bottle} p={[cx + 0.04, 0.35 + r * 0.22, cz - h / 2 + 0.14 + k * 0.18]} r={0.035} h={0.26} rot={[0, 0, Math.PI / 2]} />
            )),
          )}
          <B m={mats.glow} p={[R - 0.01, 1.92, cz]} s={[0.01, 0.01, h - 0.1]} shadow={false} />
        </group>
      );
    case "diningTable": {
      const longZ = h > w;
      const n = Math.max(2, Math.round((longZ ? h : w) / 0.7));
      return (
        <group>
          <RB m={mats.marble} p={[cx, 0.74, cz]} s={[w, 0.04, h]} radius={0.015} />
          {[-1, 1].map((s) => (
            <B key={s} m={A} p={longZ ? [cx, 0.36, cz + s * (h / 2 - 0.35)] : [cx + s * (w / 2 - 0.35), 0.36, cz]} s={longZ ? [w * 0.6, 0.72, 0.06] : [0.06, 0.72, h * 0.6]} />
          ))}
          <Suspense fallback={null}>
            {Array.from({ length: n }, (_, k) => {
              const v = (longZ ? T : L) + ((k + 0.5) * (longZ ? h : w)) / n;
              return longZ ? (
                <group key={k}>
                  <Model url={MODELS.diningChair} p={[L - 0.3, v]} face="right" />
                  <Model url={MODELS.diningChair} p={[R + 0.3, v]} face="left" />
                </group>
              ) : (
                <group key={k}>
                  <Model url={MODELS.diningChair} p={[v, T - 0.3]} face="down" />
                  <Model url={MODELS.diningChair} p={[v, Bt + 0.3]} face="up" />
                </group>
              );
            })}
            <Model url={MODELS.chandelier} p={[cx, cz]} y={WALL_H} hang scale={0.9} />
            <Model url={MODELS.vase} p={[cx, cz]} y={0.76} />
          </Suspense>
          <pointLight position={[cx, 1.9, cz]} intensity={2.4} distance={5} decay={2} color="#ffd8a8" />
        </group>
      );
    }
    case "sideboard":
      return (
        <group>
          <Suspense fallback={null}>
            <Model url={MODELS.cabinet} p={[cx, cz]} face={facingFromWall(it, layout)} fitLength={Math.max(w, h)} />
            <Artwork p={[R - 0.03, 1.65, cz]} face="left" w={1.0} h={1.25} seed={tier.level + 7} mats={mats} />
            <Model url={MODELS.plantSmall} p={[cx, cz - Math.max(w, h) * 0.35]} y={0.68} />
          </Suspense>
        </group>
      );
    default:
      return null;
  }
}

/** A modern three-seat sofa in the tier fabric: plinth, seat and back cushions, slim arms, metal legs. */
function Sofa({ p, face, len, mats }: { p: [number, number]; face: Face; len: number; mats: Mats }) {
  const d = 0.95;
  const seats = len > 2 ? 3 : 2;
  const inner = len - 0.36;
  return (
    <group position={[p[0], 0, p[1]]} rotation={[0, FACE[face], 0]}>
      <RB m={mats.fabric} p={[0, 0.24, 0]} s={[len, 0.24, d]} radius={0.05} />
      {[-1, 1].map((sx) => (
        <RB key={sx} m={mats.fabric} p={[sx * (len / 2 - 0.09), 0.42, 0]} s={[0.18, 0.6, d]} radius={0.07} />
      ))}
      <RB m={mats.fabric} p={[0, 0.62, -d / 2 + 0.11]} s={[len - 0.04, 0.6, 0.22]} radius={0.08} />
      {Array.from({ length: seats }, (_, k) => {
        const x = -inner / 2 + ((k + 0.5) * inner) / seats;
        return (
          <group key={k}>
            <RB m={mats.fabric} p={[x, 0.43, 0.06]} s={[inner / seats - 0.02, 0.16, d - 0.26]} radius={0.06} />
            <RB m={mats.fabric} p={[x, 0.68, -d / 2 + 0.3]} s={[inner / seats - 0.03, 0.46, 0.18]} radius={0.08} r={[-0.12, 0, 0]} />
          </group>
        );
      })}
      {/* scatter cushions and a folded throw */}
      <RB m={mats.fabricAccent} p={[-inner / 2 + 0.25, 0.66, -d / 2 + 0.46]} s={[0.42, 0.4, 0.13]} radius={0.06} r={[-0.25, 0.25, 0.08]} />
      <RB m={mats.linen} p={[inner / 2 - 0.25, 0.64, -d / 2 + 0.46]} s={[0.4, 0.38, 0.12]} radius={0.06} r={[-0.25, -0.2, -0.06]} />
      <RB m={mats.fabricAccent} p={[len / 2 - 0.09, 0.73, 0.1]} s={[0.22, 0.03, 0.6]} radius={0.012} />
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <C key={`${sx}${sz}`} m={mats.accent} p={[sx * (len / 2 - 0.12), 0.06, sz * (d / 2 - 0.12)]} r={0.018} h={0.12} />
        )),
      )}
    </group>
  );
}

const artCache = new Map<number, THREE.CanvasTexture>();
/** Abstract artwork painted on a canvas: soft colour fields in the tier palette. */
function artTexture(seed: number) {
  let t = artCache.get(seed);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  let s = seed * 9301 + 49297;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const palettes = [
    ["#e9e2d4", "#c7a27a", "#8c6b4f", "#2f2a26"],
    ["#ece6da", "#9aa79a", "#5d6b62", "#c9b18f"],
    ["#efe7d8", "#d08a5c", "#7f4b35", "#e2c9a6"],
    ["#e6e0d6", "#6f8193", "#c4b39a", "#2b3138"],
  ];
  const pal = palettes[seed % palettes.length];
  g.fillStyle = pal[0];
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7; i++) {
    g.globalAlpha = 0.55 + r() * 0.4;
    g.fillStyle = pal[1 + (i % 3)];
    g.beginPath();
    if (i % 2) g.arc(80 + r() * 350, 80 + r() * 350, 40 + r() * 140, 0, Math.PI * 2);
    else g.ellipse(100 + r() * 300, 100 + r() * 300, 60 + r() * 180, 20 + r() * 60, r() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 0.08;
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = r() > 0.5 ? "#000" : "#fff";
    g.fillRect(r() * 512, r() * 512, 1.5, 1.5);
  }
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  artCache.set(seed, t);
  return t;
}

function Artwork({ p, face, w, h, seed, mats }: { p: V3; face: Face; w: number; h: number; seed: number; mats: Mats }) {
  const tex = useMemo(() => artTexture(seed), [seed]);
  return (
    <group position={p} rotation={[0, FACE[face], 0]}>
      <B m={mats.frame} p={[0, 0, 0]} s={[w, h, 0.035]} />
      <B m={mats.linen} p={[0, 0, 0.019]} s={[w - 0.05, h - 0.05, 0.004]} shadow={false} />
      <mesh position={[0, 0, 0.022]}>
        <planeGeometry args={[w - 0.18, h - 0.18]} />
        <meshStandardMaterial map={tex} roughness={0.85} />
      </mesh>
    </group>
  );
}

function PlanterShrub({ w, p }: { w: number; p: [number, number] }) {
  const { scene } = useGLTF(MODELS.shrub);
  const box = useMemo(() => new THREE.Box3().setFromObject(scene), [scene]);
  const size = box.getSize(new THREE.Vector3());
  return <Clone object={scene} position={[p[0], 0.58 - box.min.y * 0.4, p[1]]} scale={[(w / size.x) * 1.05, 0.4, 0.22]} castShadow />;
}

/** A baby grand piano: curved case from an extruded outline, raised lid, keyboard and legs. */
function Piano({ cx, cz, w, h, mats }: { cx: number; cz: number; w: number; h: number; mats: Mats }) {
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    // keyboard edge along x at z=0, tail curving towards +z
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(w / 2, h * 0.45);
    s.bezierCurveTo(w / 2, h * 0.9, w * 0.05, h * 1.0, -w * 0.15, h);
    s.bezierCurveTo(-w * 0.4, h, -w / 2, h * 0.8, -w / 2, h * 0.55);
    s.lineTo(-w / 2, 0);
    return s;
  }, [w, h]);
  const geo = useMemo(() => new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 }), [shape]);
  const lid = useMemo(() => new THREE.ExtrudeGeometry(shape, { depth: 0.015, bevelEnabled: false }), [shape]);
  return (
    <group position={[cx, 0, cz - h / 2 + 0.1]}>
      <mesh geometry={geo} material={mats.lacquer} position={[0, 0.62, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow />
      <mesh geometry={lid} material={mats.lacquer} position={[0, 0.64, 0]} rotation={[Math.PI / 2 - 0.0, 0, 0.62]} castShadow />
      <B m={mats.lacquer} p={[0, 0.66, -0.17]} s={[w, 0.06, 0.34]} />
      <B m={mats.keys} p={[0, 0.7, -0.22]} s={[w - 0.08, 0.02, 0.16]} />
      {Array.from({ length: 24 }, (_, k) =>
        k % 7 === 2 || k % 7 === 6 ? null : (
          <B key={k} m={mats.lacquer} p={[-w / 2 + 0.08 + k * ((w - 0.16) / 24), 0.72, -0.25]} s={[0.012, 0.02, 0.09]} shadow={false} />
        ),
      )}
      {[
        [-w / 2 + 0.08, -0.1],
        [w / 2 - 0.08, -0.1],
        [-w * 0.1, h - 0.15],
      ].map(([x, z]) => (
        <C key={`${x}${z}`} m={mats.lacquer} p={[x, 0.31, z]} r={0.04} h={0.62} />
      ))}
      <RB m={mats.lacquer} p={[0, 0.25, -0.55]} s={[0.75, 0.5, 0.36]} radius={0.04} />
      <RB m={mats.fabric} p={[0, 0.51, -0.55]} s={[0.72, 0.04, 0.33]} radius={0.015} />
    </group>
  );
}

// ---------------------------------------------------------------------------------------------
// Camera

/** Hand-placed viewpoints for the 360° tour, in plan metres. */
const ROOM_VIEWS: Record<string, { eye: [number, number]; look: [number, number] }> = {
  living: { eye: [4.4, 9.8], look: [7.0, 7.0] },
  kitchen: { eye: [4.4, 5.9], look: [6.8, 2.4] },
  bedroom: { eye: [3.6, 5.0], look: [1.0, 8.4] },
  bath: { eye: [2.4, 4.0], look: [0.6, 1.0] },
  entry: { eye: [3.0, 1.75], look: [5.0, 0.2] },
  laundry: { eye: [5.9, 1.7], look: [7.2, 0.4] },
  hall: { eye: [3.35, 4.1], look: [3.35, 0.8] },
  study: { eye: [8.0, 3.9], look: [10.6, 0.8] },
  dining: { eye: [8.0, 9.8], look: [10.2, 5.0] },
  balcony: { eye: [4.4, 10.4], look: [7.2, 11.8] },
  terrace: { eye: [3.0, 10.5], look: [8.8, 12.7] },
};

function CameraDirector({ layout, room }: { layout: Layout; room: Room | null }) {
  const { camera, size } = useThree();
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const goal = useRef({ pos: new THREE.Vector3(), target: new THREE.Vector3(), moving: true });
  const { X, Z } = useCoords(layout);

  useEffect(() => {
    const g = goal.current;
    if (room) {
      // Stand in a corner of the room and look across it; the orbit target sits just in front of the
      // eye, so dragging turns the head (a 360° look-around) rather than circling the room.
      const view = ROOM_VIEWS[room.id] ?? {
        eye: [room.x + room.w * 0.2, room.y + room.h * 0.2],
        look: [room.x + room.w * 0.8, room.y + room.h * 0.8],
      };
      const eye = new THREE.Vector3(X(view.eye[0]), 1.55, Z(view.eye[1]));
      const look = new THREE.Vector3(X(view.look[0]), 1.0, Z(view.look[1]));
      g.pos.copy(eye);
      g.target.copy(eye).add(look.sub(eye).normalize().multiplyScalar(0.05));
    } else {
      const narrow = size.width < 640;
      const span = Math.max(layout.width, layout.depth);
      g.pos.set(span * 0.12, (narrow ? 1.45 : 1.05) * span, (narrow ? 0.8 : 0.62) * span);
      g.target.set(0, 0, 0.3);
    }
    g.moving = true;
  }, [room, X, Z, size.width, layout.width, layout.depth]);

  useFrame((_, dt) => {
    const g = goal.current;
    const c = controls.current;
    if (!c) return;
    // Distance limits only apply once the camera has arrived, so the fly-in is never clamped.
    c.minDistance = g.moving ? 0 : room ? 0.01 : 5;
    c.maxDistance = g.moving ? Infinity : room ? 0.2 : 26;
    if (!g.moving) return;
    const k = 1 - Math.exp(-3.2 * dt);
    camera.position.lerp(g.pos, k);
    c.target.lerp(g.target, k);
    c.update();
    if (camera.position.distanceTo(g.pos) < 0.02 && c.target.distanceTo(g.target) < 0.02) g.moving = false;
  });

  const inside = room !== null;
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableZoom={!inside}
      maxPolarAngle={inside ? Math.PI * 0.75 : Math.PI * 0.44}
      minPolarAngle={inside ? Math.PI * 0.3 : 0}
      rotateSpeed={inside ? -0.4 : 0.6}
      onStart={() => (goal.current.moving = false)}
    />
  );
}

// ---------------------------------------------------------------------------------------------

function Interior({ layout, tier, room }: { layout: Layout; tier: Tier; room: Room | null }) {
  const c = useCoords(layout);
  const mats = useTierMaterials(tier);
  const inside = room !== null;
  return (
    <group>
      <Floors layout={layout} mats={mats} ceiling={inside} />
      {layout.walls.map((w, i) => (
        <WallMesh key={i} wall={w} layout={layout} c={c} mats={mats} showCap={!inside} />
      ))}
      {layout.furniture.map((it, i) => (
        <Piece key={i} it={it} layout={layout} c={c} mats={mats} tier={tier} />
      ))}
      <RoomLights layout={layout} c={c} />
    </group>
  );
}

/**
 * The ceiling downlights switched on: one soft, shadowless warm-white fill per indoor room, scaled to
 * the room's size, so every room reads evenly lit (like an evening viewing) on every floor.
 */
function RoomLights({ layout, c }: { layout: Layout; c: Coords }) {
  return (
    <>
      {layout.rooms
        .filter((r) => !OUTDOOR.has(r.id))
        .map((r) => {
          const area = r.w * r.h;
          return (
            <pointLight
              key={r.id}
              position={[c.X(r.x + r.w / 2), WALL_H - 0.35, c.Z(r.y + r.h / 2)]}
              intensity={1.4 + area * 0.16}
              distance={Math.max(r.w, r.h) * 1.5 + 1}
              decay={1.6}
              color="#fff1df"
            />
          );
        })}
    </>
  );
}

export default function ApartmentModel({
  layout,
  tier,
  room,
  onReady,
}: {
  layout: Layout;
  tier: Tier;
  room: Room | null;
  onReady?: () => void;
}) {
  const inside = room !== null;
  const span = Math.max(layout.width, layout.depth) / 2 + 1.5;
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      gl={{ antialias: false, powerPreference: "high-performance" }}
      camera={{ fov: inside ? 62 : 42, near: 0.05, far: 400, position: [0, 20, 14] }}
      onCreated={() => onReady?.()}
    >
      <color attach="background" args={["#121315"]} />
      <Suspense fallback={null}>
        {/* Interior HDRI for soft bounce light; outside the glass the city skyline when standing inside. */}
        <Hdri name="apartment" intensity={inside ? 0.95 : 0.9} />
        {inside && <Hdri name="city" background="only" blur={0.03} backgroundIntensity={0.9} />}
      </Suspense>
      {/* soft sky/bounce fill so rooms away from the windows never fall into darkness */}
      <hemisphereLight args={["#fff8ee", "#c9b9a2", inside ? 0.55 : 0.45]} />
      <directionalLight
        position={[-5, 9, 11]}
        intensity={inside ? 3.2 : 2.6}
        color="#ffe2c0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-span}
        shadow-camera-right={span}
        shadow-camera-top={span}
        shadow-camera-bottom={-span}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <Suspense fallback={null}>
        <Interior layout={layout} tier={tier} room={room} />
      </Suspense>
      <CameraDirector layout={layout} room={room} />
      <PostFX bloom={0.35} aoRadius={inside ? 0.6 : 1} aoIntensity={inside ? 2.2 : 2.8} />
    </Canvas>
  );
}

for (const url of Object.values(MODELS)) useGLTF.preload(url);
