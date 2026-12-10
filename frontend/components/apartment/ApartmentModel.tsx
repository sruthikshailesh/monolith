"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Furniture, Layout, Room, Wall } from "@/lib/building";
import { marbleTexture, woodTexture } from "./textures";

const WALL_H = 2.7;
const DOOR_H = 2.15;
const SILL = 0.08;
const WIN_TOP = 2.45;

type V3 = [number, number, number];

const M = {
  wall: new THREE.MeshStandardMaterial({ color: "#e7e1d6", roughness: 0.95 }),
  ext: new THREE.MeshStandardMaterial({ color: "#1b1a19", roughness: 0.8 }),
  cap: new THREE.MeshStandardMaterial({ color: "#121212", roughness: 0.6 }),
  black: new THREE.MeshStandardMaterial({ color: "#1a1a1b", roughness: 0.45 }),
  charcoal: new THREE.MeshStandardMaterial({ color: "#2c2c2e", roughness: 0.9 }),
  grey: new THREE.MeshStandardMaterial({ color: "#8c8b88", roughness: 1 }),
  greyLight: new THREE.MeshStandardMaterial({ color: "#a9a7a2", roughness: 1 }),
  rug: new THREE.MeshStandardMaterial({ color: "#4b4a48", roughness: 1 }),
  linen: new THREE.MeshStandardMaterial({ color: "#efebe3", roughness: 1 }),
  oak: new THREE.MeshStandardMaterial({ color: "#a37a4f", roughness: 0.65 }),
  walnut: new THREE.MeshStandardMaterial({ color: "#5b3f2a", roughness: 0.6 }),
  stone: new THREE.MeshStandardMaterial({ color: "#eeebe6", roughness: 0.25 }),
  porcelain: new THREE.MeshStandardMaterial({ color: "#fbfaf7", roughness: 0.12 }),
  metal: new THREE.MeshStandardMaterial({ color: "#b7b2a8", roughness: 0.3, metalness: 0.8 }),
  brass: new THREE.MeshStandardMaterial({ color: "#c09a5b", roughness: 0.35, metalness: 0.9 }),
  glass: new THREE.MeshPhysicalMaterial({ color: "#d4e7ee", transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false }),
  mirror: new THREE.MeshStandardMaterial({ color: "#c9d3d6", roughness: 0.05, metalness: 1 }),
  screen: new THREE.MeshStandardMaterial({ color: "#0b0c0e", roughness: 0.15 }),
  leaf: new THREE.MeshStandardMaterial({ color: "#4d7a3f", roughness: 0.9, flatShading: true }),
  pot: new THREE.MeshStandardMaterial({ color: "#d8d2c6", roughness: 0.8 }),
  glow: new THREE.MeshStandardMaterial({ color: "#fff3df", emissive: "#ffcf8f", emissiveIntensity: 1.6, toneMapped: false }),
  sky: new THREE.MeshBasicMaterial({ color: "#c08a5e", toneMapped: false }),
};

const box = new THREE.BoxGeometry(1, 1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 24);
const sphere = new THREE.SphereGeometry(1, 20, 16);

function B({ m, p, s, r }: { m: THREE.Material; p: V3; s: V3; r?: V3 }) {
  return <mesh geometry={box} material={m} position={p} scale={s} rotation={r} castShadow receiveShadow />;
}
function C({ m, p, r, h }: { m: THREE.Material; p: V3; r: number; h: number }) {
  return <mesh geometry={cyl} material={m} position={p} scale={[r, h, r]} castShadow receiveShadow />;
}

/** Converts plan metres (x right, y down the page) into scene space centred on the apartment. */
function useCoords(layout: Layout) {
  return useMemo(
    () => ({
      X: (x: number) => x - layout.width / 2,
      Z: (y: number) => y - layout.depth / 2,
    }),
    [layout],
  );
}

function Floors({ layout }: { layout: Layout }) {
  const { X, Z } = useCoords(layout);
  const mats = useMemo(
    () =>
      layout.rooms.map((r) => {
        const tile = r.kind === "bath" || r.kind === "laundry";
        return new THREE.MeshStandardMaterial({
          map: tile ? marbleTexture(r.w, r.h) : woodTexture(r.w, r.h),
          roughness: tile ? 0.3 : 0.6,
        });
      }),
    [layout],
  );
  return (
    <>
      {layout.rooms.map((r, i) => (
        <mesh key={r.id} material={mats[i]} position={[X(r.x + r.w / 2), 0, Z(r.y + r.h / 2)]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[r.w, r.h]} />
        </mesh>
      ))}
    </>
  );
}

