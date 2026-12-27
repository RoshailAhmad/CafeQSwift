// Every 3D object in CafeQSwift is built here from simple shapes, so there are no model files to load.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

export const PALETTE = {
  cream: 0xfff1dc, wall: 0xfbe6cd, sage: 0x8fb08c, sageDark: 0x6d9170, wood: 0xc4935f, woodDark: 0x8a5230,
  cocoa: 0x4a2618, caramel: 0xd98a3d, pink: 0xf4a9b9, pinkSoft: 0xfbd3da, white: 0xfffaf2, leaf: 0x6f9e5c, metal: 0xd9dcd8
};

const cache = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!cache.has(key)) cache.set(key, new THREE.MeshPhysicalMaterial({ color, roughness: 0.72, ...o }));
  return cache.get(key);
}
const glaze = (c) => mat(c, { roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 });

// ── Small building helpers ───────────────────────────────────
export function add(parent, geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const cyl = (a, b, h, s = 32) => new THREE.CylinderGeometry(a, b, h, s);
const ball = (r, s = 28) => new THREE.SphereGeometry(r, s, Math.round(s * 0.7));
const lathe = (pts, s = 48) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), s);

// Joins meshes that share a material, so a detailed group costs only a few draw calls.
export function bake(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), byMat = new Map();
  group.traverse(m => {
    if (!m.isMesh) return;
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(inv.clone().multiply(m.matrixWorld));
    if (!byMat.has(m.material)) byMat.set(m.material, []);
    byMat.get(m.material).push(g);
  });
  const out = new THREE.Group();
  for (const [material, list] of byMat) {
    const g = new THREE.BufferGeometry();
    const names = material.vertexColors ? ['position', 'normal', 'uv', 'color'] : ['position', 'normal', 'uv'];
    for (const n of names) {
      const size = list[0].getAttribute(n).itemSize;
      const arr = new Float32Array(list.reduce((s, q) => s + q.getAttribute(n).count * size, 0));
      let o = 0;
      for (const q of list) { arr.set(q.getAttribute(n).array, o); o += q.getAttribute(n).count * size; }
      g.setAttribute(n, new THREE.BufferAttribute(arr, size));
    }
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = !material.transparent; mesh.receiveShadow = true;
    out.add(mesh);
  }
  out.position.copy(group.position); out.rotation.copy(group.rotation); out.scale.copy(group.scale);
  return out;
}

export function makeRenderer(canvas, o = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!o.keep });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, o.maxRatio || 2));
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.04;
  return r;
}

export function light(scene, renderer, span = 8, k = 1) {
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  scene.add(new THREE.HemisphereLight(0xfffaf0, 0xe2c4a2, 1.15 * k));
  const sun = new THREE.DirectionalLight(0xfff0da, 2.15 * k);
  sun.position.set(5, 13, 9);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.5, far: 50 });
  sun.shadow.radius = 7; sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);
  return sun;
}

// ── Pastry surface: a tube bent into a crescent, with rolled layers ──
const pastryMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.35, side: THREE.DoubleSide });
function rolled({ length = 2.2, bend = 1.0, radius = 0.62, layers = 7, squash = 0.85, pinch = 1.7, dark = 0x9c5320, lite = 0xf0b860 }) {
  const U = 180, V = 40, pos = [], col = [], uv = [], idx = [], a = new THREE.Color(dark), b = new THREE.Color(lite), c = new THREE.Color();
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) {
    const t = (i / U) * 2 - 1, th = (j / V) * Math.PI * 2;
    const ph = Math.abs(t) * layers * 0.5 + 0.13 * Math.cos(th * 1) + 0.03 * Math.sin(th * 5 + t * 9);
    const f = ph - Math.floor(ph), step = 1 - f;                         // each layer rises, then drops to the next
    const body = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), pinch)), 0.62);
    const r = radius * (0.1 + 0.9 * body) * (0.9 + 0.16 * Math.pow(step, 1.6)) * (Math.abs(t) > 0.995 ? 0.2 : 1);
    const ang = t * bend, R = length / (bend * 2 || 1e-3), cx = Math.sin(ang) * R, cz = (1 - Math.cos(ang)) * R;
    const nx = Math.sin(-ang), nz = Math.cos(ang);
    pos.push(cx + nx * Math.cos(th) * r, Math.sin(th) * r * squash + radius * squash, cz + nz * Math.cos(th) * r);
    const shade = Math.min(1, 0.12 + Math.pow(f, 0.8) * 0.95) * (0.72 + 0.28 * Math.max(0, 1 - Math.sin(th) * 0.55));
    c.copy(a).lerp(b, shade); col.push(c.r, c.g, c.b); uv.push(i / U, j / V);
  }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const p = i * (V + 1) + j, q = p + V + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, pastryMat);
}
const wrap = (m) => { const g = new THREE.Group(); m.castShadow = m.receiveShadow = true; g.add(m); return g; };

