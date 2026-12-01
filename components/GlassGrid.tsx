"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Leva, folder, useControls } from "leva";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { projects, type Project } from "@/src/data/projects";

// Structure and constants follow docs/reference-analysis.md.

const P = projects.length;
const V = 2; // photo variants per project; neighbours of the same project alternate between them
const FACES = P * V;
const CELL_W = 1024;
const CELL_H = 768; // tiles are 4:3
const ATLAS_COLS = 4;
const ATLAS_ROWS = Math.ceil(FACES / ATLAS_COLS);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const lcm = (a: number, b: number) => (a * b) / gcd(a, b);
// the tile pattern repeats every P·V columns and every lcm(2, P, V) rows (rows alternate half-shifts)
const COL_PERIOD = P * V;
const ROW_PERIOD = lcm(lcm(2, P), V);
const FIELD_CELL = 16; // px per jelly-field node
const TILT = 0.07; // max camera yaw / pitch, radians (reference .05; a touch more so it reads)

// Tuned defaults (set by hand in the Leva panel). Both the sliders and the initial uniforms read these,
// so the first frame already matches what the panel shows.
const DEFAULTS = {
  waveIntensity: 3,
  waveSpeed: 0.4,
  jellyStiffness: 18,
  jellyDamping: 12,
  jellyDeform: 2.5,
  glassRefraction: 0.2,
  chromaticAberration: 0,
  ior: 3,
  faceReflection: 0,
  edgeReflection: 1,
  highlight: 2,
  tilt: 1,
};

/* ------------------------------------------------------------- tile faces */

/* ------------------------------------------------------ procedural covers */

// Photo-like stand-ins painted on canvas, used when a cover photo can't load (offline, CDN blocked).
// One scene per project theme; `seed` varies the composition between the two variants.
type Scene = "architecture" | "ceramics" | "interior" | "boxes" | "water";
const SCENES: Record<string, Scene> = {
  "dankook-hospital": "architecture",
  hanaram: "ceramics",
  modul: "interior",
  isadiday: "boxes",
  betterwater: "water",
};

function mulberry(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paintScene(g: CanvasRenderingContext2D, scene: Scene, seed: number, W: number, H: number) {
  const r = mulberry(seed * 9973 + 17);
  const lin = (y0: number, y1: number, stops: [number, string][]) => {
    const gr = g.createLinearGradient(0, y0, 0, y1);
    stops.forEach(([o, c]) => gr.addColorStop(o, c));
    return gr;
  };
  g.save();
  if (scene === "architecture") {
    g.fillStyle = lin(0, H * 0.6, [[0, "#8fb3d4"], [1, "#e6eef4"]]);
    g.fillRect(0, 0, W, H);
    const x0 = W * (0.12 + r() * 0.12), top = H * (0.18 + r() * 0.1);
    g.fillStyle = lin(top, H, [[0, "#9a5a45"], [1, "#5e3628"]]);
    g.fillRect(x0, top, W * 0.82, H);
    for (let y = top + 28; y < H * 0.86; y += 46)
      for (let x = x0 + 26; x < W; x += 58) {
        g.fillStyle = r() > 0.25 ? `rgba(196,222,240,${0.55 + r() * 0.3})` : "rgba(40,48,60,0.75)";
        g.fillRect(x, y, 34, 26);
      }
    g.fillStyle = "#2f3a2c";
    g.fillRect(0, H * 0.86, W, H);
    g.shadowBlur = 40;
    g.shadowColor = "rgba(30,50,20,0.6)";
    for (let i = 0; i < 9; i++) {
      g.fillStyle = `hsl(${88 + r() * 30}, ${40 + r() * 20}%, ${28 + r() * 18}%)`;
      g.beginPath();
      g.arc(r() * W * 0.5, H * (0.55 + r() * 0.3), 60 + r() * 90, 0, Math.PI * 2);
      g.fill();
    }
  } else if (scene === "ceramics") {
    g.fillStyle = lin(0, H, [[0, "#8a6a56"], [1, "#3e2b22"]]);
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 5; i++) {
      const cx = W * (0.15 + r() * 0.7), cy = H * (0.25 + r() * 0.5), rad = 90 + r() * 70;
      g.fillStyle = "rgba(20,10,6,0.35)";
      g.beginPath(); g.ellipse(cx + 18, cy + 22, rad, rad * 0.9, 0, 0, Math.PI * 2); g.fill();
      const gr = g.createRadialGradient(cx - rad * 0.3, cy - rad * 0.35, rad * 0.1, cx, cy, rad);
      const hue = r() > 0.5 ? 30 : 200;
      gr.addColorStop(0, `hsl(${hue}, 25%, 92%)`);
      gr.addColorStop(0.7, `hsl(${hue}, 18%, 72%)`);
      gr.addColorStop(1, `hsl(${hue}, 15%, 48%)`);
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(cx, cy, rad, rad * 0.9, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(60,40,30,0.25)";
      g.beginPath(); g.ellipse(cx, cy, rad * 0.62, rad * 0.55, 0, 0, Math.PI * 2); g.fill();
    }
  } else if (scene === "interior") {
    g.fillStyle = lin(0, H * 0.68, [[0, "#d9d2c6"], [1, "#b8ad9c"]]);
    g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(255,250,236,0.55)"; // window light on the wall
    g.beginPath();
    const wx = W * (0.5 + r() * 0.2);
    g.moveTo(wx, H * 0.1); g.lineTo(wx + 220, H * 0.1); g.lineTo(wx + 300, H * 0.6); g.lineTo(wx + 60, H * 0.6);
    g.fill();
    g.fillStyle = lin(H * 0.68, H, [[0, "#8a6748"], [1, "#5a412c"]]);
    g.fillRect(0, H * 0.68, W, H);
    for (let y = H * 0.7; y < H; y += 22) { g.fillStyle = "rgba(0,0,0,0.08)"; g.fillRect(0, y, W, 2); }
    const cx = W * (0.25 + r() * 0.2), sy = H * 0.58; // chair
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.beginPath(); g.ellipse(cx + 90, H * 0.86, 170, 26, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = r() > 0.5 ? "#c9a24a" : "#2d2b2a";
    g.fillRect(cx, sy - 190, 34, 210); g.fillRect(cx, sy, 200, 30);
    g.fillRect(cx + 6, sy + 30, 14, 160); g.fillRect(cx + 176, sy + 30, 14, 160);
  } else if (scene === "boxes") {
    g.fillStyle = lin(0, H, [[0, "#e7ddd0"], [1, "#a8957c"]]);
    g.fillRect(0, 0, W, H);
    let x = W * (0.12 + r() * 0.1);
    for (let i = 0; i < 4; i++) {
      const w = 180 + r() * 120, h = 130 + r() * 110, base = H * 0.88;
      const stack = 1 + Math.floor(r() * 2);
      for (let k = 0; k < stack; k++) {
        const y = base - h * (k + 1);
        g.fillStyle = "rgba(40,25,10,0.25)"; g.fillRect(x + 14, y + 14, w, h);
        g.fillStyle = lin(y, y + h, [[0, "#c79a68"], [1, "#9a7148"]]); g.fillRect(x, y, w, h);
        g.fillStyle = "rgba(235,225,205,0.75)"; g.fillRect(x + w / 2 - 14, y, 28, h * 0.42);
      }
      x += w + 30 + r() * 40;
    }
  } else {
    g.fillStyle = lin(0, H, [[0, "#1d5a74"], [0.5, "#0f3c55"], [1, "#071f33"]]);
    g.fillRect(0, 0, W, H);
    const gx = W * (0.3 + r() * 0.4);
    for (let i = 0; i < 260; i++) { // glints and ripples
      const y = r() * H, len = 30 + r() * 160, x = gx + (r() - 0.5) * W * (0.3 + (y / H) * 0.9);
      g.strokeStyle = `rgba(200,235,250,${0.06 + r() * 0.22 * (1 - y / H)})`;
      g.lineWidth = 1 + r() * 3;
      g.beginPath(); g.moveTo(x - len / 2, y); g.quadraticCurveTo(x, y - 6, x + len / 2, y); g.stroke();
    }
  }
  g.restore();

  // film grain + vignette so the paint reads as a photograph
  const n = document.createElement("canvas");
  n.width = n.height = 256;
  const nx = n.getContext("2d")!, img = nx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (r() - 0.5) * 70;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 26;
  }
  nx.putImageData(img, 0, 0);
  g.fillStyle = g.createPattern(n, "repeat")!;
  g.fillRect(0, 0, W, H);
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.75);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.45)");
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous"; // CDN photos must stay CORS-clean to be uploaded to WebGL
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`could not load ${src}`));
    img.src = src;
  });
}