function WallMesh({ wall, X, Z }: { wall: Wall; X: (x: number) => number; Z: (y: number) => number }) {
  const horizontal = wall.y1 === wall.y2;
  const t = wall.exterior ? 0.22 : 0.12;
  const start = horizontal ? wall.x1 : wall.y1;
  const end = horizontal ? wall.x2 : wall.y2;
  const fixed = horizontal ? wall.y1 : wall.x1;
  const mat = wall.exterior ? M.ext : M.wall;
  const pieces: { a: number; b: number; y0: number; y1: number; m: THREE.Material }[] = [];
  let cur = start;
  for (const o of [...(wall.openings ?? [])].sort((p, q) => p.from - q.from)) {
    if (o.from > cur) pieces.push({ a: cur, b: o.from, y0: 0, y1: WALL_H, m: mat });
    if (o.window) {
      pieces.push({ a: o.from, b: o.to, y0: 0, y1: SILL, m: mat });
      pieces.push({ a: o.from, b: o.to, y0: WIN_TOP, y1: WALL_H, m: mat });
      pieces.push({ a: o.from, b: o.to, y0: SILL, y1: WIN_TOP, m: M.glass });
    } else {
      pieces.push({ a: o.from, b: o.to, y0: DOOR_H, y1: WALL_H, m: mat });
    }
    cur = o.to;
  }
  if (cur < end) pieces.push({ a: cur, b: end, y0: 0, y1: WALL_H, m: mat });
  return (
    <>
      {pieces.map((p, i) => {
        const mid = (p.a + p.b) / 2;
        const len = p.b - p.a + (p.m === M.glass ? 0 : t);
        const pos: V3 = horizontal ? [X(mid), (p.y0 + p.y1) / 2, Z(fixed)] : [X(fixed), (p.y0 + p.y1) / 2, Z(mid)];
        const size: V3 = horizontal ? [len, p.y1 - p.y0, p.m === M.glass ? 0.03 : t] : [p.m === M.glass ? 0.03 : t, p.y1 - p.y0, len];
        return <B key={i} m={p.m} p={pos} s={size} />;
      })}
      {/* dark trim along the top, like the reference cutaway */}
      <B
        m={M.cap}
        p={horizontal ? [X((start + end) / 2), WALL_H + 0.02, Z(fixed)] : [X(fixed), WALL_H + 0.02, Z((start + end) / 2)]}
        s={horizontal ? [end - start + t, 0.04, t + 0.02] : [t + 0.02, 0.04, end - start + t]}
      />
      {/* window mullions */}
      {(wall.openings ?? [])
        .filter((o) => o.window)
        .flatMap((o) => {
          const n = Math.max(1, Math.round((o.to - o.from) / 1.2));
          return Array.from({ length: n + 1 }, (_, k) => o.from + ((o.to - o.from) * k) / n);
        })
        .map((v, i) => (
          <B
            key={`m${i}`}
            m={M.black}
            p={horizontal ? [X(v), (SILL + WIN_TOP) / 2, Z(fixed)] : [X(fixed), (SILL + WIN_TOP) / 2, Z(v)]}
            s={horizontal ? [0.05, WIN_TOP - SILL, 0.08] : [0.08, WIN_TOP - SILL, 0.05]}
          />
        ))}
    </>
  );
}

