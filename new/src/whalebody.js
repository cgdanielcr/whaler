// The shape of each kind of whale, lofted from the measure of the living
// animal: how broad she is and where her back and belly run, station by
// station from snout to small. The right whale and the bowhead with their
// great arched jaws; the sperm whale's blunt head, a third of her length,
// and her knuckled back; the humpback's long knobbed flippers; the finback
// lean as a knife. Colours are laid on by hand: pale bellies, scars, callosities.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from './world.js';

// [along her, half breadth, back, belly]
const FORMS = {
  right: [[5.3, 0.25, 0.1, -0.5], [5.0, 0.7, 0.45, -0.9], [4.3, 1.15, 0.85, -1.15], [3.2, 1.55, 1.05, -1.3], [1.6, 1.85, 1.2, -1.35], [-0.2, 1.75, 1.15, -1.25], [-2.0, 1.25, 0.85, -0.9], [-3.6, 0.65, 0.5, -0.5], [-4.8, 0.3, 0.28, -0.26], [-5.6, 0.14, 0.14, -0.14]],
  bowhead: [[5.2, 0.3, 0.2, -0.6], [4.9, 0.8, 0.7, -1.05], [4.1, 1.25, 1.2, -1.3], [3.0, 1.55, 1.25, -1.4], [2.0, 1.75, 1.05, -1.4], [0.6, 1.95, 1.25, -1.4], [-1.2, 1.6, 1.1, -1.15], [-3.0, 0.9, 0.65, -0.65], [-4.6, 0.36, 0.3, -0.28], [-5.6, 0.14, 0.14, -0.14]],
  sperm: [[5.7, 0.62, 0.62, -0.35], [5.6, 1.0, 1.0, -0.62], [4.8, 1.2, 1.2, -0.78], [3.2, 1.3, 1.22, -0.85], [1.8, 1.4, 1.12, -1.1], [0.2, 1.42, 1.1, -1.15], [-1.4, 1.15, 1.0, -0.95], [-2.3, 0.92, 1.05, -0.75], [-3.4, 0.62, 0.62, -0.52], [-4.7, 0.3, 0.32, -0.28], [-5.6, 0.14, 0.14, -0.14]],
  humpback: [[5.2, 0.3, 0.1, -0.35], [4.6, 0.8, 0.4, -0.8], [3.4, 1.25, 0.75, -1.25], [1.6, 1.55, 1.05, -1.4], [-0.2, 1.4, 1.05, -1.15], [-1.5, 1.05, 1.0, -0.85], [-3.2, 0.58, 0.55, -0.48], [-4.7, 0.28, 0.27, -0.25], [-5.6, 0.14, 0.14, -0.14]],
  finback: [[6.4, 0.12, 0.0, -0.2], [5.4, 0.55, 0.35, -0.55], [3.8, 0.95, 0.7, -0.95], [1.6, 1.15, 0.92, -1.05], [-0.8, 1.05, 0.88, -0.85], [-3.0, 0.68, 0.62, -0.55], [-4.8, 0.32, 0.3, -0.28], [-6.0, 0.13, 0.13, -0.13]],
};
const COATS = {
  right: { back: 0x23292f, belly: 0x3a434a }, bowhead: { back: 0x262e36, belly: 0x323b43 }, sperm: { back: 0x4e4b4a, belly: 0x77736c },
  humpback: { back: 0x2f373f, belly: 0xb9bfc0 }, finback: { back: 0x4c545c, belly: 0xc4c8c6 },
};
const PALE = new THREE.Color(0xd8d6c8), SCAR = new THREE.Color(0x9c9a93), CRUST = new THREE.Color(0xc9bfa2);
const ROUND = 16, SUB = 4;