// Every tile face (cover photo, meta line, divider, title, one-liner) is drawn once into an atlas so the
// glass bends the type together with the picture. Type stays inside the flat safe area, clear of the bevel.
async function buildAtlas(onProgress: (done: number) => void) {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = CELL_W * ATLAS_COLS;
  canvas.height = CELL_H * ATLAS_ROWS;
  const g = canvas.getContext("2d")!;
  const root = getComputedStyle(document.documentElement);
  const sans = `${root.getPropertyValue("--font-geist-sans") || "system-ui"}, sans-serif`;
  const mono = `${root.getPropertyValue("--font-geist-mono") || "ui-monospace"}, ui-monospace, monospace`;

  let done = 0;
  const skipPhotos = new URLSearchParams(location.search).has("procedural"); // preview the fallback covers
  const faces = projects.flatMap((p) => Array.from({ length: V }, (_, v) => ({ p, src: p.images[v % p.images.length] })));
  const images = await Promise.all(
    faces.map(({ src }) =>
      (skipPhotos ? Promise.reject(new Error("procedural preview")) : loadImage(src))
        // offline or blocked CDN → a procedural photo-like cover is painted instead (below)
        .catch(() => null)
        .finally(() => onProgress(++done / faces.length)),
    ),
  );

  const padX = 124;
  const padTop = 112;
  const rule = Math.round(CELL_H * 0.6);

  faces.forEach(({ p }, f) => {
    const i = Math.floor(f / V);
    g.save();
    g.translate((f % ATLAS_COLS) * CELL_W, Math.floor(f / ATLAS_COLS) * CELL_H);
    g.beginPath();
    g.rect(0, 0, CELL_W, CELL_H);
    g.clip();

    g.fillStyle = "#121620";
    g.fillRect(0, 0, CELL_W, CELL_H);
    const img = images[f];
    if (img) {
      const s = Math.max(CELL_W / img.width, CELL_H / img.height);
      g.drawImage(img, (CELL_W - img.width * s) / 2, (CELL_H - img.height * s) / 2, img.width * s, img.height * s);
    } else {
      paintScene(g, SCENES[p.slug] ?? "water", f, CELL_W, CELL_H);
    }
    g.fillStyle = "rgba(7,9,14,0.14)"; // settle bright covers into the dark gallery tone
    g.fillRect(0, 0, CELL_W, CELL_H);

    // scrims keep the type legible on any photo
    let grad = g.createLinearGradient(0, rule - 200, 0, CELL_H);
    grad.addColorStop(0, "rgba(7,9,14,0)");
    grad.addColorStop(0.45, "rgba(7,9,14,0.6)");
    grad.addColorStop(1, "rgba(7,9,14,0.78)");
    g.fillStyle = grad;
    g.fillRect(0, 0, CELL_W, CELL_H);
    grad = g.createLinearGradient(0, 0, 0, padTop + 110);
    grad.addColorStop(0, "rgba(7,9,14,0.55)");
    grad.addColorStop(1, "rgba(7,9,14,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, CELL_W, padTop + 110);

    // meta line
    g.textBaseline = "top";
    g.font = `500 30px ${mono}`;
    g.fillStyle = "rgba(238,240,245,0.82)";
    g.fillText(`${String(i + 1).padStart(2, "0")} — ${p.category.toUpperCase()}`, padX, padTop);
    g.textAlign = "right";
    g.fillText(p.year, CELL_W - padX, padTop);
    g.textAlign = "left";

    // hairline
    g.fillStyle = "rgba(238,240,245,0.4)";
    g.fillRect(padX, rule, CELL_W - padX * 2, 2);

    // title, shrunk to fit the safe width
    let size = 84;
    g.font = `600 ${size}px ${sans}`;
    while (g.measureText(p.title).width > CELL_W - padX * 2 && size > 48) g.font = `600 ${(size -= 2)}px ${sans}`;
    g.textBaseline = "alphabetic";
    g.fillStyle = "#f5f6f9";
    g.fillText(p.title, padX, rule + 108);

    g.font = `400 32px ${sans}`;
    g.fillStyle = "rgba(238,240,245,0.78)";
    g.fillText(p.summary, padX, rule + 166, CELL_W - padX * 2);
    g.restore();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/* ---------------------------------------------------------------- shaders */

// A slow, broad ripple centred on the cursor (screen px from centre, y up — the same space as the jelly
// field and vScreen). It runs even when the cursor is still; uSweep swings back and forth so the rings
// roll outward, slow down, and roll back in. Tiles mostly follow the wave at their *centre*, so each one
// tilts and crowns as a smooth whole instead of rippling across its face (see docs §7).
const RIPPLE = /* glsl */ `
uniform vec2 uMouse;
uniform float uMouseAmp, uWaveA, uWaveK, uWaveR, uSweep;
uniform float uAmbA, uAmbK, uAmbT;
// Ambient swell: three slow travelling sines across the whole screen. It depends only on time × speed
// (uAmbT), never on the cursor, so the surface keeps breathing when the mouse is still.
float ambient(vec2 s){
  float a = sin(dot(s, vec2(.944, .330)) * uAmbK + uAmbT * 2.);
  float b = sin(dot(s, vec2(-.371, .928)) * uAmbK * .72 + uAmbT * 1.4 + 1.3);
  float c = sin(dot(s, vec2(.8, -.6)) * uAmbK * 1.37 - uAmbT * 2.6 + 2.1);
  return uAmbA * (.55 * a + .35 * b + .25 * c);
}
float ripple(vec2 s){
  vec2 d = s - uMouse;
  float r = length(d);
  float env = exp(-r * r / (uWaveR * uWaveR)) * smoothstep(0., uWaveR * .18, r); // zero at the cursor: no pinch where direction is undefined
  return uWaveA * uMouseAmp * env * sin(r * uWaveK - uSweep);
}
// everything the glass surface rides on: the ambient swell plus the cursor ripple
float wave(vec2 s){ return ambient(s) + ripple(s); }
vec2 waveGrad(vec2 s){
  return vec2(wave(s + vec2(6., 0.)) - wave(s - vec2(6., 0.)), wave(s + vec2(0., 6.)) - wave(s - vec2(0., 6.))) / 12.;
}`;

const VERT = /* glsl */ `
${RIPPLE}
attribute vec2 aCell;
uniform vec2 uOffset, uPitch, uSpan, uCard, uFieldSize;
uniform float uR, uFocal, uJelly, uQuad;
uniform vec3 uCam, uCamR, uCamU, uCamF;
uniform sampler2D uField;
varying vec2 vUv, vLocal, vScreen, vCenter;
varying float vFace;
varying vec3 vView, vTx, vTy, vN;

// flat grid point → dome → camera → screen px
vec2 toScreen(vec2 f){
  float yaw = f.x / uR, pitch = f.y / uR;
  vec3 Pos = uR * vec3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)) - vec3(0., 0., uR);
  vec3 rel = Pos - uCam;
  return vec2(dot(rel, uCamR), dot(rel, uCamU)) * uFocal / dot(rel, uCamF);
}

void main(){
  // endless staggered grid in flat (arc-length) space: wrap each tile centre inside a window
  float y = mod(aCell.y * uPitch.y + uOffset.y + uSpan.y * .5, uSpan.y) - uSpan.y * .5;
  float row = floor((y - uOffset.y) / uPitch.y + .5);
  float shift = mod(row, 2.) * .5 * uPitch.x;
  float x = mod(aCell.x * uPitch.x + shift + uOffset.x + uSpan.x * .5, uSpan.x) - uSpan.x * .5;
  float col = floor((x - uOffset.x - shift) / uPitch.x + .5);
  float project = mod(col + row * 2., ${P}.);
  float variant = mod(row + floor(col / ${P}.), ${V}.);
  vFace = project * ${V}. + variant;

  // lay the flat grid onto a large sphere (the dome)…
  vec2 f = vec2(x, y) + position.xy * uCard * uQuad;
  float yaw = f.x / uR, pitch = f.y / uR;
  float cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
  vec3 N = vec3(sy * cp, sp, cy * cp);
  vec3 Pos = uR * N - vec3(0., 0., uR);
  vec3 Tx = vec3(cy, 0., -sy);
  vec3 Ty = vec3(-sy * sp, cp, -cy * sp);
  vec3 W = normalize(uCam - Pos);
  vView = vec3(dot(W, Tx), dot(W, Ty), dot(W, N)); // view direction in the tile's own frame
  vTx = Tx; vTy = Ty; vN = N;

  // …and look at it through a camera that orbits a little toward the cursor
  vec3 rel = Pos - uCam;
  vec2 s = vec2(dot(rel, uCamR), dot(rel, uCamU)) * uFocal / dot(rel, uCamF);
  vScreen = s;
  vCenter = toScreen(vec2(x, y));
  // jelly: the shared spring field bends every tile that sits on it
  s += texture2D(uField, s / uFieldSize + .5).xy * uJelly;
  // ripple: crests push the surface gently outward from the cursor; tiles move mostly as a whole
  // (wave at the tile centre) with a softer per-vertex share, so outlines bow instead of kinking
  vec2 dm = vScreen - uMouse;
  float rw = .7 * ripple(vCenter) + .3 * ripple(vScreen);
  s += dm / max(length(dm), 1.) * rw * .45 * uJelly;
  // ambient swell: tiles sway along the slope of the travelling swell (mostly as a whole, as above)
  vec2 ag = .7 * waveGrad(vCenter) + .3 * waveGrad(vScreen);
  s += ag * uCard.x * .3 * uJelly;

  vUv = position.xy * uQuad + .5;
  vLocal = position.xy * uQuad;
  gl_Position = projectionMatrix * viewMatrix * vec4(s, 0., 1.);
}`;

const COMMON = /* glsl */ `
uniform vec2 uCard;
uniform float uRadius;
float sdf(vec2 p){
  vec2 h = uCard * .5;
  float r = min(uRadius, min(h.x, h.y));
  vec2 q = abs(p) - h + r;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
}`;

// soft contact shadow drawn under every tile first, so the slabs sit above the backdrop
const SHADOW_FRAG = /* glsl */ `
${COMMON}
varying vec2 vLocal;
void main(){
  vec2 p = vLocal * uCard;
  float blur = uCard.y * .16;
  float d = sdf(p - vec2(0., -uCard.y * .05));
  float a = (1. - smoothstep(-blur * .6, blur, d)) * .55;
  if (a <= .002) discard;
  gl_FragColor = vec4(0., 0., 0., a);
}`;

const FRAG = /* glsl */ `
${COMMON}
${RIPPLE}
uniform sampler2D uAtlas, uField;
uniform vec2 uFieldSize;
uniform float uBevel, uPower, uMaxSlope, uThick, uIor, uRefract, uDisp, uF0, uEnvI, uEnvFace, uEnvEdge, uRimW, uRimI, uRelief, uSpec;
varying vec2 vUv, vLocal, vScreen, vCenter;
varying float vFace;
varying vec3 vView, vTx, vTy, vN;

// wave at the tile centre (height + slope), evaluated once per fragment in main()
float gH0;
vec2 gG0;

// superellipse bevel: flat top, rounding down steeply in the outer band
float bevelH(float d){
  float t = clamp(1. + d / max(uBevel, .001), 0., 1.);
  float p = max(uPower, 1.);
  return pow(max(1. - pow(t, p), 0.), 1. / p) * uThick;
}
// glass height: the bevel, minus the dent the moving cursor pressed in, plus the wave. The wave is
// mostly a smooth whole-tile tilt and crown (from the centre sample), with a light local share on top.
float H(vec2 p, vec2 p0){
  vec2 sc = vScreen + p - p0;
  vec2 q = p / (uCard * .5);
  float bend = gH0 * (1. - .5 * dot(q, q)) + dot(gG0, p);
  return bevelH(sdf(p)) - uRelief * texture2D(uField, sc / uFieldSize + .5).z + .7 * bend + .3 * wave(sc);
}
vec3 atlas(vec2 uv){
  float i = floor(vFace + .5);
  vec2 cell = vec2(mod(i, ${ATLAS_COLS}.), floor(i / ${ATLAS_COLS}.));
  uv = clamp(uv, .003, .997);
  return texture2D(uAtlas, vec2((cell.x + uv.x) / ${ATLAS_COLS}., 1. - (cell.y + 1. - uv.y) / ${ATLAS_ROWS}.)).rgb;
}
// dark studio: dim straight-on (faces stay legible), a big overhead softbox, a warm key strip on the
// left and a cool kicker on the right for the rims to pick up
vec3 env(vec3 r){
  vec3 c = vec3(.02, .024, .032) + vec3(.06, .065, .075) * smoothstep(-.3, 1., r.z);
  c += vec3(3.4) * smoothstep(.45, .85, r.y) * (1. - smoothstep(.3, 1., abs(r.x)));
  c += vec3(2.4, 2.25, 2.1) * exp(-pow((r.x + .6) / .1, 2.)) * smoothstep(-.3, .5, r.y);
  c += vec3(1.1, 1.3, 1.6) * exp(-pow((r.x - .7) / .08, 2.)) * smoothstep(-.5, .3, r.y);
  return c;
}

void main(){
  vec2 p = vLocal * uCard;
  float d = sdf(p);
  float aa = max(fwidth(d) * .5, 1e-4);
  float alpha = 1. - smoothstep(-aa, aa, d);
  if (alpha <= 0.) discard;

  gH0 = wave(vCenter);
  gG0 = waveGrad(vCenter);
  float e = max(uBevel * .05, .35);
  vec2 g = vec2(H(p + vec2(e, 0.), p) - H(p - vec2(e, 0.), p), H(p + vec2(0., e), p) - H(p - vec2(0., e), p)) / (2. * e);
  float gl = length(g);
  g *= min(gl, uMaxSlope) / max(gl, 1e-4);
  vec3 n = normalize(vec3(-g, 1.));
  vec3 V = normalize(vView);
  float edge = clamp(1. + d / uBevel, 0., 1.); // 0 on the flat face → 1 at the outer rim

  // refraction through the slab, three IORs weighted into R, G, B → dispersion where it bends
  vec3 col;
  for (int k = 0; k < 3; k++){
    float o = float(k) * .5 - .5;
    vec3 r = refract(-V, n, 1. / max(uIor + uDisp * o, 1.0001));
    vec3 s = atlas(vUv + r.xy * (uThick / max(abs(r.z), .05)) * uRefract / uCard);
    if (k == 0) col.r = s.r; else if (k == 1) col.g = s.g; else col.b = s.b;
  }

  // depth: the face sits under a thick slab, so the inner edge of the bevel falls into shade
  float inner = smoothstep(-uBevel * 1.7, -uBevel * .95, d) * (1. - smoothstep(-uBevel * .95, -uBevel * .35, d));
  col *= 1. - inner * .42;
  col *= .9 + .1 * smoothstep(-uBevel * 2.5, -uBevel * 4., d); // gentle centre-to-edge falloff for depth

  vec3 R = reflect(-V, n);
  vec3 Rw = normalize(R.x * vTx + R.y * vTy + R.z * vN);
  float F = uF0 + (1. - uF0) * pow(clamp(1. - dot(n, V), 0., 1.), 5.);
  // faces reflect a little (readable), the bevel reflects a lot (reads as thick glass)
  float cap = mix(uEnvFace, uEnvEdge, smoothstep(0., .55, edge));
  col = mix(col, env(Rw), min(clamp(F * uEnvI, 0., 1.), cap));

  // crisp key highlight on the upper-left bevel, plus a bright lip right where the bevel starts
  vec3 L = normalize(vec3(-.45, .7, .55));
  col += pow(max(dot(Rw, L), 0.), 90.) * uSpec;
  float lit = max(dot(normalize(p), normalize(vec2(-.55, .83))), 0.);
  col += exp(-pow((d + uBevel * .9) / (uBevel * .07), 2.)) * (.05 + .22 * lit);
  col += smoothstep(-uRimW, 0., d) * uRimI;

  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}`;

/* ----------------------------------------------------------------- layout */

type Layout = ReturnType<typeof computeLayout>;

type Cam = { pos: THREE.Vector3; r: THREE.Vector3; u: THREE.Vector3; f: THREE.Vector3; focal: number };

// where a screen point (px from centre, y up) lands on the dome, in flat grid coordinates
function unproject(sx: number, sy: number, R: number, cam: Cam) {
  const d = new THREE.Vector3()
    .addScaledVector(cam.r, sx)
    .addScaledVector(cam.u, sy)
    .addScaledVector(cam.f, cam.focal)
    .normalize();
  const oc = cam.pos.clone().add(new THREE.Vector3(0, 0, R)); // camera relative to the sphere centre
  const b = oc.dot(d), c = oc.lengthSq() - R * R, h = b * b - c;
  if (h < 0) return null;
  const p = cam.pos.clone().addScaledVector(d, -b - Math.sqrt(h));
  return { x: Math.atan2(p.x, p.z + R) * R, y: Math.asin(THREE.MathUtils.clamp(p.y / R, -1, 1)) * R };
}

// camera orbiting the dome's front point; yaw/pitch from the cursor, sitting at 90% of the focal distance
function cameraAt(yaw: number, pitch: number, persp: number, out: Cam) {
  const dist = persp * 0.9;
  out.pos.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
  out.f.copy(out.pos).negate().normalize();
  out.r.crossVectors(out.f, THREE.Object3D.DEFAULT_UP).normalize();
  out.u.crossVectors(out.r, out.f);
  out.focal = persp;
  return out;
}

const newCam = (): Cam => ({ pos: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3(), f: new THREE.Vector3(), focal: 1 });

function computeLayout(W: number, H: number) {
  const s = Math.max(W, H) / 1728;
  const R = 5000 * s, persp = 800 * s;
  // ≈4.5–5 tiles across (dome edges add a little), never so small that more than ~3.4 rows show;
  // on a wide browser window that lands on 2 full rows with ~40% of the next row above and below
  // the H term targets "2 full rows + about half a row above and below" (≈3 rows visible)
  const tileW = Math.round(H > W ? W * 0.44 : Math.max(W * 0.205, H * 0.42));
  const tileH = Math.round(tileW * 0.75);
  const gap = Math.round(tileW * 0.035); // tight 3–4% seams
  const corner = unproject(W / 2, H / 2, R, cameraAt(0, 0, persp, newCam())) ?? { x: W * 0.8, y: H * 0.8 };
  // extra margin so tilting the camera never reveals the wrap seam
  const cols = Math.ceil((2 * Math.abs(corner.x)) / (tileW + gap)) + 5;
  const rows = Math.ceil((2 * Math.abs(corner.y)) / (tileH + gap)) + 5;
  const cells = new Float32Array(cols * rows * 2);
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) cells.set([k, r], (r * cols + k) * 2);
  return {
    W, H, s, R, persp, tileW, tileH, gap, cols, rows, cells,
    radius: tileH * 0.2,
    bevel: tileH * 0.2, // outer ~20% of the tile is the rounded glass band
    thick: tileH * 0.75,
    hoverR: 200 * s,
  };
}

/* ------------------------------------------------------------ jelly field */

// A coarse screen-space spring grid shared by every tile. Each node holds a sideways displacement (x, y)
// and a height dent (z). Nodes are softly anchored home, coupled to neighbours so a push travels outward
// tile by tile, and damped to ζ ≈ 0.3 at a slow ~0.7 Hz: thick, viscous wobble that settles in 2 swings.
class JellyField {
  cols: number; rows: number; n: number; w: number; h: number;
  u: Float32Array[]; v: Float32Array[]; f: Float32Array[];
  data: Uint16Array; tex: THREE.DataTexture;

  constructor(W: number, H: number) {
    this.cols = Math.ceil(W / FIELD_CELL) + 4;
    this.rows = Math.ceil(H / FIELD_CELL) + 4;
    this.n = this.cols * this.rows;
    this.w = this.cols * FIELD_CELL;
    this.h = this.rows * FIELD_CELL;
    this.u = [0, 1, 2].map(() => new Float32Array(this.n));
    this.v = [0, 1, 2].map(() => new Float32Array(this.n));
    this.f = [0, 1, 2].map(() => new Float32Array(this.n));
    this.data = new Uint16Array(this.n * 4);
    this.tex = new THREE.DataTexture(this.data, this.cols, this.rows, THREE.RGBAFormat, THREE.HalfFloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
  }

  nodeX(i: number) { return (i + 0.5) * FIELD_CELL - this.w / 2; }
  nodeY(j: number) { return (j + 0.5) * FIELD_CELL - this.h / 2; }

  // stiffness / damping drive the sideways channels; the height dent stays a little softer and calmer
  step(dt: number, maxDisp: number, maxDent: number, stiffness: number, damping: number) {
    const { cols, rows } = this;
    const params: [number, number][] = [[stiffness, damping], [stiffness, damping], [stiffness * 0.55, damping * 0.9]];
    const kC = 420; // neighbour coupling → wave speed ≈ 20 nodes/s, so tiles answer one after another
    const sub = 2, h = dt / sub;
    for (let s = 0; s < sub; s++) {
      for (let c = 0; c < 3; c++) {
        const u = this.u[c], v = this.v[c], f = this.f[c];
        const [kA, damp] = params[c];
        for (let j = 0; j < rows; j++) {
          const up = j < rows - 1 ? cols : 0, dn = j > 0 ? -cols : 0;
          for (let i = 0; i < cols; i++) {
            const k = j * cols + i;
            const lap = u[i > 0 ? k - 1 : k] + u[i < cols - 1 ? k + 1 : k] + u[k + up] + u[k + dn] - 4 * u[k];
            v[k] += (-kA * u[k] + kC * lap - damp * v[k] + f[k]) * h;
          }
        }
        const lim = c < 2 ? maxDisp : maxDent;
        for (let k = 0; k < this.n; k++) u[k] = THREE.MathUtils.clamp(u[k] + v[k] * h, -lim, lim);
      }
    }
    const toHalf = THREE.DataUtils.toHalfFloat;
    const [ux, uy, uz] = this.u;
    for (let k = 0; k < this.n; k++) {
      this.data[k * 4] = toHalf(ux[k]);
      this.data[k * 4 + 1] = toHalf(uy[k]);
      this.data[k * 4 + 2] = toHalf(uz[k]);
    }
    this.tex.needsUpdate = true;
  }

  dispose() { this.tex.dispose(); }
}

/* ------------------------------------------------------------------ input */

export type GridInput = {
  target: THREE.Vector2; // where drag / wheel / keys / fling want the grid
  dragging: boolean;
  grab: THREE.Vector2; // px from centre, y up
  pointer: THREE.Vector2;
  view: THREE.Vector2; // viewport size, px
  layout: Layout | null;
  offset: THREE.Vector2; // current grid offset, written by the frame loop
  gapScale: number;
  cam: Cam;
  inside: boolean; // cursor is over the page
};

// Which project sits under a screen point; mirrors the vertex shader.
function pick(io: GridInput, sx: number, sy: number): Project | null {
  const L = io.layout;
  if (!L) return null;
  const f = unproject(sx, sy, L.R, io.cam);
  if (!f) return null;
  const pitchX = L.tileW + L.gap * io.gapScale, pitchY = L.tileH + L.gap * io.gapScale;
  const cx = f.x - io.offset.x, cy = f.y - io.offset.y;
  const row = Math.round(cy / pitchY);
  const shift = (((row % 2) + 2) % 2) * 0.5 * pitchX;
  const col = Math.round((cx - shift) / pitchX);
  if (Math.abs(cx - shift - col * pitchX) > L.tileW / 2 || Math.abs(cy - row * pitchY) > L.tileH / 2) return null;
  return projects[(((col + row * 2) % P) + P) % P];
}

/* ------------------------------------------------------------------- grid */

function Grid({ atlas, inputRef }: { atlas: THREE.Texture; inputRef: RefObject<GridInput> }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const shadowMat = useRef<THREE.ShaderMaterial>(null);
  const { size } = useThree();

  // Live tuning panel (always visible). Every value is read in the frame loop below, so moving a
  // slider changes the shader uniforms / physics on the next frame.
  const c = useControls({
    Wave: folder({
      waveIntensity: { value: DEFAULTS.waveIntensity, min: 0, max: 6, step: 0.05, label: "intensity" },
      waveSpeed: { value: DEFAULTS.waveSpeed, min: 0, max: 3, step: 0.05, label: "speed" },
    }),
    Jelly: folder({
      jellyStiffness: { value: DEFAULTS.jellyStiffness, min: 4, max: 60, step: 0.5, label: "stiffness" },
      jellyDamping: { value: DEFAULTS.jellyDamping, min: 0.5, max: 24, step: 0.1, label: "damping" },
      jellyDeform: { value: DEFAULTS.jellyDeform, min: 0, max: 5, step: 0.05, label: "deform" },
    }),
    Glass: folder({
      glassRefraction: { value: DEFAULTS.glassRefraction, min: 0, max: 1.5, step: 0.01, label: "refraction" },
      chromaticAberration: { value: DEFAULTS.chromaticAberration, min: 0, max: 1, step: 0.01, label: "chromatic" },
      ior: { value: DEFAULTS.ior, min: 1, max: 4, step: 0.01 },
      faceReflection: { value: DEFAULTS.faceReflection, min: 0, max: 0.6, step: 0.01, label: "face refl." },
      edgeReflection: { value: DEFAULTS.edgeReflection, min: 0, max: 1, step: 0.01, label: "edge refl." },
      highlight: { value: DEFAULTS.highlight, min: 0, max: 4, step: 0.05 },
    }),
    View: folder({
      tilt: { value: DEFAULTS.tilt, min: 0, max: 2, step: 0.05 },
    }),
  });

  const layout = useMemo(() => computeLayout(size.width, size.height), [size.width, size.height]);
  const fieldRef = useRef<JellyField | null>(null);
  const fieldFor = (L: Layout) => {
    const f = fieldRef.current;
    if (f && f.w >= L.W && f.h >= L.H) return f;
    f?.dispose();
    return (fieldRef.current = new JellyField(L.W, L.H));
  };
  useEffect(() => () => fieldRef.current?.dispose(), []);

  // R3F copies these onto each material; per-frame values go through the material refs
  const uniforms = useMemo(
    () => ({
      uAtlas: { value: atlas },
      uField: { value: null as THREE.Texture | null },
      uFieldSize: { value: new THREE.Vector2(1, 1) },
      uOffset: { value: new THREE.Vector2() },
      uPitch: { value: new THREE.Vector2() },
      uSpan: { value: new THREE.Vector2() },
      uCard: { value: new THREE.Vector2() },
      uR: { value: 5000 },
      uFocal: { value: 800 },
      uCam: { value: new THREE.Vector3(0, 0, 720) },
      uCamR: { value: new THREE.Vector3(1, 0, 0) },
      uCamU: { value: new THREE.Vector3(0, 1, 0) },
      uCamF: { value: new THREE.Vector3(0, 0, -1) },
      uJelly: { value: DEFAULTS.jellyDeform },
      uQuad: { value: 1 },
      uRadius: { value: 0 },
      uBevel: { value: 0 },
      uPower: { value: 6 },
      uMaxSlope: { value: 3.2 },
      uThick: { value: 0 },
      uIor: { value: DEFAULTS.ior },
      uRefract: { value: DEFAULTS.glassRefraction },
      uDisp: { value: DEFAULTS.chromaticAberration },
      uF0: { value: 0.12 },
      uEnvI: { value: 1.75 },
      uEnvFace: { value: DEFAULTS.faceReflection },
      uEnvEdge: { value: DEFAULTS.edgeReflection },
      uRimW: { value: 26 },
      uRimI: { value: 0.16 },
      uRelief: { value: 1 },
      uSpec: { value: 2 },
      uMouse: { value: new THREE.Vector2() },
      uMouseAmp: { value: 0 },
      uAmbA: { value: 0 },
      uAmbK: { value: 0.005 },
      uAmbT: { value: 0 },
      uWaveA: { value: 0 },
      uWaveK: { value: 0.02 },
      uWaveR: { value: 400 },
      uSweep: { value: 0 },
    }),
    [atlas],
  );
  const shadowUniforms = useMemo(() => ({ ...THREE.UniformsUtils.clone(uniforms), uQuad: { value: 1.35 } }), [uniforms]);

  const sim = useRef({
    vel: new THREE.Vector2(), // grid velocity, px/s
    gapV: 0,
    tilt: new THREE.Vector2(), tiltV: new THREE.Vector2(),
    prevPointer: new THREE.Vector2(), pointerVel: new THREE.Vector2(),
    time: 0, mouseAmp: 0, wavePhase: 0, ambPhase: 0, boost: 0,
    reduced: typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
  });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30); // keeps the springs stable after tab switches
    const io = inputRef.current;
    const s = sim.current;
    const L = layout;
    io.layout = L;

    // intro: the gaps spring in from 3× (reference GRID_GAP_INTRO_SETTINGS)
    if (s.reduced) io.gapScale = 1;
    else {
      s.gapV += ((100 * (1 - io.gapScale) - 18 * s.gapV) / 0.7) * dt;
      io.gapScale += s.gapV * dt;
    }
    const pitchX = L.tileW + L.gap * io.gapScale, pitchY = L.tileH + L.gap * io.gapScale;

    // grid glides to its target through a soft, slightly over-damped spring (no snap)
    s.vel.x += ((70 * (io.target.x - io.offset.x) - 15 * s.vel.x) / 0.6) * dt;
    s.vel.y += ((70 * (io.target.y - io.offset.y) - 15 * s.vel.y) / 0.6) * dt;
    io.offset.addScaledVector(s.vel, dt);

    // keep numbers small; the pattern repeats, so shifting target and offset together is invisible
    const px = pitchX * COL_PERIOD, py = pitchY * ROW_PERIOD;
    const wx = Math.floor(io.offset.x / px) * px, wy = Math.floor(io.offset.y / py) * py;
    if (wx || wy) { io.offset.x -= wx; io.target.x -= wx; io.offset.y -= wy; io.target.y -= wy; }

    // camera tilt toward the cursor (reference: overdamped spring 80 / 18 / .8)
    const nx = THREE.MathUtils.clamp(io.pointer.x / (io.view.x / 2 || 1), -1, 1);
    const ny = THREE.MathUtils.clamp(io.pointer.y / (io.view.y / 2 || 1), -1, 1);
    const tk = s.reduced ? 0 : c.tilt;
    s.tiltV.x += ((80 * (nx * tk - s.tilt.x) - 18 * s.tiltV.x) / 0.8) * dt;
    s.tiltV.y += ((80 * (ny * tk - s.tilt.y) - 18 * s.tiltV.y) / 0.8) * dt;
    s.tilt.addScaledVector(s.tiltV, dt);
    cameraAt(-s.tilt.x * TILT, -s.tilt.y * TILT, L.persp, io.cam);

    // pointer velocity (screen px/s), smoothed lazily so the gel answers with a little delay
    const pe = 1 - Math.exp(-dt * 6);
    s.pointerVel.x += ((io.pointer.x - s.prevPointer.x) / dt - s.pointerVel.x) * pe;
    s.pointerVel.y += ((io.pointer.y - s.prevPointer.y) / dt - s.pointerVel.y) * pe;
    s.pointerVel.clampLength(0, 1500); // a pointer entering the page jumps; don't let that slam the gel
    s.prevPointer.copy(io.pointer);

    // forces into the jelly field
    const fld = fieldFor(L);
    const [fx, fy, fz] = fld.f;
    const gain = s.reduced ? 0 : 1;
    const pv = s.pointerVel, pSpeed = pv.length();
    const r2 = L.hoverR * L.hoverR;
    const gripFar = L.W * 0.55;
    for (let j = 0; j < fld.rows; j++) {
      const y = fld.nodeY(j);
      for (let i = 0; i < fld.cols; i++) {
        const x = fld.nodeX(i), k = j * fld.cols + i;
        // cursor: drag the surface along, and press a dent that spreads as a ripple
        const dxp = x - io.pointer.x, dyp = y - io.pointer.y;
        const w = Math.exp(-(dxp * dxp + dyp * dyp) / r2);
        // grid motion: parts far from the grab point trail behind, so tiles stretch like jelly
        let wg = 0.5;
        if (io.dragging) wg = 0.3 + 0.7 * Math.min(Math.hypot(x - io.grab.x, y - io.grab.y) / gripFar, 1);
        fx[k] = (pv.x * 0.2 * w - s.vel.x * 0.2 * wg) * gain;
        fy[k] = (pv.y * 0.2 * w - s.vel.y * 0.2 * wg) * gain;
        fz[k] = pSpeed * 0.04 * w * gain; // shallow dent from moving fast; the ripple handles the idle wave
      }
    }
    fld.step(dt, L.tileW * 0.12, L.thick * 0.15, c.jellyStiffness, c.jellyDamping);

    const u = mat.current!.uniforms;
    u.uField.value = fld.tex;
    u.uFieldSize.value.set(fld.w, fld.h);
    u.uOffset.value.copy(io.offset);
    u.uPitch.value.set(pitchX, pitchY);
    u.uSpan.value.set(L.cols * pitchX, L.rows * pitchY);
    u.uCard.value.set(L.tileW, L.tileH);
    u.uR.value = L.R;
    u.uFocal.value = io.cam.focal;
    u.uCam.value.copy(io.cam.pos);
    u.uCamR.value.copy(io.cam.r);
    u.uCamU.value.copy(io.cam.u);
    u.uCamF.value.copy(io.cam.f);
    u.uRadius.value = L.radius;
    u.uBevel.value = L.bevel;
    u.uThick.value = L.thick;
    u.uRimW.value = 26 * L.s;
    u.uJelly.value = c.jellyDeform;
    u.uIor.value = c.ior;
    u.uRefract.value = c.glassRefraction;
    u.uDisp.value = c.chromaticAberration;
    u.uEnvFace.value = c.faceReflection;
    u.uEnvEdge.value = c.edgeReflection;
    u.uSpec.value = c.highlight;
    // idle ripple: fades in while the cursor is over the page, sweeps out and back slowly
    s.time += dt;
    // cursor ripple = a calm resting level while the mouse is over the page, plus a boost from moving it
    // that fades at a rate set by jellyDamping (12 → ≈3/s), so the extra swell settles but never the base
    s.mouseAmp += ((io.inside && !s.reduced ? 1 : 0) - s.mouseAmp) * (1 - Math.exp(-dt * 2.5));
    const boostTarget = Math.min(pSpeed / 900, 1.5);
    const boostRate = boostTarget > s.boost ? 6 : c.jellyDamping * 0.25;
    s.boost += (boostTarget - s.boost) * (1 - Math.exp(-dt * boostRate));
    u.uMouse.value.copy(io.pointer);
    u.uMouseAmp.value = s.mouseAmp * (0.45 + s.boost);
    // calm, broad swell: 3% of tile height, wavelength 1.8 tiles, reach 2 tiles. The phase rate swings
    // between ≈ −0.5 and +1.5 rad/s (× waveSpeed), so rings drift out, ease off, and roll back in.
    s.wavePhase += dt * c.waveSpeed * (0.52 + 0.99 * Math.cos(s.time * 0.3));
    u.uWaveA.value = L.tileH * 0.03 * c.waveIntensity;
    u.uWaveK.value = (Math.PI * 2) / (L.tileW * 1.8);
    u.uWaveR.value = L.tileW * 2;
    u.uSweep.value = s.wavePhase;
    // ambient swell: always on, driven only by time × waveSpeed (reduced motion slows it, never freezes it)
    s.ambPhase += dt * c.waveSpeed * (s.reduced ? 0.25 : 1);
    u.uAmbT.value = s.ambPhase;
    u.uAmbA.value = L.tileH * 0.012 * c.waveIntensity;
    u.uAmbK.value = (Math.PI * 2) / (L.tileW * 2.6);
    // the shadow pass shares every value except its larger quad
    const su = shadowMat.current!.uniforms;
    for (const key of Object.keys(u)) if (key !== "uQuad") su[key].value = u[key].value;
  });

  return (
    <group key={`${layout.cols}x${layout.rows}`}>
      <instancedMesh args={[undefined, undefined, layout.cols * layout.rows]} frustumCulled={false} renderOrder={0}>
        <planeGeometry args={[1, 1, 8, 6]}>
          <instancedBufferAttribute attach="attributes-aCell" args={[layout.cells, 2]} />
        </planeGeometry>
        <shaderMaterial
          ref={shadowMat}
          uniforms={shadowUniforms}
          vertexShader={VERT}
          fragmentShader={SHADOW_FRAG}
          transparent
          depthWrite={false}
          depthTest={false}
        />
      </instancedMesh>
      <instancedMesh args={[undefined, undefined, layout.cols * layout.rows]} frustumCulled={false} renderOrder={1}>
        <planeGeometry args={[1, 1, 24, 18]}>
          <instancedBufferAttribute attach="attributes-aCell" args={[layout.cells, 2]} />
        </planeGeometry>
        <shaderMaterial
          ref={mat}
          uniforms={uniforms}
          vertexShader={VERT}
          fragmentShader={FRAG}
          transparent
          depthWrite={false}
          depthTest={false}
        />
      </instancedMesh>
    </group>
  );
}

/* ---------------------------------------------------------------- wrapper */

export default function GlassGrid({ onOpen, paused }: { onOpen: (p: Project) => void; paused: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [atlas, setAtlas] = useState<THREE.Texture | null>(null);
  const [progress, setProgress] = useState(0);
  const input = useRef<GridInput>({
    target: new THREE.Vector2(), dragging: false, grab: new THREE.Vector2(),
    pointer: new THREE.Vector2(), view: new THREE.Vector2(1, 1), layout: null,
    offset: new THREE.Vector2(), gapScale: 3, cam: cameraAt(0, 0, 800, newCam()), inside: false,
  });

  useEffect(() => {
    let tex: THREE.Texture | null = null;
    let live = true;
    buildAtlas((p) => live && setProgress(p)).then((t) => {
      if (live) setAtlas((tex = t));
      else t.dispose();
    });
    return () => { live = false; tex?.dispose(); };
  }, []);

  useEffect(() => {
    const el = root.current!;
    const io = input.current;
    let last = { x: 0, y: 0, t: 0 };
    const dragVel = { x: 0, y: 0 };
    let moved = 0;

    const toLocal = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      io.view.set(r.width, r.height);
      return { x: e.clientX - r.left - r.width / 2, y: r.height / 2 - (e.clientY - r.top) };
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      const p = toLocal(e);
      io.dragging = true;
      io.grab.set(p.x, p.y);
      io.target.copy(io.offset); // grabbing stops any glide
      dragVel.x = dragVel.y = 0;
      moved = 0;
      last = { x: e.clientX, y: e.clientY, t: performance.now() };
    };
    // the tilt and the hover wave follow the cursor anywhere on the page, like the reference
    const hover = (e: PointerEvent) => {
      const p = toLocal(e);
      io.pointer.set(p.x, p.y);
      io.inside = e.pointerType === "mouse" || e.pointerType === "pen" || io.dragging;
    };
    const leave = (e: PointerEvent) => { if (!e.relatedTarget) io.inside = false; };
    const move = (e: PointerEvent) => {
      if (!io.dragging) return;
      const now = performance.now();
      const dx = (e.clientX - last.x) * 1.2, dy = -(e.clientY - last.y) * 1.2; // reference drag sensitivity ≈1.5
      const dt = Math.max((now - last.t) / 1000, 1 / 240);
      io.target.x += dx;
      io.target.y += dy;
      dragVel.x += (dx / dt - dragVel.x) * 0.35;
      dragVel.y += (dy / dt - dragVel.y) * 0.35;
      moved += Math.abs(dx) + Math.abs(dy);
      last = { x: e.clientX, y: e.clientY, t: now };
    };
    const up = (e: PointerEvent) => {
      if (!io.dragging) return;
      io.dragging = false;
      if (moved < 6) {
        const p = toLocal(e);
        const hit = pick(io, p.x, p.y);
        if (hit) onOpen(hit);
        return;
      }
      // fling: a pause before release means no glide
      if (performance.now() - last.t < 60) { io.target.x += dragVel.x * 0.22; io.target.y += dragVel.y * 0.22; }
    };
    // wheel / trackpad scroll pans the endless grid in both axes
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const k = e.deltaMode === 1 ? 16 : 1; // line-mode wheels report lines, not px
      io.target.x -= e.deltaX * k;
      io.target.y += e.deltaY * k;
    };
    // arrow keys pan by half a tile, so the canvas is explorable without a pointer
    const steps: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const key = (e: KeyboardEvent) => {
      const step = steps[e.key];
      if (paused || !step || !io.layout || e.target instanceof HTMLInputElement) return;
      e.preventDefault();
      io.target.x += step[0] * io.layout.tileW * 0.5;
      io.target.y += step[1] * io.layout.tileH * 0.5;
    };

    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", hover);
    document.addEventListener("pointerout", leave);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", key);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", hover);
      document.removeEventListener("pointerout", leave);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key);
    };
  }, [onOpen, paused]);

  return (
    <>
      {!atlas && (
        <p
          role="status"
          className="absolute inset-0 grid place-items-center font-mono text-[11px] tracking-[0.2em] text-[#eef0f5]/55 tabular-nums"
        >
          {Math.round(progress * 100)}%
        </p>
      )}
      {/* tuning panel: always shown, open, above the HUD, and outside the drag surface so slider drags
          and wheel scrolls inside it never pan the grid */}
      <div className="relative z-[60]">
        <Leva collapsed={false} hidden={false} titleBar={{ title: "Glass tuning" }} />
      </div>
      <div
        ref={root}
        className={`absolute inset-0 cursor-grab touch-none transition-opacity duration-700 ease-out active:cursor-grabbing ${atlas ? "opacity-100" : "opacity-0"}`}
      >
        <Canvas
          flat
          orthographic
          dpr={[1, 1.5]} // fill-rate bound: every pixel refracts; 1.5 keeps type sharp and frames steady
          camera={{ position: [0, 0, 100], zoom: 1, near: 0.1, far: 1000 }} // 1 world unit = 1 CSS px
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          aria-hidden="true"
        >
          {atlas && <Grid atlas={atlas} inputRef={input} />}
        </Canvas>
      </div>
    </>
  );
}