function Piece({ it, X, Z }: { it: Furniture; X: (x: number) => number; Z: (y: number) => number }) {
  const cx = X(it.x + it.w / 2);
  const cz = Z(it.y + it.h / 2);
  const { w, h } = it;
  const L = X(it.x);
  const R = X(it.x + it.w);
  const T = Z(it.y);
  const Bt = Z(it.y + it.h);
  switch (it.kind) {
    case "shower":
      return (
        <group>
          <B m={M.stone} p={[cx, 0.02, cz]} s={[w, 0.04, h]} />
          <B m={M.glass} p={[R, 1.05, cz + h * 0.1]} s={[0.02, 2.1, h * 0.8]} />
          <B m={M.glass} p={[cx + w * 0.15, 1.05, Bt]} s={[w * 0.7, 2.1, 0.02]} />
          <B m={M.black} p={[L + 0.5, 2.15, T + 0.4]} s={[0.3, 0.02, 0.3]} />
          <B m={M.black} p={[L + 0.5, 2.4, T + 0.12]} s={[0.03, 0.5, 0.03]} />
          <C m={M.black} p={[L + 0.08, 1.1, T + 1.0]} r={0.03} h={0.3} />
        </group>
      );
    case "vanity":
      return (
        <group>
          <B m={M.oak} p={[cx, 0.55, cz]} s={[w, 0.4, h]} />
          <B m={M.stone} p={[cx, 0.78, cz]} s={[w + 0.02, 0.06, h + 0.02]} />
          <B m={M.porcelain} p={[cx + 0.05, 0.86, cz]} s={[0.36, 0.1, 0.48]} />
          <B m={M.black} p={[L + 0.06, 0.98, cz]} s={[0.04, 0.2, 0.04]} />
          <mesh geometry={sphere} material={M.mirror} position={[L + 0.02, 1.6, cz]} scale={[0.01, 0.55, 0.38]} />
        </group>
      );
    case "toilet":
      return (
        <group>
          <B m={M.porcelain} p={[R - 0.1, 0.55, cz]} s={[0.18, 0.5, 0.42]} />
          <mesh geometry={sphere} material={M.porcelain} position={[cx - 0.05, 0.3, cz]} scale={[0.28, 0.2, 0.2]} castShadow />
          <B m={M.porcelain} p={[cx, 0.17, cz]} s={[0.3, 0.34, 0.28]} />
        </group>
      );
    case "cabinet":
    case "console":
      return (
        <group>
          <B m={M.black} p={[cx, 0.42, cz]} s={[w, 0.84, h]} />
          {it.kind === "console" && (
            <>
              <C m={M.brass} p={[cx + w * 0.3, 0.9, cz]} r={0.05} h={0.12} />
              <mesh geometry={sphere} material={M.glow} position={[cx + w * 0.3, 1.05, cz]} scale={0.1} />
              <B m={M.mirror} p={[cx, 1.6, T + 0.02]} s={[w * 0.8, 0.9, 0.02]} />
            </>
          )}
        </group>
      );
    case "stool": {
      const bar = it.y > 3;
      const hgt = bar ? 0.72 : 0.45;
      return (
        <group>
          <C m={M.black} p={[cx, hgt, cz]} r={w / 2} h={0.05} />
          {[0, 1, 2, 3].map((k) => {
            const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
            return <B key={k} m={M.black} p={[cx + Math.cos(a) * w * 0.32, hgt / 2, cz + Math.sin(a) * w * 0.32]} s={[0.025, hgt, 0.025]} />;
          })}
          {bar && <B m={M.black} p={[cx, hgt + 0.2, cz + (it.y > 5 ? 0.18 : -0.18)]} s={[w * 0.9, 0.3, 0.03]} />}
        </group>
      );
    }
    case "shelf":
      return (
        <group>
          {[0.4, 0.9, 1.4, 1.9].map((y) => (
            <B key={y} m={M.walnut} p={[cx, y, cz]} s={[w, 0.03, h]} />
          ))}
          <B m={M.linen} p={[cx + w * 0.3, 1.55, cz]} s={[0.45, 0.25, 0.35]} />
          <B m={M.grey} p={[cx - w * 0.2, 1.05, cz]} s={[0.4, 0.25, 0.35]} />
        </group>
      );
    case "washer":
      return (
        <group>
          <B m={M.porcelain} p={[cx, 0.43, cz]} s={[w, 0.86, h]} />
          <mesh geometry={cyl} material={M.charcoal} position={[cx, 0.42, T - 0.005]} rotation={[Math.PI / 2, 0, 0]} scale={[0.2, 0.02, 0.2]} />
          <B m={M.porcelain} p={[cx, 1.3, cz]} s={[w, 0.8, h]} />
          <mesh geometry={cyl} material={M.charcoal} position={[cx, 1.3, T - 0.005]} rotation={[Math.PI / 2, 0, 0]} scale={[0.2, 0.02, 0.2]} />
        </group>
      );
    case "tallUnits":
      return (
        <group>
          <B m={M.black} p={[cx, 1.15, cz]} s={[w, 2.3, h]} />
          <B m={M.screen} p={[cx + w * 0.25, 1.1, Bt + 0.005]} s={[0.6, 0.55, 0.01]} />
          <B m={M.metal} p={[cx + w * 0.25, 1.42, Bt + 0.02]} s={[0.5, 0.02, 0.02]} />
          {[-0.4, 0.4].map((f) => (
            <B key={f} m={M.metal} p={[cx - w * 0.25 + f * 0.3, 1.2, Bt + 0.02]} s={[0.02, 0.6, 0.02]} />
          ))}
        </group>
      );
    case "counter":
      return (
        <group>
          <B m={M.black} p={[cx, 0.44, cz]} s={[w, 0.88, h]} />
          <B m={M.stone} p={[cx, 0.9, cz]} s={[w + 0.02, 0.04, h + 0.02]} />
          <B m={M.metal} p={[cx - 0.15, 0.91, cz]} s={[0.5, 0.02, 0.38]} />
          <B m={M.black} p={[cx - 0.15, 1.1, T + 0.08]} s={[0.03, 0.35, 0.03]} />
          <B m={M.black} p={[cx, 1.95, T + 0.18]} s={[w, 0.7, 0.35]} />
        </group>
      );
    case "hob":
      return (
        <group>
          <B m={M.black} p={[cx, 0.44, cz]} s={[w, 0.88, h]} />
          <B m={M.stone} p={[cx, 0.9, cz]} s={[w + 0.02, 0.04, h + 0.02]} />
          <B m={M.screen} p={[cx, 0.925, cz + 0.1]} s={[0.5, 0.01, 0.6]} />
          <B m={M.stone} p={[R - 0.01, 1.2, cz]} s={[0.02, 0.6, h]} />
          <B m={M.black} p={[cx + 0.1, 1.95, cz]} s={[0.35, 0.7, h]} />
        </group>
      );
    case "island":
      return (
        <group>
          <B m={M.oak} p={[cx, 0.43, cz]} s={[w - 0.15, 0.86, h - 0.2]} />
          <B m={M.stone} p={[cx, 0.9, cz]} s={[w, 0.05, h]} />
          {[-0.45, 0.45].map((f) => (
            <group key={f}>
              <B m={M.black} p={[cx + f * w * 0.6, 2.3, cz]} s={[0.01, 0.8, 0.01]} />
              <mesh geometry={sphere} material={M.glow} position={[cx + f * w * 0.6, 1.85, cz]} scale={0.14} />
              <pointLight position={[cx + f * w * 0.6, 1.75, cz]} intensity={1.2} distance={3} color="#ffcf8f" />
            </group>
          ))}
          <C m={M.walnut} p={[cx - 0.35, 0.94, cz]} r={0.22} h={0.02} />
          <C m={M.walnut} p={[cx + 0.35, 0.94, cz]} r={0.22} h={0.02} />
        </group>
      );
    case "sectional": {
      const back = 0.22;
      const seatH = 0.42;
      const chaiseH = 1.0;
      return (
        <group>
          {/* main run against the right wall, facing left */}
          <B m={M.grey} p={[R - (w * 0.45) / 2, seatH / 2, cz]} s={[w * 0.45, seatH, h]} />
          <B m={M.greyLight} p={[R - back / 2, seatH + 0.22, cz]} s={[back, 0.45, h]} />
          {[0.25, 0.75].map((f) => (
            <B key={f} m={M.greyLight} p={[R - w * 0.27, seatH + 0.06, T + h * f * 0.66]} s={[w * 0.3, 0.12, h * 0.3]} />
          ))}
          {/* chaise at the bottom */}
          <B m={M.grey} p={[cx - w * 0.22, seatH / 2, Bt - chaiseH / 2]} s={[w * 0.56, seatH, chaiseH]} />
          <B m={M.greyLight} p={[cx - w * 0.22, seatH + 0.06, Bt - chaiseH / 2]} s={[w * 0.5, 0.12, chaiseH - 0.1]} />
          <B m={M.grey} p={[cx, 0.5, T + 0.08]} s={[w * 0.45, 0.28, 0.16]} />
          <B m={M.linen} p={[R - 0.35, seatH + 0.3, T + 0.5]} s={[0.12, 0.4, 0.45]} r={[0, 0, -0.2]} />
        </group>
      );
    }
    case "sideTable":
      return (
        <group>
          <C m={M.black} p={[cx, 0.48, cz]} r={w / 2} h={0.04} />
          <C m={M.black} p={[cx, 0.24, cz]} r={0.03} h={0.48} />
          <C m={M.black} p={[cx, 0.01, cz]} r={0.15} h={0.02} />
        </group>
      );
    case "floorLamp":
      return (
        <group>
          <C m={M.black} p={[cx, 0.75, cz]} r={0.015} h={1.5} />
          <mesh geometry={cyl} material={M.glow} position={[cx, 1.55, cz]} scale={[0.16, 0.25, 0.16]} />
          <pointLight position={[cx, 1.4, cz]} intensity={1.5} distance={4} color="#ffcf8f" />
        </group>
      );
    case "plant":
      return (
        <group>
          <C m={M.pot} p={[cx, 0.2, cz]} r={w / 2.2} h={0.4} />
          <mesh geometry={sphere} material={M.leaf} position={[cx, 0.75, cz]} scale={[0.32, 0.45, 0.32]} castShadow />
        </group>
      );
    case "tvUnit":
      return (
        <group>
          <B m={M.black} p={[cx, 0.22, cz]} s={[w, 0.44, h]} />
          <B m={M.screen} p={[R + 0.01, 1.3, cz]} s={[0.04, 0.75, 1.3]} />
          <B m={M.walnut} p={[cx, 1.3, cz]} s={[0.04, 2.0, h * 0.9]} />
        </group>
      );
    case "wardrobe":
      return (
        <group>
          <B m={M.black} p={[cx, 1.2, cz]} s={[w, 2.4, h]} />
          {[0.25, 0.5, 0.75].map((f) => (
            <B key={f} m={M.charcoal} p={[L + w * f, 1.2, Bt + 0.005]} s={[0.01, 2.3, 0.01]} />
          ))}
          {[0.22, 0.28, 0.72, 0.78].map((f) => (
            <B key={f} m={M.brass} p={[L + w * f, 1.15, Bt + 0.02]} s={[0.015, 0.3, 0.02]} />
          ))}
        </group>
      );
    case "desk":
      return (
        <group>
          <B m={M.black} p={[cx, 0.74, cz]} s={[w, 0.04, h]} />
          <B m={M.black} p={[cx, 0.37, T + 0.03]} s={[w, 0.74, 0.03]} />
          <B m={M.black} p={[cx, 0.37, Bt - 0.03]} s={[w, 0.74, 0.03]} />
          <B m={M.linen} p={[cx + 0.05, 0.77, cz - 0.2]} s={[0.3, 0.02, 0.22]} r={[0, 0.3, 0]} />
          <B m={M.screen} p={[L + 0.1, 0.95, cz + 0.25]} s={[0.02, 0.32, 0.5]} />
        </group>
      );
    case "chair":
      return (
        <group>
          <B m={M.charcoal} p={[cx, 0.46, cz]} s={[w * 0.9, 0.06, h * 0.9]} />
          <B m={M.charcoal} p={[R - 0.04, 0.75, cz]} s={[0.05, 0.55, h * 0.9]} />
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => <B key={`${sx}${sz}`} m={M.black} p={[cx + sx * w * 0.38, 0.22, cz + sz * h * 0.38]} s={[0.025, 0.45, 0.025]} />),
          )}
        </group>
      );
    case "rug":
      return <B m={M.rug} p={[cx, 0.008, cz]} s={[w, 0.016, h]} />;
    case "bed":
      return (
        <group>
          <B m={M.black} p={[L + 0.05, 0.55, cz]} s={[0.1, 1.1, h + 0.1]} />
          <B m={M.charcoal} p={[cx + 0.05, 0.18, cz]} s={[w - 0.1, 0.36, h]} />
          <B m={M.linen} p={[cx + 0.05, 0.45, cz]} s={[w - 0.14, 0.2, h - 0.06]} />
          <B m={M.charcoal} p={[cx + w * 0.17, 0.56, cz]} s={[w * 0.6, 0.04, h - 0.02]} />
          {[-1, 1].map((s) => (
            <group key={s}>
              <B m={M.linen} p={[L + 0.35, 0.62, cz + s * h * 0.24]} s={[0.35, 0.16, h * 0.42]} />
              <B m={M.grey} p={[L + 0.55, 0.62, cz + s * h * 0.24]} s={[0.12, 0.3, h * 0.36]} r={[0, 0, 0.35]} />
            </group>
          ))}
        </group>
      );
    case "nightstand":
      return (
        <group>
          <B m={M.black} p={[cx, 0.25, cz]} s={[w, 0.5, h]} />
          <C m={M.brass} p={[cx, 0.6, cz]} r={0.04} h={0.2} />
          <mesh geometry={sphere} material={M.glow} position={[cx, 0.75, cz]} scale={0.09} />
          <pointLight position={[cx, 0.8, cz]} intensity={0.8} distance={2.5} color="#ffcf8f" />
        </group>
      );
    default:
      return null;
  }
}

