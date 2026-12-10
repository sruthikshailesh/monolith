import * as THREE from "three";

// Procedural textures drawn on a canvas, so the site ships no image assets.

function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

let woodCanvas: HTMLCanvasElement | null = null;
let marbleCanvas: HTMLCanvasElement | null = null;

function makeWood() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const r = rand(7);
  const planks = 6;
  const pw = c.width / planks;
  for (let i = 0; i < planks; i++) {
    let y = -r() * 300;
    while (y < c.height) {
      const len = 260 + r() * 260;
      const tone = 150 + r() * 40;
      g.fillStyle = `rgb(${tone + 25}, ${tone - 20}, ${tone - 70})`;
      g.fillRect(i * pw, y, pw, len);
      // grain
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = `rgba(80, 50, 25, ${0.06 + r() * 0.08})`;
        g.lineWidth = 1 + r() * 1.5;
        const gx = i * pw + r() * pw;
        g.beginPath();
        g.moveTo(gx, y);
        g.bezierCurveTo(gx + r() * 6 - 3, y + len / 3, gx + r() * 6 - 3, y + (2 * len) / 3, gx + r() * 4 - 2, y + len);
        g.stroke();
      }
      g.fillStyle = "rgba(40, 25, 12, 0.55)";
      g.fillRect(i * pw, y + len - 1.5, pw, 1.5);
      y += len;
    }
    g.fillStyle = "rgba(40, 25, 12, 0.6)";
    g.fillRect(i * pw, 0, 1.5, c.height);
  }
  return c;
}

function makeMarble() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const r = rand(11);
  g.fillStyle = "#ebe7e1";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(120, 115, 110, ${0.08 + r() * 0.2})`;
    g.lineWidth = 0.6 + r() * 1.6;
    g.beginPath();
    let x = r() * 512;
    let y = r() * 512;
    g.moveTo(x, y);
    for (let k = 0; k < 8; k++) {
      x += r() * 120 - 30;
      y += r() * 120 - 60;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // tile joints
  g.strokeStyle = "rgba(160,155,150,0.6)";
  g.lineWidth = 2;
  g.strokeRect(0, 0, 512, 512);
  return c;
}

export function woodTexture(w: number, h: number) {
  woodCanvas ??= makeWood();
  const t = new THREE.CanvasTexture(woodCanvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(w / 1.4, h / 2.4);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function marbleTexture(w: number, h: number) {
  marbleCanvas ??= makeMarble();
  const t = new THREE.CanvasTexture(marbleCanvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(w / 1.2, h / 1.2);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