function paint(g, fn) {
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { fn(c, p.getX(i), p.getY(i), p.getZ(i)); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}
// A flipper or fin: a thin lens along a line of [x, y, z, breadth].
function blade(line, colour, thick = 0.12) {
  const pos = [], idx = [];
  line.forEach(([x, y, z, w]) => pos.push(x + w / 2, y, z, x + w * 0.1, y + thick * w, z, x - w / 2, y, z, x + w * 0.1, y - thick * w, z));
  for (let i = 0; i < line.length - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); idx.push(a, a + 4, b, b, a + 4, b + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return paint(g, (c) => c.copy(colour));
}

const cache = {};
export function whaleBody(kind) {
  if (cache[kind]) return cache[kind];
  const form = FORMS[kind], coat = COATS[kind], back = new THREE.Color(coat.back), belly = new THREE.Color(coat.belly), rand = seeded(kind.length * 31), parts = [];
  const curve = new THREE.CatmullRomCurve3(form.map(([x, w, t]) => new THREE.Vector3(x, w, t))), under = new THREE.CatmullRomCurve3(form.map(([x, , , b]) => new THREE.Vector3(x, b, 0)));
  const n = (form.length - 1) * SUB, pos = [], idx = [], a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    curve.getPoint(i / n, a); under.getPoint(i / n, b);
    for (let k = 0; k < ROUND; k++) { const th = (k / ROUND) * Math.PI * 2, s = Math.sin(th), mid = (a.z + b.y) * 0.5; pos.push(a.x, mid + s * (s > 0 ? a.z - mid : mid - b.y), Math.cos(th) * a.y); }
  }
  const nose = pos.length / 3; pos.push(form[0][0] + 0.05, (form[0][2] + form[0][3]) / 2, 0);
  for (let k = 0; k < ROUND; k++) idx.push(nose, (k + 1) % ROUND, k);
  for (let i = 0; i < n; i++) for (let k = 0; k < ROUND; k++) { const p = i * ROUND + k, q = i * ROUND + ((k + 1) % ROUND); idx.push(p, q, p + ROUND, q, q + ROUND, p + ROUND); }
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setIndex(idx); body.computeVertexNormals();
  parts.push(paint(body, (c, x, y) => {
    c.copy(back).lerp(belly, THREE.MathUtils.smoothstep(-y, 0.1, 0.9)).multiplyScalar(0.88 + rand() * 0.24);
    if (kind === 'bowhead' && x > 3.6 && y < 0) c.lerp(PALE, 0.85);                 // her white chin
    if (kind === 'sperm' && rand() < 0.06) c.lerp(SCAR, 0.55);                       // the scars of squid and of other bulls
  }));
  const dark = back.clone().multiplyScalar(0.9);
  for (const s of [-1, 1]) {
    if (kind === 'humpback') parts.push(blade([[2.3, -0.5, s * 1.2, 1.1], [1.7, -0.6, s * 2.3, 0.95], [0.9, -0.65, s * 3.4, 0.75], [0.1, -0.6, s * 4.4, 0.3]], PALE));
    else parts.push(blade([[2.6, -0.6, s * 1.25, 1.1], [2.0, -0.85, s * 2.1, 1.0], [1.3, -1.0, s * 2.7, 0.35]], dark));
    if (kind === 'right' || kind === 'bowhead')                                       // the long bowed line of the lower lip
      parts.push(blade([[4.9, -0.2, s * 0.75, 0.3], [4.2, 0.35, s * 1.2, 0.5], [3.3, 0.35, s * 1.55, 0.5], [2.4, -0.3, s * 1.75, 0.3]], kind === 'right' ? dark : PALE.clone().lerp(back, 0.55), 0.5));
  }
  const lump = (x, y, z, r, colour, sx = 1.3, sy = 0.6) => { const g = new THREE.IcosahedronGeometry(r, 1); g.scale(sx, sy, 1); g.translate(x, y, z); parts.push(paint(g, (c) => c.copy(colour).multiplyScalar(0.85 + rand() * 0.3))); };
  if (kind === 'right') for (const [x, y, z, r] of [[4.9, 0.5, 0, 0.36], [4.2, 0.85, 0.15, 0.24], [3.7, 0.95, -0.15, 0.22], [4.2, 0.35, 0.95, 0.2], [4.2, 0.35, -0.95, 0.2], [3.2, 1.05, 0, 0.18]]) lump(x, y, z, r, CRUST);
  if (kind === 'sperm') { for (const [x, r] of [[-2.2, 0.42], [-2.95, 0.27], [-3.5, 0.2], [-4.0, 0.15]]) lump(x, 0.98 + (x + 2.2) * 0.3, 0, r, back, 1.4, 0.8); parts.push(blade([[4.9, -0.95, -0.14, 0.4], [4.9, -0.95, 0.14, 0.4]], PALE, 0.3)); }
  if (kind === 'humpback') { lump(-1.6, 1.08, 0, 0.4, back, 1.5, 0.7); for (let i = 0; i < 9; i++) lump(3.6 + (i % 5) * 0.3, 0.72 - (i % 5) * 0.13, ((i % 3) - 1) * 0.5, 0.09, back, 1, 1); }
  if (kind === 'finback') parts.push(paint(new THREE.ConeGeometry(0.4, 0.8, 4).scale(1, 1, 0.2).rotateZ(0.6).translate(-3.3, 0.95, 0), (c) => c.copy(dark)));
  return (cache[kind] = mergeGeometries(parts));
}

// Her flukes: two broad curved blades meeting at the notch, hung from the origin.
const flukes = {};
export function whaleFlukes(kind) {
  if (flukes[kind]) return flukes[kind];
  const c = new THREE.Color(COATS[kind].back), under = kind === 'humpback' ? PALE : c;
  return (flukes[kind] = mergeGeometries([-1, 1].flatMap((s) => [
    blade([[-0.2, 0, 0, 1.0], [-0.7, 0, s * 0.8, 1.35], [-1.35, 0.03, s * 1.7, 1.15], [-2.0, 0.08, s * 2.5, 0.75], [-2.6, 0.14, s * 3.05, 0.12]], c.clone().lerp(under, 0.15), 0.07)])));
}