/** Hand-placed viewpoints for the 360° tour, in plan metres. */
const ROOM_VIEWS: Record<string, { eye: [number, number]; look: [number, number] }> = {
  living: { eye: [4.5, 9.7], look: [7.0, 7.2] },
  kitchen: { eye: [4.4, 5.9], look: [6.6, 2.6] },
  bedroom: { eye: [3.6, 5.0], look: [1.2, 8.2] },
  bath: { eye: [2.35, 4.0], look: [0.6, 1.2] },
  entry: { eye: [4.9, 1.7], look: [3.4, 0.2] },
  laundry: { eye: [5.9, 1.7], look: [7.1, 0.5] },
  hall: { eye: [3.35, 4.1], look: [3.35, 0.8] },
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
      const eye = new THREE.Vector3(X(view.eye[0]), 1.6, Z(view.eye[1]));
      const look = new THREE.Vector3(X(view.look[0]), 0.9, Z(view.look[1]));
      g.pos.copy(eye);
      g.target.copy(eye).add(look.sub(eye).normalize().multiplyScalar(0.05));
    } else {
      const narrow = size.width < 640;
      g.pos.set(0, narrow ? 15 : 11, narrow ? 8 : 6.2);
      g.target.set(0, 0, 0.5);
    }
    g.moving = true;
  }, [room, X, Z, size.width]);

  useFrame((_, dt) => {
    const g = goal.current;
    const c = controls.current;
    if (!c) return;
    // Distance limits only apply once the camera has arrived, so the fly-in is never clamped.
    c.minDistance = g.moving ? 0 : room ? 0.01 : 6;
    c.maxDistance = g.moving ? Infinity : room ? 0.2 : 22;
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
      maxPolarAngle={inside ? Math.PI * 0.75 : Math.PI * 0.42}
      minPolarAngle={inside ? Math.PI * 0.35 : 0}
      rotateSpeed={inside ? -0.4 : 0.6}
      onStart={() => (goal.current.moving = false)}
    />
  );
}