// ── Drinks ───────────────────────────────────────────────────
function heartShape(s) {
  const h = new THREE.Shape(); h.moveTo(0, -s);
  h.bezierCurveTo(-s * 1.5, 0, -s * 0.9, s * 1.1, 0, s * 0.42); h.bezierCurveTo(s * 0.9, s * 1.1, s * 1.5, 0, 0, -s);
  return h;
}
export function cup({ drink = 0x9a5a30, art = true, color = PALETTE.white, plate = true } = {}) {
  const g = new THREE.Group(), c = glaze(color);
  if (plate) add(g, lathe([[0, 0.02], [0.55, 0.02], [0.62, 0.08], [1.18, 0.2], [1.22, 0.24], [1.16, 0.25], [0.6, 0.13], [0, 0.12]]), c);
  add(g, lathe([[0, 0.1], [0.38, 0.1], [0.42, 0.17], [0.62, 0.34], [0.78, 0.66], [0.84, 1.04], [0.845, 1.12], [0.81, 1.14], [0.77, 1.09], [0.71, 0.7], [0.56, 0.42], [0.36, 0.26], [0, 0.24]], 64), c);
  const handle = add(g, new THREE.TorusGeometry(0.26, 0.075, 14, 36, Math.PI * 1.3), c, 0.93, 0.72, 0, 0, 0, -Math.PI * 0.67);
  handle.scale.y = 1.12;
  const liquid = add(g, new THREE.CircleGeometry(0.765, 48), mat(drink, { roughness: 0.25 }), 0, 1.02, 0, -Math.PI / 2);
  liquid.castShadow = false; g.userData.liquid = liquid;
  if (art) {
    const foam = mat(0xfff0d8, { roughness: 0.5 }), latte = new THREE.Group();
    [[0.36, 0], [0.24, 0.008], [0.12, 0.016]].forEach(([s, y], i) => {
      const h = add(latte, new THREE.ShapeGeometry(heartShape(s), 24), i % 2 ? mat(drink, { roughness: 0.25 }) : foam, 0, 1.03 + y, 0.03, -Math.PI / 2);
      h.castShadow = false;
    });
    g.add(latte); g.userData.art = latte;
  }
  return g;
}
const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.24, roughness: 0.05, clearcoat: 1, depthWrite: false });
function tumbler({ layers, ice = true, cream = false, drizzle = 0x8a4a1c, straw = PALETTE.pink, garnish }) {
  const g = new THREE.Group(), R = y => 0.52 + y * 0.115;
  let y = 0.1;
  for (const [h, c] of layers) { add(g, cyl(R(y + h) - 0.035, R(y) - 0.035, h, 48), mat(c, { roughness: 0.3 }), 0, y + h / 2, 0); y += h; }
  if (ice) for (const [x, z, r] of [[-0.26, 0.2, 0.4], [0.24, -0.06, 1.1], [-0.05, -0.3, 0.2], [0.12, 0.34, 0.8]]) add(g, box(0.34, 0.34, 0.34, 0.07), mat(0xffffff, { transparent: true, opacity: 0.62, roughness: 0.1 }), x, y + 0.02, z, r, r * 2, 0.3);
  if (cream) {
    const w = mat(0xfff8ec, { roughness: 0.55 });
    [[0.62, 0.05, 0.16], [0.5, 0.27, 0.15], [0.35, 0.48, 0.13], [0.18, 0.66, 0.11]].forEach(([r, h, t], i) => add(g, new THREE.TorusGeometry(r * 0.68, t + r * 0.16, 14, 40), w, i * 0.02, y + h + 0.06, 0, Math.PI / 2));
    add(g, new THREE.ConeGeometry(0.13, 0.3, 20), w, 0.03, y + 0.92, 0, 0, 0, -0.2);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; add(g, new THREE.CapsuleGeometry(0.035, 0.3, 4, 8), glaze(drizzle), Math.cos(a) * 0.4, y + 0.42, Math.sin(a) * 0.4, Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7 + Math.PI); }
    for (let i = 0; i < 8; i++) { const a = i * 2.4; add(g, new THREE.CapsuleGeometry(0.03, 0.22 + 0.2 * ((i * 7) % 3) / 3, 4, 8), glaze(drizzle), Math.cos(a) * (R(y) - 0.05), y - 0.2, Math.sin(a) * (R(y) - 0.05)); }
  }
  add(g, lathe([[0, 0], [0.5, 0], [0.54, 0.06], [R(y + 0.22), y + 0.22], [R(y + 0.22) - 0.03, y + 0.22], [0.5, 0.09], [0, 0.09]], 64), glass).castShadow = false;
  if (straw) add(g, cyl(0.055, 0.055, 1.9, 16), mat(straw), 0.3, y + 0.55, -0.12, 0.1, 0, -0.2);
  if (garnish) garnish(g, y);
  return g;
}

// ── Cakes and food ───────────────────────────────────────────
function wedge(r, h, m, y, angle = 0.86) {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 0, r, -angle / 2, angle / 2, false); s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: h - 0.05, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 24 });
  g.rotateX(-Math.PI / 2); g.translate(-r * 0.55, y + 0.025, 0);
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; return mesh;
}
function strawberry() {
  const g = new THREE.Group(), red = glaze(0xe2384a);
  add(g, lathe([[0, 0], [0.09, 0.04], [0.2, 0.2], [0.24, 0.34], [0.2, 0.44], [0, 0.48]], 28), red);
  for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 0.1 + (i / 16) * 0.3, r = 0.13 + 0.1 * Math.sin(y * 4.4); add(g, ball(0.014, 8), mat(0xffd98a), Math.cos(a) * r, y, Math.sin(a) * r); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; add(g, new THREE.ConeGeometry(0.05, 0.2, 8), mat(PALETTE.leaf), Math.cos(a) * 0.1, 0.48, Math.sin(a) * 0.1, Math.sin(a) * 1.3, 0, -Math.cos(a) * 1.3); }
  return g;
}
function slice(rows, top) {
  const g = new THREE.Group(); let y = 0.06;
  add(g, cyl(1.25, 1.1, 0.07, 56), glaze(PALETTE.white), 0, 0.03, 0);
  for (const [h, c, r = 1.75] of rows) { g.add(wedge(r, h, mat(c, { roughness: 0.75 }), y)); y += h; }
  top?.(g, y); g.children.forEach((m, i) => { if (i) m.rotation.y ||= 0; });
  const o = new THREE.Group(); g.rotation.y = -0.55; o.add(g); return o;
}
const bun = (r, h, c) => lathe([[0, 0], [r * 0.92, 0], [r, h * 0.22], [r * 0.96, h * 0.55], [r * 0.7, h * 0.88], [r * 0.32, h], [0, h * 1.02]], 48);

