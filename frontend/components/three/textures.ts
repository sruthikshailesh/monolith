import * as THREE from "three";

// PBR texture sets (colour + normal + roughness).
// Most surfaces use scanned CC0 textures from Poly Haven (public/textures, 1k WebP). The rest
// (marble veining, wood slats, fabrics, lit window grids) are drawn procedurally on canvases.

export type TexKind =
  | "oak"
  | "oakLight"
  | "herringbone"
  | "travertine"
  | "walnut"
  | "woodSlat"
  | "marble"
  | "tile"
  | "concrete"
  | "plaster"
  | "fabric"
  | "fabricDark"
  | "rug"
  | "asphalt"
  | "paving"
  | "grass"
  | "facadeGlass"
  | "facadeLit"
  | "interior"
  | "deck";

type Set = { map: HTMLCanvasElement; normal: HTMLCanvasElement; rough: HTMLCanvasElement };

function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function canvas(size: number, h = size) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = h;
  return [c, c.getContext("2d", { willReadFrequently: true })!] as const;
}

/** Smooth value noise, tileable over the canvas size. */
function noiseField(size: number, cells: number, r: () => number) {
  const grid = Array.from({ length: cells * cells }, () => r());
  const at = (x: number, y: number) => grid[(((y % cells) + cells) % cells) * cells + (((x % cells) + cells) % cells)];
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells;
      const fy = (y / size) * cells;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const tx = fx - x0;
      const ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx);
      const sy = ty * ty * (3 - 2 * ty);
      const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
      const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
      out[y * size + x] = a + (b - a) * sy;
    }
  return out;
}

function fbm(size: number, r: () => number, octaves: number[], weights: number[]) {
  const out = new Float32Array(size * size);
  octaves.forEach((c, i) => {
    const n = noiseField(size, Math.min(c, size), r);
    for (let k = 0; k < out.length; k++) out[k] += n[k] * weights[i];
  });
  return out;
}

/** Builds a tangent-space normal map from a height field with a Sobel filter. */
function normalFrom(height: Float32Array, size: number, strength: number) {
  const [c, g] = canvas(size);
  const img = g.createImageData(size, size);
  const h = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx =
        (h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1) - h(x - 1, y - 1) - 2 * h(x - 1, y) - h(x - 1, y + 1)) * strength;
      const dy =
        (h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1) - h(x - 1, y - 1) - 2 * h(x, y - 1) - h(x + 1, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / len) * 255;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  return c;
}