export default function ApartmentModel({ layout, room, onReady }: { layout: Layout; room: Room | null; onReady?: () => void }) {
  const { X, Z } = useCoords(layout);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 50, near: 0.05, far: 200, position: [0, 20, 14] }}
      onCreated={() => onReady?.()}
    >
      <color attach="background" args={["#121315"]} />
      <ambientLight intensity={0.5} />
      <hemisphereLight args={["#ffe9cf", "#3b3128", 0.55]} />
      <directionalLight
        position={[-6, 12, 9]}
        intensity={2}
        color="#ffd6a3"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-bias={-0.0005}
      />
      <group>
        <Floors layout={layout} />
        {layout.walls.map((w, i) => (
          <WallMesh key={i} wall={w} X={X} Z={Z} />
        ))}
        {layout.furniture.map((it, i) => (
          <Piece key={i} it={it} X={X} Z={Z} />
        ))}
        {/* evening sky glow beyond the windows */}
        <mesh material={M.sky} position={[0, 2, layout.depth / 2 + 25]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[80, 30]} />
        </mesh>
        <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[layout.width + 1.2, layout.depth + 1.2]} />
          <meshStandardMaterial color="#0d0d0e" />
        </mesh>
      </group>
      <ContactShadows position={[0, -0.03, 0]} opacity={0.5} scale={20} blur={2.5} far={4} />
      <CameraDirector layout={layout} room={room} />
    </Canvas>
  );
}