export const FOODS = {
  cappuccino: () => cup(),
  espresso: () => cup({ drink: 0x3b1a0d, art: false }),
  hotchocolate: () => cup({ drink: 0x6a3218, color: PALETTE.pinkSoft }),
  tea: () => { const g = cup({ drink: 0xc9742a, art: false }); add(g, cyl(0.2, 0.2, 0.03, 24), mat(0xf6d24c), 0.2, 1.05, 0.2); return g; },
  matcha: () => cup({ drink: 0x9ab85e, color: 0xeaf0dc }),
  latte: () => tumbler({ layers: [[0.55, 0xf7e4c8], [0.45, 0xdcab78], [0.6, 0x8a4b26]] }),
  icedcoffee: () => tumbler({ layers: [[1.55, 0x5b2a14]], straw: PALETTE.sage }),
  frappe: () => tumbler({ layers: [[0.35, 0xb8743a], [1.2, 0xe2b683]], ice: false, cream: true }),
  mocha: () => tumbler({ layers: [[0.5, 0x4a2112], [1.0, 0x9b6440]], ice: false, cream: true, drizzle: 0x3b1a0d }),
  juice: () => tumbler({ layers: [[1.5, 0xf6a13a]], garnish: (g, y) => add(g, cyl(0.34, 0.34, 0.07, 32), mat(0xffb84d), -0.5, y + 0.22, 0.3, Math.PI / 2, 0, 0.5) }),
  croissant: () => wrap(rolled({})),
  chocolatine: () => { const g = wrap(rolled({ length: 1.9, bend: 0.02, radius: 0.62, layers: 4, squash: 0.72, pinch: 7 })); for (const z of [-0.22, 0.22]) add(g, new THREE.CapsuleGeometry(0.1, 1.86, 6, 12), glaze(0x3b1a0d), 0, 0.42, z, 0, 0, Math.PI / 2); return g; },
  roll: () => {
    const g = new THREE.Group();
    const m = rolled({ length: 1.7, bend: 0.02, radius: 0.72, layers: 6, squash: 0.86, pinch: 3.2, dark: 0xb5662a, lite: 0xf9cf82 }); m.castShadow = true; g.add(m);
    for (let i = 0; i < 26; i++) add(g, ball(0.028, 6), mat(0xfffaf0), Math.sin(i * 5.1) * 0.62, 1.2 - 0.18 * Math.abs(Math.sin(i * 5.1)) - 0.12 * Math.abs(Math.cos(i * 3.7)), Math.cos(i * 3.7) * 0.4);
    return g;
  },
  strawberrycake: () => slice([[0.26, 0xf8d694], [0.24, 0xfff6ea, 1.77], [0.26, 0xf8d694], [0.18, 0xfff6ea, 1.79]], (g, y) => {
    for (const x of [-0.5, -0.1, 0.3, 0.62]) add(g, ball(0.095, 16), glaze(0xe2384a), x, 0.44, 0.14 + (x + 0.95) * 0.37);
    const cr = mat(0xfff8ee); add(g, new THREE.TorusGeometry(0.17, 0.1, 12, 28), cr, 0.42, y + 0.06, 0, Math.PI / 2); add(g, new THREE.ConeGeometry(0.16, 0.24, 20), cr, 0.42, y + 0.2, 0);
    const s = strawberry(); s.scale.setScalar(1.05); s.position.set(-0.05, y - 0.02, 0); g.add(s);
  }),
  chocolatecake: () => slice([[0.24, 0x5a2a16], [0.1, 0xa8683c, 1.77], [0.24, 0x5a2a16], [0.1, 0xa8683c, 1.77], [0.24, 0x5a2a16], [0.14, 0x34170c, 1.8]], (g, y) => {
    const c = glaze(0x3f1c0f); for (const [r, h] of [[0.2, 0.05], [0.13, 0.17]]) add(g, new THREE.TorusGeometry(r, 0.1, 12, 28), c, 0.35, y + h, 0, Math.PI / 2);
    add(g, ball(0.13), glaze(0xd42f43), 0.35, y + 0.34, 0);
  }),
  cheesecake: () => slice([[0.16, 0xa8662f], [0.62, 0xffe9b8, 1.74], [0.1, 0x9b5a24, 1.76]]),
  sandwich: () => {
    const g = new THREE.Group(), tri = (h, m, y, k = 1) => { const s = new THREE.Shape(); s.moveTo(-1 * k, -0.62 * k); s.lineTo(1 * k, -0.62 * k); s.lineTo(0, 0.86 * k); const e = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 4 }); e.rotateX(-Math.PI / 2); add(g, e, m, 0, y, 0); };
    let y = 0.05; for (const [h, c, k] of [[0.2, 0xf3cf95, 1], [0.05, 0x8cbf57, 1.09], [0.12, 0xe4584a, 0.98], [0.07, 0xffc94d, 1.05], [0.2, 0xf3cf95, 1], [0.05, 0x8cbf57, 1.08], [0.14, 0xf0a59b, 1.0], [0.2, 0xe7b975, 1]]) { tri(h, mat(c), y, k); y += h + 0.05; }
    add(g, cyl(0.022, 0.022, 0.8, 10), mat(0xd9a566), 0, y + 0.25, 0); add(g, ball(0.11), glaze(0x7fae4c), 0, y + 0.28, 0); add(g, ball(0.07), glaze(PALETTE.pink), 0, y + 0.66, 0);
    const o = new THREE.Group(); g.rotation.y = 0.35; o.add(g); return o;
  },
  burger: () => {
    const g = new THREE.Group(); add(g, bun(0.95, 0.34), glaze(0xd99243)); 
    const leaf = new THREE.TorusGeometry(0.86, 0.13, 10, 60); const p = leaf.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * 0.5 + Math.sin(Math.atan2(p.getY(i), p.getX(i)) * 11) * 0.06); leaf.computeVertexNormals();
    add(g, cyl(0.98, 0.98, 0.26, 48), mat(0x6b3219), 0, 0.5, 0); add(g, box(1.42, 0.06, 1.42, 0.03), glaze(0xffc23f), 0, 0.66, 0, 0, 0.78);
    add(g, cyl(0.8, 0.8, 0.12, 40), glaze(0xe2473f), 0, 0.75, 0); add(g, leaf, mat(0x8cc052), 0, 0.86, 0, Math.PI / 2); add(g, cyl(0.8, 0.8, 0.08, 32), mat(0x8cc052), 0, 0.86, 0);
    add(g, bun(1.0, 0.72), glaze(0xe09a48), 0, 0.92, 0);
    for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.12 + i * 0.027; add(g, ball(0.04, 10), mat(0xfff3d6), Math.cos(a) * r, 0.92 + 0.72 * Math.sqrt(Math.max(0, 1 - (r / 0.98) ** 2.4)) + 0.01, Math.sin(a) * r).scale.y = 0.6; }
    return g;
  },
  fries: () => { const g = new THREE.Group(); for (let i = 0; i < 24; i++) add(g, box(0.15, 1.3 + ((i * 7) % 5) * 0.12, 0.15, 0.03), mat(0xffcf5c), ((i % 6) - 2.5) * 0.19, 1.25, (Math.floor(i / 6) - 1.5) * 0.15, (i % 3 - 1) * 0.05, 0, ((i % 6) - 2.5) * -0.05); add(g, cyl(0.86, 0.6, 1.0, 40), mat(PALETTE.pink), 0, 0.5, 0).scale.z = 0.6; return g; },
  cookie: () => { const g = new THREE.Group(); const o = (y, r) => { add(g, lathe([[0, 0], [0.85, 0], [0.95, 0.1], [0.85, 0.22], [0.4, 0.27], [0, 0.27]], 40), mat(0xd59a55), 0, y, 0, 0, r); for (let i = 0; i < 9; i++) { const a = i * 2.4 + r, q = 0.16 + i * 0.075; add(g, ball(0.1, 12), glaze(0x43200f), Math.cos(a) * q, y + 0.25 - q * 0.06, Math.sin(a) * q); } }; o(0, 0); o(0.27, 1); o(0.54, 2); return g; },
  donut: () => { const g = new THREE.Group(); add(g, new THREE.TorusGeometry(0.66, 0.36, 24, 56), mat(0xe0a356), 0, 0.36, 0, Math.PI / 2); const t = add(g, new THREE.TorusGeometry(0.66, 0.375, 24, 56), glaze(PALETTE.pink), 0, 0.42, 0, Math.PI / 2); t.scale.set(0.98, 0.98, 0.88); for (let i = 0; i < 34; i++) { const a = i * 2.4, q = 0.66 + Math.sin(i * 1.7) * 0.22; add(g, new THREE.CapsuleGeometry(0.025, 0.09, 3, 6), mat([0xffffff, 0x8fb08c, 0xffcf5c, 0xd98a3d][i % 4]), Math.cos(a) * q, 0.42 + Math.sqrt(0.108 - (q - 0.66) ** 2) + 0.01, Math.sin(a) * q, Math.PI / 2, 0, i); } return g; },
  muffin: () => { const g = new THREE.Group(); const w = add(g, cyl(0.7, 0.5, 0.75, 28), mat(PALETTE.pinkSoft, { flatShading: true }), 0, 0.38, 0); add(g, ball(0.86), mat(0xcf8d49), 0, 0.86, 0).scale.y = 0.66; for (let i = 0; i < 10; i++) { const a = i * 2.4, q = 0.1 + i * 0.07; add(g, ball(0.09, 12), glaze(0x43200f), Math.cos(a) * q, 0.86 + 0.56 * Math.sqrt(1 - (q / 0.86) ** 2), Math.sin(a) * q); } return g; },
  pizza: () => { const g = new THREE.Group(); g.add(wedge(2, 0.16, mat(0xe3a855), 0, 0.9), wedge(1.82, 0.08, glaze(0xffcf5c), 0.15, 0.86)); for (const [x, z] of [[-0.2, 0.06], [0.3, -0.24], [0.36, 0.28]]) add(g, cyl(0.2, 0.2, 0.05, 28), glaze(0xd2452f), x, 0.27, z); for (const [x, z] of [[0, -0.12], [0.02, 0.24], [0.6, 0.02]]) add(g, ball(0.08, 10), mat(PALETTE.leaf), x, 0.26, z).scale.y = 0.4; const c = add(g, new THREE.TorusGeometry(1.86, 0.15, 14, 30, 0.9), mat(0xd18c3d), -1.1, 0.14, 0, Math.PI / 2, 0, -0.45); return g; }
};

