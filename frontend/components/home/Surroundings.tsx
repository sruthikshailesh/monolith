"use client";

import { Clone, RoundedBox, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo } from "react";
import * as THREE from "three";
import { boxGeo } from "@/components/three/shared";
import { pbr } from "@/components/three/textures";
import type { TimeOfDay } from "./BuildingScene";

// The neighbourhood around Monolith: a tree-lined avenue in front, a pocket park, and a ring of
// neighbouring towers set back far enough that the orbiting camera never passes through them.

const ROAD_Z0 = 19;
const ROAD_Z1 = 27;

type Tower = { x: number; z: number; w: number; d: number; h: number; tone: string; style: "glass" | "frame" | "stone" };

const TOWERS: Tower[] = [
  { x: -42, z: -24, w: 14, d: 14, h: 17, tone: "#d8d2c6", style: "stone" },
  { x: 41, z: -20, w: 14, d: 12, h: 21, tone: "#cfc8bc", style: "frame" },
  { x: -40, z: -54, w: 18, d: 16, h: 54, tone: "#9aa3ab", style: "glass" },
  { x: -12, z: -64, w: 22, d: 14, h: 40, tone: "#c9c1b4", style: "frame" },
  { x: 18, z: -58, w: 16, d: 16, h: 70, tone: "#8d98a2", style: "glass" },
  { x: 48, z: -48, w: 14, d: 18, h: 34, tone: "#d6d0c4", style: "stone" },
  { x: -74, z: -30, w: 16, d: 20, h: 30, tone: "#bfb7aa", style: "stone" },
  { x: -98, z: 12, w: 20, d: 18, h: 48, tone: "#8d969e", style: "glass" },
  { x: 98, z: -10, w: 18, d: 22, h: 54, tone: "#a8a198", style: "frame" },
  { x: 76, z: -82, w: 24, d: 18, h: 86, tone: "#7d8892", style: "glass" },
  { x: -70, z: -90, w: 26, d: 20, h: 64, tone: "#b5aea2", style: "frame" },
  { x: 6, z: -106, w: 30, d: 20, h: 96, tone: "#86919b", style: "glass" },
  { x: 108, z: 44, w: 20, d: 20, h: 40, tone: "#c4bdb0", style: "stone" },
  { x: -110, z: 56, w: 22, d: 18, h: 34, tone: "#b9b2a6", style: "frame" },
];

function useMaterials() {
  return useMemo(() => {
    const facade = pbr("facadeGlass", 1, 1);
    const facadeLit = pbr("facadeLit", 1, 1);
    return {
      grass: new THREE.MeshStandardMaterial({ ...pbr("grass", 90, 90), roughness: 1, color: "#8fae6c" }),
      asphalt: new THREE.MeshStandardMaterial({ ...pbr("asphalt", 40, 2), roughness: 0.95, color: "#8a8a8a" }),
      paving: new THREE.MeshStandardMaterial({ ...pbr("paving", 1, 1), roughness: 0.9 }),
      curb: new THREE.MeshStandardMaterial({ ...pbr("concrete", 1, 1), color: "#bdbab4", roughness: 0.9 }),
      paint: new THREE.MeshStandardMaterial({ color: "#e9e6dc", roughness: 0.8 }),
      slab: new THREE.MeshStandardMaterial({ ...pbr("concrete", 1, 1), color: "#d0ccc4", roughness: 0.95 }),
      mullion: new THREE.MeshStandardMaterial({ color: "#2a2d31", roughness: 0.4, metalness: 0.6 }),
      // Window grids: the same texture drives the emissive map, so lit windows glow at dusk and night.
      windows: (tone: string) =>
        new THREE.MeshStandardMaterial({
          map: facade.map,
          roughnessMap: facade.roughnessMap,
          emissiveMap: facadeLit.map,
          emissive: "#ffffff",
          emissiveIntensity: 0,
          color: tone,
          roughness: 1,
          metalness: 0.35,
          envMapIntensity: 1.4,
        }),
      lampHead: new THREE.MeshStandardMaterial({ color: "#1c1c1c", emissive: "#ffd9a0", emissiveIntensity: 0, toneMapped: false }),
      car: ["#1d2024", "#c9ccd0", "#4a4f57", "#7b1f24", "#e8e8e6", "#243a52"].map(
        (c) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.6, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }),
      ),
      carGlass: new THREE.MeshStandardMaterial({ color: "#0e1216", roughness: 0.05, metalness: 0.8 }),
      tyre: new THREE.MeshStandardMaterial({ color: "#111", roughness: 0.9 }),
      tail: new THREE.MeshStandardMaterial({ color: "#300", emissive: "#ff2a1a", emissiveIntensity: 0, toneMapped: false }),
      head: new THREE.MeshStandardMaterial({ color: "#333", emissive: "#fff4dc", emissiveIntensity: 0, toneMapped: false }),
    };
  }, []);
}
type Mats = ReturnType<typeof useMaterials>;