function fieldCanvas(size: number, f: (i: number, x: number, y: number) => [number, number, number]) {
  const [c, g] = canvas(size);
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const [r, gg, b] = f(i, x, y);
      img.data[i * 4] = r;
      img.data[i * 4 + 1] = gg;
      img.data[i * 4 + 2] = b;
      img.data[i * 4 + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  return c;
}

const clamp = (v: number) => Math.max(0, Math.min(255, v));
const flat = (v: number) => fieldCanvas(8, () => [v, v, v]);
const flatNormal = () => fieldCanvas(8, () => [128, 128, 255]);

function planks(opts: {
  size: number;
  planks: number;
  base: [number, number, number];
  spread: number;
  seed: number;
  gap?: number;
  ends?: boolean;
}): Set {
  const { size, base, spread, seed } = opts;
  const r = rng(seed);
  const grain = fbm(size, r, [2, 48, 160], [0.45, 0.35, 0.2]);
  const fine = noiseField(size, 256, r);
  const pw = size / opts.planks;
  const tones: number[] = [];
  const breaks: number[][] = [];
  for (let p = 0; p < opts.planks; p++) {
    tones.push((r() - 0.5) * spread);
    breaks.push(opts.ends === false ? [] : [r() * size, (r() * size + size / 2) % size]);
  }
  const gap = opts.gap ?? 1.5;
  const height = new Float32Array(size * size);
  const map = fieldCanvas(size, (i, x, y) => {
    const p = Math.floor(x / pw);
    const local = x - p * pw;
    const seam = local < gap || breaks[p].some((b) => Math.abs(y - b) < 1.2);
    const wave = Math.sin((local / pw) * 7 + grain[i] * 22 + p * 3.1) * 0.5 + 0.5;
    const knot = Math.pow(wave, 12);
    const t = tones[p] + (grain[i] - 0.5) * 34 + (wave - 0.5) * 14 - knot * 22 + (fine[i] - 0.5) * 8;
    height[i] = seam ? 0 : 0.6 + wave * 0.12 + fine[i] * 0.08;
    if (seam) return [base[0] * 0.4, base[1] * 0.4, base[2] * 0.4];
    return [clamp(base[0] + t), clamp(base[1] + t * 0.82), clamp(base[2] + t * 0.62)];
  });
  const rough = fieldCanvas(size, (i) => {
    const v = 135 + (grain[i] - 0.5) * 50 + (height[i] === 0 ? 90 : 0);
    return [v, v, v];
  });
  return { map, normal: normalFrom(height, size, 2), rough };
}

function makeSet(kind: TexKind): Set {
  switch (kind) {
    case "deck":
    case "oak":
      return planks({ size: 1024, planks: 6, base: [170, 124, 80], spread: 24, seed: 7 });
    case "oakLight":
      return planks({ size: 1024, planks: 6, base: [205, 170, 128], spread: 18, seed: 9 });
    case "herringbone": {
      // Herringbone parquet built from rotated plank strips of the oak texture.
      const size = 1024;
      const src = planks({ size: 512, planks: 4, base: [150, 104, 64], spread: 26, seed: 15 });
      const [c, g] = canvas(size);
      const [, hg] = canvas(size);
      const [rc, rg] = canvas(size);
      rg.fillStyle = "#7a7a7a";
      rg.fillRect(0, 0, size, size);
      hg.fillStyle = "#999";
      hg.fillRect(0, 0, size, size);
      const pl = 256; // plank length in px
      const pw = 64; // plank width in px
      const r = rng(3);
      for (let row = -2; row < size / pw + 4; row++)
        for (let col = -2; col < size / pl + 3; col++)
          for (const dir of [1, -1]) {
            g.save();
            const x = col * pl + (dir === 1 ? 0 : pw) + row * pw;
            const y = row * pw;
            g.translate(((x % size) + size) % size, y);
            g.rotate((dir * Math.PI) / 4);
            const sx = Math.floor(r() * (512 - pl));
            const sy = Math.floor(r() * 4) * 128;
            for (const [ox, oy] of [[0, 0], [-size, 0], [size, 0]]) {
              g.drawImage(src.map, sy, sx, pw, pl, ox, oy, pw, pl);
            }
            g.strokeStyle = "rgba(40,24,12,0.7)";
            g.lineWidth = 2;
            g.strokeRect(0, 0, pw, pl);
            g.restore();
            hg.save();
            hg.translate(((x % size) + size) % size, y);
            hg.rotate((dir * Math.PI) / 4);
            hg.strokeStyle = "#000";
            hg.lineWidth = 3;
            hg.strokeRect(0, 0, pw, pl);
            hg.restore();
          }
      const hd = hg.getImageData(0, 0, size, size).data;
      const height = new Float32Array(size * size);
      for (let i = 0; i < height.length; i++) height[i] = hd[i * 4] / 255;
      return { map: c, normal: normalFrom(height, size, 1.5), rough: rc };
    }
    case "travertine": {
      const size = 1024;
      const r = rng(43);
      const n = fbm(size, r, [2, 8, 32, 128], [0.4, 0.3, 0.2, 0.1]);
      const pores = noiseField(size, 400, r);
      const height = new Float32Array(size * size);
      const map = fieldCanvas(size, (i, x, y) => {
        const band = Math.sin(y * 0.03 + n[i] * 14) * 0.5 + 0.5;
        const joint = x % 512 < 2 || y % 512 < 2;
        const pore = pores[i] > 0.9;
        height[i] = joint ? 0 : pore ? 0.5 : 1;
        if (joint) return [170, 160, 146];
        const v = 214 + (band - 0.5) * 16 + (n[i] - 0.5) * 18 - (pore ? 22 : 0);
        return [clamp(v + 6), clamp(v - 2), clamp(v - 18)];
      });
      const rough = fieldCanvas(size, (i) => (height[i] < 1 ? [200, 200, 200] : [70, 70, 70]));
      return { map, normal: normalFrom(height, size, 1.8), rough };
    }
    case "walnut":
      return planks({ size: 512, planks: 3, base: [92, 62, 42], spread: 12, seed: 3, gap: 0, ends: false });
    case "woodSlat":
      return planks({ size: 512, planks: 1, base: [150, 96, 56], spread: 8, seed: 21, gap: 0, ends: false });
    case "marble":
    case "tile": {
      const size = 1024;
      const r = rng(kind === "tile" ? 5 : 11);
      const n = fbm(size, r, [3, 6, 12, 48], [0.45, 0.3, 0.15, 0.1]);
      const n2 = fbm(size, r, [5, 10, 40], [0.5, 0.3, 0.2]);
      const height = new Float32Array(size * size);
      const tiles = kind === "tile" ? 4 : 1;
      const ts = size / tiles;
      const map = fieldCanvas(size, (i, x, y) => {
        const vein = Math.abs(Math.sin((x * 0.004 + y * 0.009 + n[i] * 9) * Math.PI));
        const vein2 = Math.abs(Math.sin((x * 0.011 - y * 0.003 + n2[i] * 12) * Math.PI));
        const v = Math.pow(1 - vein, 18) * 110 + Math.pow(1 - vein2, 40) * 70;
        const joint = tiles > 1 && (x % ts < 2 || y % ts < 2);
        height[i] = joint ? 0 : 1;
        if (joint) return [178, 174, 168];
        const b = 238 - v * 0.8 + (n2[i] - 0.5) * 10;
        return [clamp(b), clamp(b - 2), clamp(b - 5)];
      });
      const rough = fieldCanvas(size, (i) => (height[i] === 0 ? [210, 210, 210] : [34, 34, 34]));
      return { map, normal: normalFrom(height, size, 1.5), rough };
    }
    case "concrete": {
      const size = 1024;
      const r = rng(13);
      const n = fbm(size, r, [4, 16, 64, 256], [0.35, 0.3, 0.2, 0.15]);
      const pores = noiseField(size, 512, r);
      const height = new Float32Array(size * size);
      const map = fieldCanvas(size, (i, x, y) => {
        // board-formed bands with tie holes, like architectural concrete
        const band = y % 128 < 2 ? -16 : 0;
        const tie = (x % 256 - 128) ** 2 + (y % 128 - 64) ** 2 < 30 ? -38 : 0;
        const pore = pores[i] > 0.93 ? -22 : 0;
        const v = 170 + (n[i] - 0.5) * 46 + band + tie + pore;
        height[i] = n[i] * 0.6 + (pore ? -0.3 : 0) + (band ? -0.4 : 0) + (tie ? -0.6 : 0);
        return [clamp(v), clamp(v - 3), clamp(v - 8)];
      });
      const rough = fieldCanvas(size, (i) => {
        const v = 215 + (n[i] - 0.5) * 40;
        return [v, v, v];
      });
      return { map, normal: normalFrom(height, size, 3), rough };
    }
    case "plaster": {
      const size = 512;
      const r = rng(17);
      const n = fbm(size, r, [8, 32, 128], [0.5, 0.3, 0.2]);
      const map = fieldCanvas(size, (i) => {
        const v = 232 + (n[i] - 0.5) * 8;
        return [clamp(v), clamp(v - 4), clamp(v - 11)];
      });
      return { map, normal: normalFrom(n, size, 0.8), rough: flat(235) };
    }
    case "fabric":
    case "fabricDark":
    case "rug": {
      const size = 512;
      const r = rng(kind === "rug" ? 23 : 19);
      const n = fbm(size, r, [8, 32, 128], [0.4, 0.35, 0.25]);
      const weave = kind === "rug" ? 3 : 4;
      const base = kind === "fabric" ? 156 : kind === "rug" ? 86 : 62;
      const height = new Float32Array(size * size);
      const map = fieldCanvas(size, (i, x, y) => {
        const w = Math.sin((x / weave) * Math.PI) * Math.sin((y / weave) * Math.PI) * 0.5 + 0.5;
        height[i] = w * 0.6 + n[i] * 0.4;
        const v = base + (w - 0.5) * 16 + (n[i] - 0.5) * 20;
        return [clamp(v), clamp(v - 1), clamp(v - 3)];
      });
      return { map, normal: normalFrom(height, size, 1.4), rough: flat(245) };
    }
    case "asphalt": {
      const size = 512;
      const r = rng(29);
      const n = fbm(size, r, [8, 64, 256], [0.3, 0.3, 0.4]);
      const map = fieldCanvas(size, (i) => {
        const v = 56 + (n[i] - 0.5) * 30;
        return [clamp(v), clamp(v), clamp(v + 2)];
      });
      const rough = fieldCanvas(size, (i) => {
        const v = 200 + n[i] * 40;
        return [v, v, v];
      });
      return { map, normal: normalFrom(n, size, 2.5), rough };
    }
    case "paving": {
      const size = 512;
      const r = rng(31);
      const n = fbm(size, r, [8, 32, 128], [0.4, 0.3, 0.3]);
      const height = new Float32Array(size * size);
      const map = fieldCanvas(size, (i, x, y) => {
        const row = Math.floor(y / 64);
        const joint = y % 64 < 2 || (x + (row % 2) * 64) % 128 < 2;
        height[i] = joint ? 0 : 0.8 + n[i] * 0.2;
        const v = joint ? 95 : 152 + (n[i] - 0.5) * 24;
        return [clamp(v), clamp(v - 4), clamp(v - 10)];
      });
      return { map, normal: normalFrom(height, size, 2), rough: flat(220) };
    }
    case "grass": {
      const size = 512;
      const r = rng(37);
      const n = fbm(size, r, [4, 16, 64, 256], [0.3, 0.25, 0.25, 0.2]);
      const map = fieldCanvas(size, (i) => [clamp(60 + (n[i] - 0.5) * 40), clamp(90 + (n[i] - 0.5) * 50), clamp(44 + (n[i] - 0.5) * 20)]);
      return { map, normal: normalFrom(n, size, 3), rough: flat(240) };
    }
    case "facadeGlass":
    case "facadeLit": {
      // Window grid for the neighbouring towers. "facadeGlass" is the daytime look (tinted glass with
      // sky reflections between spandrels); "facadeLit" is its emissive twin with some rooms lit.
      const size = 512;
      const r = rng(41);
      const [c, g] = canvas(size);
      const [rc, rg] = canvas(size);
      const lit = kind === "facadeLit";
      g.fillStyle = lit ? "#000" : "#6b6e72";
      g.fillRect(0, 0, size, size);
      rg.fillStyle = "rgb(200,200,200)";
      rg.fillRect(0, 0, size, size);
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const X = x * 64 + 3;
          const Y = y * 64 + 12;
          if (lit) {
            if (r() < 0.34) {
              g.fillStyle = `hsl(${30 + r() * 12}, ${50 + r() * 25}%, ${45 + r() * 20}%)`;
              g.fillRect(X, Y, 58, 48);
            } else r();
          } else {
            const grad = g.createLinearGradient(0, Y, 0, Y + 48);
            const l = 24 + r() * 12;
            grad.addColorStop(0, `hsl(205, 22%, ${l + 14}%)`);
            grad.addColorStop(1, `hsl(210, 18%, ${l}%)`);
            g.fillStyle = grad;
            g.fillRect(X, Y, 58, 48);
            g.fillStyle = "rgba(30,32,36,0.9)";
            g.fillRect(X + 28, Y, 2, 48);
            rg.fillStyle = "rgb(18,18,18)";
            rg.fillRect(X, Y, 58, 48);
          }
        }
      return { map: c, normal: flatNormal(), rough: rc };
    }
    case "interior": {
      // A lit room seen through glass: bright ceiling cove, warm walls, darker floor and a few silhouettes.
      const size = 256;
      const [c, g] = canvas(size);
      const grad = g.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0, "#fff1d8");
      grad.addColorStop(0.08, "#ffd39c");
      grad.addColorStop(0.55, "#c98a52");
      grad.addColorStop(1, "#3a2516");
      g.fillStyle = grad;
      g.fillRect(0, 0, size, size);
      g.fillStyle = "rgba(30,18,10,0.55)";
      g.fillRect(20, 170, 90, 40); // sofa
      g.fillRect(150, 140, 6, 80); // lamp stem
      g.fillRect(180, 150, 50, 70); // shelf
      g.fillStyle = "rgba(255,240,210,0.9)";
      g.beginPath();
      g.arc(153, 135, 10, 0, Math.PI * 2);
      g.fill();
      return { map: c, normal: flatNormal(), rough: flat(128) };
    }
  }
}