export function bean() {
  const g = new THREE.Group(), m = glaze(0x55290f);
  add(g, ball(0.5), m).scale.set(1, 0.62, 0.74);
  const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 8 - 1; pts.push(new THREE.Vector3(t * 0.47, 0.3 * Math.sqrt(Math.max(0, 1 - t * t * 0.96)) + 0.01, Math.sin(t * 3) * 0.06)); }
  add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.032, 8), mat(0x2b1207));
  return g;
}

// ── The waiter bear ──────────────────────────────────────────
export function bear() {
  const g = new THREE.Group(), fur = mat(0x9c6a45, { roughness: 0.9 }), pale = mat(0xf4d6ae, { roughness: 0.9 }), dark = mat(0x35190d, { roughness: 0.35 });
  const body = new THREE.Group(); g.add(body);
  add(body, lathe([[0, 0], [0.34, 0.02], [0.44, 0.22], [0.42, 0.5], [0.28, 0.78], [0, 0.86]], 32), fur, 0, 0.14, 0);
  add(body, lathe([[0.36, 0], [0.465, 0.2], [0.445, 0.42], [0.43, 0.44], [0.42, 0.42], [0.36, 0]], 32), mat(PALETTE.sage), 0, 0.15, 0);
  add(body, box(0.26, 0.17, 0.05, 0.04), mat(PALETTE.cream), 0, 0.42, 0.42, -0.1);
  const head = new THREE.Group(); head.position.y = 1.18; body.add(head);
  add(head, ball(0.44, 36), fur).scale.set(1.1, 0.95, 0.96);
  for (const s of [-1, 1]) {
    add(head, ball(0.15), fur, s * 0.34, 0.34, 0); add(head, ball(0.09), mat(PALETTE.pink), s * 0.34, 0.35, 0.09);
    add(head, ball(0.045), dark, s * 0.17, 0.05, 0.4); add(head, ball(0.014, 8), mat(0xffffff), s * 0.155, 0.068, 0.44);
    add(head, ball(0.075), mat(0xf0959f), s * 0.29, -0.08, 0.33).scale.z = 0.4;
  }
  add(head, ball(0.17), pale, 0, -0.08, 0.36).scale.set(1.1, 0.8, 0.7); add(head, ball(0.058), dark, 0, -0.02, 0.48).scale.set(1.25, 0.85, 0.8);
  add(head, cyl(0.2, 0.24, 0.12, 28), mat(PALETTE.cream), 0, 0.45, 0); add(head, ball(0.22), mat(PALETTE.cream), 0, 0.53, 0).scale.y = 0.55;
  const arm = (s) => { const a = new THREE.Group(); a.position.set(s * 0.38, 0.72, 0.05); add(a, new THREE.CapsuleGeometry(0.1, 0.24, 6, 14), fur, 0, -0.14, 0); body.add(a); return a; };
  const L = arm(-1), R = arm(1); L.rotation.z = -0.35; R.rotation.set(-1.5, 0, 0.1);
  const tray = new THREE.Group(); tray.position.set(0.4, 0.84, 0.44); add(tray, cyl(0.32, 0.29, 0.035, 36), mat(PALETTE.metal, { metalness: 0.5, roughness: 0.3 }));
  const c = cup({ plate: false }); c.scale.setScalar(0.17); c.position.y = 0.01; tray.add(c); body.add(tray);
  const foot = (s) => add(g, ball(0.14), fur, s * 0.18, 0.09, 0.08); const fl = foot(-1), fr = foot(1); fl.scale.set(1, 0.7, 1.3); fr.scale.set(1, 0.7, 1.3);
  Object.assign(g.userData, { body, head, L, fl, fr });
  g.userData.step = (t, moving) => {
    const s = Math.sin(t * 11), k = moving ? 1 : 0;
    body.position.y = k * Math.abs(s) * 0.07 + (1 - k) * Math.sin(t * 2) * 0.012; body.rotation.z = k * s * 0.06; head.rotation.z = -k * s * 0.04 + (1 - k) * Math.sin(t * 1.3) * 0.05;
    fl.position.z = 0.08 + k * s * 0.17; fr.position.z = 0.08 - k * s * 0.17; fl.position.y = 0.09 + k * Math.max(0, s) * 0.08; fr.position.y = 0.09 + k * Math.max(0, -s) * 0.08; L.rotation.x = k * s * 0.6;
  };
  return g;
}