function tiled(mat: THREE.MeshStandardMaterial, rx: number, ry: number) {
  const m = mat.clone();
  for (const k of ["map", "normalMap", "roughnessMap"] as const) {
    const t = mat[k];
    if (t) {
      m[k] = t.clone();
      m[k]!.repeat.set(rx, ry);
    }
  }
  return m;
}

function TowerBlock({ t, mats, windows }: { t: Tower; mats: Mats; windows: THREE.MeshStandardMaterial }) {
  const floors = Math.floor(t.h / 3.4);
  const mat = useMemo(() => {
    const m = windows.clone();
    const rx = Math.max(1, Math.round(t.w / 8));
    for (const k of ["map", "roughnessMap", "emissiveMap"] as const) {
      m[k] = windows[k]!.clone();
      m[k]!.repeat.set(rx, floors / 8);
    }
    return m;
  }, [windows, t.w, floors]);
  const band = t.style === "glass" ? 0.25 : t.style === "frame" ? 0.6 : 1.1;
  return (
    <group position={[t.x, 0, t.z]}>
      <mesh geometry={boxGeo(t.w - 0.6, t.h, t.d - 0.6, 4)} material={mat} position={[0, t.h / 2, 0]} castShadow receiveShadow />
      {/* floor slab bands */}
      {Array.from({ length: floors + 1 }, (_, i) => (
        <mesh
          key={i}
          geometry={boxGeo(t.w, band, t.d, 4)}
          material={mats.slab}
          position={[0, Math.min(i * 3.4, t.h) + band / 2 - (i === 0 ? 0 : band), 0]}
          receiveShadow
        />
      ))}
      {/* vertical fins / pilasters */}
      {t.style !== "glass" &&
        Array.from({ length: Math.round(t.w / 3) + 1 }, (_, i) => {
          const x = -t.w / 2 + (i * t.w) / Math.round(t.w / 3);
          return (
            <group key={i}>
              <mesh geometry={boxGeo(t.style === "stone" ? 0.9 : 0.35, t.h, 0.5, 4)} material={mats.slab} position={[x, t.h / 2, t.d / 2]} />
              <mesh geometry={boxGeo(t.style === "stone" ? 0.9 : 0.35, t.h, 0.5, 4)} material={mats.slab} position={[x, t.h / 2, -t.d / 2]} />
            </group>
          );
        })}
      {/* crown + rooftop plant */}
      <mesh geometry={boxGeo(t.w + 0.4, 1.4, t.d + 0.4, 4)} material={mats.slab} position={[0, t.h + 0.7, 0]} castShadow />
      <mesh geometry={boxGeo(t.w * 0.35, 3, t.d * 0.3, 4)} material={mats.slab} position={[t.w * 0.15, t.h + 2.5, -t.d * 0.1]} castShadow />
      {/* ground-floor retail glazing */}
      <mesh geometry={boxGeo(t.w - 1.2, 4, t.d - 1.2, 4)} material={mats.mullion} position={[0, 2, 0]} />
    </group>
  );
}