const cache = new Map<TexKind, Set>();

/** Poly Haven scans (CC0) used for these kinds; see README "Assets & credits". */
const PHOTO: Partial<Record<TexKind, string>> = {
  oakLight: "laminate_floor_02",
  oak: "rectangular_parquet",
  walnut: "wood_floor",
  herringbone: "herringbone_parquet",
  travertine: "marble_01",
  tile: "long_white_tiles",
  concrete: "concrete_slab_wall",
  plaster: "white_plaster_02",
  asphalt: "asphalt_02",
  paving: "large_floor_tiles_02",
  grass: "leafy_grass",
  deck: "wood_floor_deck",
};

const photoCache = new Map<string, THREE.Texture>();
function photo(file: string, srgb: boolean) {
  let t = photoCache.get(file);
  if (!t) {
    t = new THREE.TextureLoader().load(`/textures/${file}.webp`);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    photoCache.set(file, t);
  }
  return t;
}

export type PBR = { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };

/** Colour, normal and roughness textures for a surface. `rx`/`ry` set how many times the texture repeats. */
export function pbr(kind: TexKind, rx = 1, ry = 1): PBR {
  const tune = (t: THREE.Texture) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 8;
    return t;
  };
  const ph = PHOTO[kind];
  if (ph && typeof document !== "undefined") {
    // Clones share the decoded image, so each repeat setting costs no extra download or GPU upload.
    return {
      map: tune(photo(`${ph}_diff`, true).clone()),
      normalMap: tune(photo(`${ph}_nor_gl`, false).clone()),
      roughnessMap: tune(photo(`${ph}_rough`, false).clone()),
    };
  }
  let set = cache.get(kind);
  if (!set) {
    set = makeSet(kind);
    cache.set(kind, set);
  }
  const mk = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = tune(new THREE.CanvasTexture(c));
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: mk(set.map, true), normalMap: mk(set.normal, false), roughnessMap: mk(set.rough, false) };
}