// ── The cafe room, with all 12 tables ────────────────────────
export const TABLE_POS = {};
[-1.05, 1.95, 4.95].forEach((z, r) => [-4.75, -1.55, 1.65, 4.85].forEach((x, c) => { TABLE_POS['T' + (r * 4 + c + 1)] = [x, z]; }));

function plantPot(h = 1, pot = PALETTE.white) {
  const g = new THREE.Group(); add(g, cyl(0.26, 0.19, 0.4, 24), mat(pot), 0, 0.2, 0); add(g, cyl(0.23, 0.23, 0.02, 20), mat(0x4a2c18), 0, 0.4, 0);
  for (let i = 0; i < 13; i++) { const a = i * 2.4, k = 0.35 + (i % 4) * 0.2; const l = add(g, ball(0.2, 12), mat(i % 3 ? PALETTE.leaf : 0x86b56c), Math.cos(a) * k * 0.55 * h, 0.55 + (1.35 - k) * 0.75 * h, Math.sin(a) * k * 0.55 * h, Math.sin(a) * 0.9, -a, Math.cos(a) * -0.9 + 1.2); l.scale.set(1.5 * h, 0.2, 0.62); }
  return g;
}
function chair(c) {
  const g = new THREE.Group(), w = mat(PALETTE.woodDark);
  add(g, box(0.62, 0.1, 0.6, 0.05), mat(c), 0, 0.56, 0); add(g, box(0.58, 0.05, 0.56, 0.02), w, 0, 0.49, 0);
  for (const [x, z] of [[-0.23, -0.22], [0.23, -0.22], [-0.23, 0.22], [0.23, 0.22]]) add(g, cyl(0.035, 0.028, 0.48, 10), w, x, 0.24, z);
  for (const x of [-0.24, 0, 0.24]) add(g, cyl(0.025, 0.025, 0.5, 8), w, x, 0.82, -0.27); add(g, box(0.6, 0.18, 0.07, 0.035), w, 0, 1.08, -0.27);
  return g;
}
function shelf(items) {
  const g = new THREE.Group(); add(g, box(2, 0.08, 0.42, 0.03), mat(PALETTE.wood));
  for (let i = 0; i < items; i++) { const x = -0.8 + i * (1.6 / (items - 1)); if (i % 4 === 3) { const p = plantPot(0.5); p.scale.setScalar(0.55); p.position.set(x, 0.04, 0); g.add(p); } else add(g, i % 2 ? cyl(0.11, 0.1, 0.26, 20) : box(0.2, 0.34, 0.2, 0.04), mat([PALETTE.pink, PALETTE.white, PALETTE.sage][i % 3]), x, i % 2 ? 0.17 : 0.21, 0); }
  return g;
}
function floorTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), n = 12, h = 1024 / n;
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { let p = -rnd() * 300; while (p < 1024) { const w = 260 + rnd() * 160; x.fillStyle = `hsl(${27 + rnd() * 4},${50 + rnd() * 8}%,${61 + rnd() * 7}%)`; x.fillRect(p, i * h, w, h); x.strokeStyle = 'rgba(120,66,28,.3)'; x.lineWidth = 2.5; x.strokeRect(p, i * h, w, h); x.strokeStyle = 'rgba(140,80,40,.1)'; for (let k = 0; k < 4; k++) { const y = i * h + rnd() * h; x.beginPath(); x.moveTo(p, y); x.bezierCurveTo(p + w / 3, y + 8, p + w / 1.5, y - 8, p + w, y); x.stroke(); } p += w; } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function boardTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 400; const x = c.getContext('2d');
  x.fillStyle = '#3d2c24'; x.fillRect(0, 0, 512, 400); x.fillStyle = '#fbe8cf'; x.font = "64px 'Titan One', sans-serif"; x.textAlign = 'center'; x.fillText('Menu', 256, 84);
  x.strokeStyle = '#f4a9b9'; x.lineWidth = 6; x.lineCap = 'round'; for (let i = 0; i < 6; i++) { x.strokeStyle = i % 2 ? '#d9bfa0' : '#f4a9b9'; x.beginPath(); x.moveTo(60, 140 + i * 42); x.lineTo(280 + (i * 53) % 90, 140 + i * 42); x.stroke(); x.strokeStyle = '#8fb08c'; x.beginPath(); x.moveTo(400, 140 + i * 42); x.lineTo(450, 140 + i * 42); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function room() {
  const root = new THREE.Group(), parts = [], tables = {};
  const part = (g, from = 'down') => { const b = bake(g); b.userData.home = b.position.clone(); b.userData.from = from; root.add(b); parts.push(b); return b; };
  const at = (g, x, y, z, ry = 0) => { g.position.set(x, y, z); g.rotation.y = ry; return g; };

  // Floor and base
  let g = new THREE.Group(); add(g, box(14.6, 0.5, 13.4, 0.2), mat(PALETTE.cocoa), 0, -0.36, 0);
  const f = add(g, new THREE.PlaneGeometry(13.9, 12.7), new THREE.MeshPhysicalMaterial({ map: floorTexture(), roughness: 0.55, clearcoat: 0.2 }), 0.15, -0.1, 0.15, -Math.PI / 2); f.castShadow = false;
  part(g, 'up');
  // Back wall
  g = new THREE.Group(); add(g, box(14.6, 5.2, 0.35, 0.08), mat(PALETTE.wall), 0, 2.45, -6.5); add(g, box(14.2, 1.15, 0.1, 0.02), mat(PALETTE.sage), 0.1, 0.5, -6.29); add(g, box(14.2, 0.1, 0.18, 0.03), mat(PALETTE.white), 0.1, 1.1, -6.27); add(g, box(14.75, 0.22, 0.5, 0.08), mat(PALETTE.sageDark), 0, 5.12, -6.5);
  for (let i = 0; i < 22; i++) add(g, box(0.035, 0.95, 0.03, 0.01), mat(PALETTE.sageDark), -6.7 + i * 0.64, 0.48, -6.23); part(g);
  // Left wall with arched window
  g = new THREE.Group(); add(g, box(0.35, 5.2, 13.3, 0.08), mat(PALETTE.wall), -7.1, 2.45, 0); add(g, box(0.1, 1.15, 12.9, 0.02), mat(PALETTE.sage), -6.89, 0.5, 0.1); add(g, box(0.18, 0.1, 12.9, 0.03), mat(PALETTE.white), -6.87, 1.1, 0.1); add(g, box(0.5, 0.22, 13.45, 0.08), mat(PALETTE.sageDark), -7.1, 5.12, 0);
  const arch = (r, h) => { const s = new THREE.Shape(); s.moveTo(-r, 0); s.lineTo(-r, h); s.absarc(0, h, r, Math.PI, 0, true); s.lineTo(r, 0); s.lineTo(-r, 0); return s; };
  for (const z of [-2.7, 2.9]) {
    add(g, new THREE.ExtrudeGeometry(arch(1.02, 1.55), { depth: 0.12, bevelEnabled: false, curveSegments: 28 }), mat(PALETTE.sageDark), -6.9, 1.6, z, 0, Math.PI / 2);
    add(g, new THREE.ExtrudeGeometry(arch(0.86, 1.52), { depth: 0.14, bevelEnabled: false, curveSegments: 28 }), new THREE.MeshPhysicalMaterial({ color: 0xffefc9, emissive: 0xffd9a0, emissiveIntensity: 0.55, roughness: 0.3 }), -6.89, 1.72, z, 0, Math.PI / 2);
    add(g, box(0.06, 2.5, 0.07, 0.02), mat(PALETTE.sageDark), -6.73, 2.9, z); add(g, box(0.06, 0.07, 1.7, 0.02), mat(PALETTE.sageDark), -6.73, 2.7, z); add(g, box(0.42, 0.09, 2.3, 0.03), mat(PALETTE.white), -6.75, 1.58, z);
  } part(g);
  // Counter, espresso machine and pastry case
  g = new THREE.Group(); add(g, box(7.6, 1.15, 1.1, 0.08), mat(PALETTE.sage), 0, 0.48, 0); add(g, box(7.8, 0.14, 1.32, 0.06), mat(PALETTE.wood), 0, 1.12, 0);
  for (let i = 0; i < 19; i++) add(g, box(0.22, 0.86, 0.06, 0.03), mat(PALETTE.sageDark), -3.55 + i * 0.395, 0.46, 0.55); part(at(g, 2.1, 0, -4.35));
  g = new THREE.Group(); add(g, box(1.5, 0.95, 0.85, 0.16), glaze(PALETTE.pink), 0, 0.5, 0); add(g, box(1.6, 0.12, 0.92, 0.05), mat(PALETTE.metal, { metalness: 0.6, roughness: 0.25 }), 0, 1.0, 0); add(g, box(1.2, 0.4, 0.1, 0.05), mat(PALETTE.metal, { metalness: 0.6, roughness: 0.25 }), 0, 0.42, 0.42);
  for (const x of [-0.35, 0.35]) { add(g, cyl(0.09, 0.09, 0.16, 18), mat(PALETTE.cocoa), x, 0.42, 0.52); add(g, cyl(0.03, 0.03, 0.34, 10), mat(PALETTE.cocoa), x, 0.42, 0.72, Math.PI / 2); add(g, cyl(0.1, 0.08, 0.14, 18), glaze(PALETTE.white), x, 0.1, 0.56); }
  for (let i = 0; i < 5; i++) add(g, cyl(0.12, 0.09, 0.15, 18), glaze(PALETTE.white), -0.55 + i * 0.28, 1.14, 0); part(at(g, -0.3, 1.2, -4.4));
  g = new THREE.Group(); add(g, box(2.3, 0.18, 0.95, 0.05), mat(PALETTE.wood), 0, 0.09, 0); add(g, box(2.3, 0.1, 0.95, 0.04), mat(PALETTE.wood), 0, 1.02, 0); add(g, box(2.2, 0.8, 0.88, 0.04), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, roughness: 0.05, depthWrite: false }), 0, 0.58, 0); add(g, box(2.1, 0.03, 0.7, 0.01), mat(PALETTE.white), 0, 0.58, 0);
  ['croissant', 'donut', 'strawberrycake', 'croissant'].forEach((n, i) => { const d = FOODS[n](); d.scale.setScalar(0.2); d.position.set(-0.78 + i * 0.52, 0.19, 0.1); g.add(d); });
  ['muffin', 'chocolatecake', 'croissant', 'muffin'].forEach((n, i) => { const d = FOODS[n](); d.scale.setScalar(0.17); d.position.set(-0.78 + i * 0.52, 0.61, 0.1); g.add(d); }); part(at(g, 3.7, 1.2, -4.35));
  g = new THREE.Group(); add(g, box(0.5, 0.36, 0.42, 0.06), mat(PALETTE.cocoa), 0, 0.2, 0); add(g, box(0.52, 0.36, 0.05, 0.02), mat(PALETTE.cream), 0, 0.5, 0.05, -0.3); part(at(g, 1.55, 1.2, -4.25));
  // Wall pieces
  g = new THREE.Group(); add(g, box(2.7, 2.1, 0.12, 0.05), mat(PALETTE.woodDark)); const bd = add(g, new THREE.PlaneGeometry(2.48, 1.9), new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.9 }), 0, 0, 0.075); bd.castShadow = false; part(at(g, 1.0, 3.35, -6.24));
  part(at(shelf(8), 3.8, 3.05, -6.08)); part(at(shelf(7), 3.8, 4.05, -6.08)); part(at(shelf(7), -1.95, 3.4, -6.08));
  g = new THREE.Group(); add(g, box(1.5, 3, 0.16, 0.06), mat(PALETTE.woodDark), 0, 1.4, 0); add(g, box(1.24, 2.8, 0.2, 0.05), mat(PALETTE.pink), 0, 1.34, 0.02); add(g, box(0.8, 1.0, 0.24, 0.05), mat(0xffefc9), 0, 1.98, 0.02); add(g, ball(0.08), mat(PALETTE.caramel), 0.46, 1.2, 0.18); part(at(g, -5.2, 0, -6.2));
  g = new THREE.Group(); for (const [y, z, w, c] of [[3.4, 0.2, 0.8, PALETTE.pink], [2.6, 0.5, 0.55, PALETTE.caramel], [3.5, 5.3, 0.7, PALETTE.sage]]) { add(g, box(0.08, w * 1.2, w, 0.03), mat(PALETTE.woodDark), -6.86, y, z); add(g, box(0.1, w, w * 0.8, 0.02), mat(PALETTE.cream), -6.85, y, z); add(g, ball(w * 0.2, 20), mat(c), -6.8, y, z).scale.x = 0.2; } part(g);
  // Bench along the window
  g = new THREE.Group(); add(g, box(0.95, 0.5, 8.9, 0.1), mat(PALETTE.wood), 0, 0.2, 0); for (let i = 0; i < 3; i++) { add(g, box(0.98, 0.24, 2.88, 0.11), mat(PALETTE.pink), 0.02, 0.55, -2.95 + i * 2.95); add(g, box(0.28, 0.85, 2.84, 0.13), mat(PALETTE.pink), -0.36, 1.02, -2.95 + i * 2.95); } part(at(g, -6.3, 0, 1.95));
  // Plants and lamps
  part(at(plantPot(1.6), 6.4, 0, -5.5)); part(at(plantPot(1.3, PALETTE.pink), -6.3, 0, -3.7));
  for (const x of [0.1, 2.1, 4.1]) { g = new THREE.Group(); add(g, cyl(0.015, 0.015, 1.4, 6), mat(PALETTE.cocoa), 0, 0.9, 0); add(g, lathe([[0.05, 0.36], [0.12, 0.34], [0.36, 0], [0.34, 0], [0.1, 0.3]], 32), mat(PALETTE.caramel, { side: THREE.DoubleSide })); add(g, ball(0.12), new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0xffd58a, emissiveIntensity: 1.6 }), 0, 0.05, 0); part(at(g, x, 3.75, -4.2)); }
  // Tables
  for (const [id, [x, z]] of Object.entries(TABLE_POS)) {
    g = new THREE.Group(); const c = +id.slice(1) % 2 ? PALETTE.sage : PALETTE.caramel, bench = x < -4;
    add(g, cyl(0.78, 0.78, 0.09, 44), mat(0xdba56a), 0, 0.96, 0); add(g, cyl(0.8, 0.8, 0.04, 44), mat(PALETTE.woodDark), 0, 0.9, 0); add(g, cyl(0.07, 0.07, 0.9, 16), mat(PALETTE.cocoa), 0, 0.45, 0); add(g, cyl(0.36, 0.42, 0.07, 28), mat(PALETTE.cocoa), 0, -0.05, 0);
    g.add(at(chair(c), 1.0, -0.1, 0, -Math.PI / 2)); g.add(bench ? at(chair(c), 0, -0.1, 1.05, Math.PI) : at(chair(c), -1.0, -0.1, 0, Math.PI / 2));
    add(g, box(0.05, 0.24, 0.2, 0.02), mat(PALETTE.white), 0.28, 1.12, -0.25, 0, 0.6); add(g, box(0.06, 0.12, 0.12, 0.01), mat(PALETTE.cocoa), 0.285, 1.13, -0.247, 0, 0.6);
    const t = part(at(g, x, 0, z)); t.userData.table = id;
    const food = new THREE.Group(); const k = cup(); k.scale.setScalar(0.24); k.position.set(-0.22, 1.0, 0.2); const d = FOODS[['croissant', 'strawberrycake', 'donut', 'muffin'][+id.slice(1) % 4]](); d.scale.setScalar(0.2); d.position.set(0.24, 1.0, 0.24); food.add(k, d); const fb = bake(food); fb.visible = false; t.add(fb);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.58, 56), new THREE.MeshBasicMaterial({ color: PALETTE.pink, transparent: true, opacity: 0 })); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.07; t.add(ring);
    tables[id] = { group: t, food: fb, ring };
  }
  return { root, parts, tables };
}
export { THREE };