function Car({ x, z, rot, color, mats }: { x: number; z: number; rot: number; color: number; mats: Mats }) {
  const body = mats.car[color % mats.car.length];
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      <RoundedBox args={[4.6, 0.7, 1.86]} radius={0.22} smoothness={3} material={body} position={[0, 0.66, 0]} castShadow receiveShadow />
      <RoundedBox args={[2.6, 0.62, 1.7]} radius={0.28} smoothness={3} material={mats.carGlass} position={[-0.3, 1.15, 0]} castShadow />
      <RoundedBox args={[2.1, 0.08, 1.56]} radius={0.04} smoothness={2} material={body} position={[-0.35, 1.45, 0]} />
      {[
        [1.45, 0.84],
        [1.45, -0.84],
        [-1.45, 0.84],
        [-1.45, -0.84],
      ].map(([wx, wz]) => (
        <group key={`${wx}${wz}`} position={[wx, 0.35, wz]}>
          <mesh material={mats.tyre} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.35, 0.35, 0.24, 20]} />
          </mesh>
          <mesh material={mats.mullion} position={[0, 0, Math.sign(wz) * 0.125]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 0.01, 16]} />
          </mesh>
        </group>
      ))}
      <mesh geometry={boxGeo(0.04, 0.1, 1.5, 1)} material={mats.head} position={[2.3, 0.82, 0]} />
      <mesh geometry={boxGeo(0.04, 0.08, 1.6, 1)} material={mats.tail} position={[-2.3, 0.86, 0]} />
    </group>
  );
}

function Models({ glow }: { glow: number }) {
  const tree = useGLTF("/models/tree_small_02.glb");
  const lamp = useGLTF("/models/street_lamp_01.glb");
  const shrub = useGLTF("/models/shrub_02.glb");
  useEffect(() => {
    for (const s of [tree.scene, lamp.scene, shrub.scene])
      s.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
  }, [tree.scene, lamp.scene, shrub.scene]);

  const trees = useMemo(() => {
    const pts: [number, number, number, number][] = [];
    for (let x = -66; x <= 66; x += 13) {
      if (Math.abs(x) < 9) continue;
      pts.push([x, 15.6, 1.25 + ((x * 7) % 5) * 0.06, x]);
      pts.push([x + 6, 30.4, 1.15 + ((x * 3) % 4) * 0.07, x * 2]);
    }
    // pocket park west of the building and garden behind it
    pts.push([-24, 4, 1.5, 1], [-28, -6, 1.3, 2], [-20, -14, 1.4, 3], [24, -14, 1.35, 4], [27, 6, 1.45, 5], [-2, -20, 1.3, 6], [12, -22, 1.2, 7]);
    return pts;
  }, []);

  const lamps = useMemo(() => {
    const pts: number[] = [];
    for (let x = -60; x <= 60; x += 20) pts.push(x);
    return pts;
  }, []);

  useEffect(() => {
    lamp.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && /glass/i.test(m.name)) {
        m.emissive.set("#ffd9a0");
        m.emissiveIntensity = glow > 0.5 ? 4 : 0;
        m.toneMapped = glow <= 0.5;
      }
    });
  }, [lamp.scene, glow]);

  return (
    <>
      {trees.map(([x, z, s, r], i) => (
        <Clone key={`t${i}`} object={tree.scene} position={[x, 0, z]} scale={s} rotation={[0, r, 0]} />
      ))}
      {lamps.map((x) => (
        <group key={`l${x}`}>
          <Clone object={lamp.scene} position={[x + 3, 0, ROAD_Z0 - 0.7]} rotation={[0, Math.PI / 2, 0]} />
          <Clone object={lamp.scene} position={[x - 7, 0, ROAD_Z1 + 0.7]} rotation={[0, -Math.PI / 2, 0]} />
        </group>
      ))}
      {[-16, -13.5, -11, 11, 13.5, 16].map((x, i) => (
        <Clone key={`s${i}`} object={shrub.scene} position={[x, 0, 13.6]} scale={0.8} rotation={[0, i, 0]} />
      ))}
    </>
  );
}

