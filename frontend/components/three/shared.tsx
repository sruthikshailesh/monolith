"use client";

import { Environment } from "@react-three/drei";
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { suspend } from "suspend-react";

// HDRIs from Poly Haven (CC0), packaged and self-hosted by @pmndrs/assets.
const HDRI = {
  city: () => import("@pmndrs/assets/hdri/city.exr"),
  sunset: () => import("@pmndrs/assets/hdri/sunset.exr"),
  night: () => import("@pmndrs/assets/hdri/night.exr"),
  apartment: () => import("@pmndrs/assets/hdri/apartment.exr"),
  dawn: () => import("@pmndrs/assets/hdri/dawn.exr"),
};
export type HdriName = keyof typeof HDRI;

export function Hdri({
  name,
  background = false,
  blur = 0,
  intensity = 1,
  backgroundIntensity = 1,
}: {
  name: HdriName;
  background?: boolean | "only";
  blur?: number;
  intensity?: number;
  backgroundIntensity?: number;
}) {
  const file = suspend(async () => (await HDRI[name]()).default, ["hdri", name]);
  return (
    <Environment
      files={file}
      background={background}
      backgroundBlurriness={blur}
      environmentIntensity={intensity}
      backgroundIntensity={backgroundIntensity}
    />
  );
}

/** Post-processing used by both 3D scenes: ambient occlusion, gentle bloom on lit windows, AgX tone mapping. */
export function PostFX({ ao = true, bloom = 0.6, aoRadius = 1.2, aoIntensity = 2.5 }: { ao?: boolean; bloom?: number; aoRadius?: number; aoIntensity?: number }) {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false} frameBufferType={THREE.HalfFloatType}>
      <>{ao && <N8AO aoRadius={aoRadius} intensity={aoIntensity} distanceFalloff={1} halfRes quality="medium" />}</>
      <Bloom mipmapBlur intensity={bloom} luminanceThreshold={0.85} luminanceSmoothing={0.2} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <Vignette darkness={0.45} offset={0.3} />
      <SMAA />
    </EffectComposer>
  );
}

const geoCache = new Map<string, THREE.BoxGeometry>();

/**
 * A box geometry of real size whose UVs are scaled so a texture repeats every `tile` metres on every
 * face, instead of stretching over it. Cached per size.
 */
export function boxGeo(w: number, h: number, d: number, tile = 2) {
  const key = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${tile}`;
  let g = geoCache.get(key);
  if (g) return g;
  g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // Face order: +x, -x, +y, -y, +z, -z (4 vertices each).
  const faces: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * faces[f][0]) / tile, (uv.getY(i) * faces[f][1]) / tile);
    }
  uv.needsUpdate = true;
  geoCache.set(key, g);
  return g;
}