export default function Surroundings({ time }: { time: TimeOfDay }) {
  const mats = useMaterials();
  const glow = time === "night" ? 1 : time === "sunset" ? 0.55 : 0;
  const windowMats = useMemo(() => TOWERS.map((t) => mats.windows(t.tone)), [mats]);
  const road = useMemo(() => tiled(mats.asphalt, 50, 2), [mats]);
  const walk = useMemo(() => tiled(mats.paving, 70, 3), [mats]);

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-2.5 * dt);
    for (const m of windowMats) m.emissiveIntensity += ((glow ? 0.9 + glow * 0.6 : 0) - m.emissiveIntensity) * k;
    mats.lampHead.emissiveIntensity += ((glow > 0.5 ? 4 : 0) - mats.lampHead.emissiveIntensity) * k;
    mats.tail.emissiveIntensity += ((glow ? 3 : 0.4) - mats.tail.emissiveIntensity) * k;
    mats.head.emissiveIntensity += ((glow ? 4 : 0.2) - mats.head.emissiveIntensity) * k;
  });

  return (
    <group>
      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} material={mats.grass} receiveShadow>
        <planeGeometry args={[600, 600]} />
      </mesh>
      {/* avenue */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, (ROAD_Z0 + ROAD_Z1) / 2]} material={road} receiveShadow>
        <planeGeometry args={[400, ROAD_Z1 - ROAD_Z0]} />
      </mesh>
      {Array.from({ length: 40 }, (_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-195 + i * 10, 0.02, (ROAD_Z0 + ROAD_Z1) / 2]} material={mats.paint}>
          <planeGeometry args={[3, 0.15]} />
        </mesh>
      ))}
      {[ROAD_Z0 + 0.35, ROAD_Z1 - 0.35].map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, z]} material={mats.paint}>
          <planeGeometry args={[400, 0.12]} />
        </mesh>
      ))}
      {/* zebra crossing at the entrance */}
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={`z${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[-3.5 + i * 1, 0.025, (ROAD_Z0 + ROAD_Z1) / 2]} material={mats.paint}>
          <planeGeometry args={[0.55, ROAD_Z1 - ROAD_Z0 - 1.4]} />
        </mesh>
      ))}
      {/* sidewalks with curbs */}
      <mesh geometry={boxGeo(400, 0.16, ROAD_Z0 - 13.2, 3)} material={walk} position={[0, 0.08, (ROAD_Z0 + 13.2) / 2]} receiveShadow />
      <mesh geometry={boxGeo(400, 0.16, 5, 3)} material={walk} position={[0, 0.08, ROAD_Z1 + 2.5]} receiveShadow />
      {[ROAD_Z0 - 0.1, ROAD_Z1 + 0.1].map((z) => (
        <mesh key={`c${z}`} geometry={boxGeo(400, 0.2, 0.22, 2)} material={mats.curb} position={[0, 0.1, z]} receiveShadow />
      ))}
      {/* site paths around the podium */}
      <mesh geometry={boxGeo(36, 0.06, 30, 3)} material={walk} position={[0, 0.03, 0]} receiveShadow />

      {/* traffic */}
      <Car x={-30} z={21} rot={0} color={0} mats={mats} />
      <Car x={-9} z={21.2} rot={0} color={1} mats={mats} />
      <Car x={26} z={24.8} rot={Math.PI} color={2} mats={mats} />
      <Car x={48} z={21} rot={0} color={3} mats={mats} />
      <Car x={-52} z={24.8} rot={Math.PI} color={4} mats={mats} />
      <Car x={8} z={24.8} rot={Math.PI} color={5} mats={mats} />

      {TOWERS.map((t, i) => (
        <TowerBlock key={i} t={t} mats={mats} windows={windowMats[i]} />
      ))}

      <Suspense fallback={null}>
        <Models glow={glow} />
      </Suspense>
    </group>
  );
}

useGLTF.preload("/models/tree_small_02.glb");
useGLTF.preload("/models/street_lamp_01.glb");
useGLTF.preload("/models/shrub_02.glb");
