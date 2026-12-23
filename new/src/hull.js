// Her hull, lofted as a shipwright would draw it: a row of cross-sections
// from the transom to the stem, full amidships and fine at the ends, with a
// sheer that rises fore and aft, a raking stem and a counter over the rudder.
// She is planked in strakes of colour: copper below, black wales, the white
// band with its painted ports, black bulwarks and a brown rail.
import * as THREE from 'three';

const AFT = -7.3, FORE = 7.5, KEEL = -1.7, N = 40;
export const DECK_Y = 0.9;
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide, ...o });
const COPPER = mat(0x5d8f7a, { roughness: 0.5 }), BLACK = mat(0x221d1a, { roughness: 0.55 }), WHITE = mat(0xe4dac2), GOLD = mat(0xc79a3f);
const INNER = mat(0x6d7a5c), CAP = mat(0x5a3f2a), DECK = mat(0xb08a5e), SEAM = mat(0x6f5236), RUDDER = mat(0x3a2c22, { flatShading: true });
const clamp01 = (n) => Math.max(0, Math.min(1, n));

// Half her breadth at the rail, and how high the rail runs, at a point along her.
export function beam(x) {
  if (x > 1.6) return 1.98 * Math.pow(1 - Math.pow(clamp01((x - 1.6) / (FORE - 1.6)), 2.3), 0.78);
  if (x < -3) return 1.98 - 0.56 * Math.pow(clamp01((-3 - x) / 4.3), 1.7);
  return 1.98;
}
const sheer = (x) => 0.42 * Math.pow(clamp01(x / FORE), 2) + 0.26 * Math.pow(clamp01(x / AFT), 2);
export const railY = (x) => 1.42 + sheer(x);

// A point on her side: t from transom to stem, y the height. The stem rakes; the counter overhangs.
function side(t, y, inset = 0) {
  const nominal = AFT + (FORE - AFT) * t, low = clamp01((1.5 - y) / 3.2);
  const stern = AFT + 0.95 * Math.pow(clamp01((0.75 - y) / 1.1), 0.8), stem = FORE - 1.15 * low * low - 0.25 * low;
  const x = stern + (stem - stern) * t;
  const end = Math.pow(Math.abs(t * 2 - 1), t < 0.5 ? 4 : 2.6);                          // 0 amidships, 1 at the ends
  const h = clamp01((y - KEEL) / (0.75 + 0.25 * end - KEEL)), full = 4.2 - 3.1 * end;
  const tumble = 1 - 0.05 * clamp01((y - 0.6) / 1.1) * (1 - end);
  return [x, y, Math.max(0, beam(nominal) * (1 - Math.pow(1 - h, full)) * tumble - inset)];
}

// A strake: the skin of her side between two lines, each a height as a function of x along her.
function strake(low, high, rows, m, inset = 0) {
  const pos = [], idx = [];
  for (const s of [1, -1]) {
    const base = pos.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= N; i++) {
      const t = i / N, x = AFT + (FORE - AFT) * t, p = side(t, low(x) + ((high(x) - low(x)) * j) / rows, inset);
      pos.push(p[0], p[1], p[2] * s);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) {
      const a = base + j * (N + 1) + i, b = a + N + 1;
      idx.push(...(s > 0 ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}

// A flat strip across her, from one side to the other (the deck), or from outside to inside of the rail (the cap).
function across(y, from, to, m) {
  const pos = [], idx = [];
  const halves = from ? [1, -1] : [1];
  for (const s of halves) {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const t = i / N, x = AFT + (FORE - AFT) * t, yy = y(x), a = side(t, yy, to), b = from ? side(t, yy, from) : [a[0], yy, -a[2]];
      pos.push(a[0], yy, a[2] * s, b[0], yy, b[2] * s);
    }
    for (let i = 0; i < N; i++) { const a = base + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}

// skin: the smooth planking, to be left as it is. bits: her seams, ports, transom and rudder, which may be baked with the rest.
export function hull() {
  const skin = new THREE.Group(), g = new THREE.Group(), at = (y, k) => (x) => y + sheer(x) * k;
  skin.add(strake(at(KEEL, 0), at(0.02, 0), 7, COPPER), strake(at(0.02, 0), at(0.5, 0.75), 3, BLACK), strake(at(0.5, 0.75), at(0.9, 0.85), 2, WHITE),
    strake(at(0.9, 0.85), at(1.28, 1), 2, BLACK), strake(at(1.28, 1), at(1.34, 1), 1, GOLD), strake(at(1.34, 1), railY, 1, BLACK),
    strake(() => DECK_Y, railY, 1, INNER, 0.1), across(railY, -0.04, 0.16, CAP), across(() => DECK_Y, 0, 0.05, DECK));
  // Plank seams on the deck.
  for (let z = -1.6; z <= 1.61; z += 0.32) {
    let fore = 0; while (fore < 7 && beam(fore) - 0.15 > Math.abs(z)) fore += 0.2;
    const s = new THREE.Mesh(new THREE.BoxGeometry(fore + 7, 0.012, 0.025), SEAM); s.position.set((fore - 7) / 2, DECK_Y + 0.006, z); g.add(s);
  }
  // The transom, closing her stern, and the rudder under it.
  const tr = [], ys = [0.02, 0.3, 0.6, 0.9, 1.2, railY(AFT)];
  for (let i = 0; i < ys.length - 1; i++) {
    const a = side(0, ys[i]), b = side(0, ys[i + 1]);
    tr.push(...a, a[0], a[1], -a[2], ...b, ...b, a[0], a[1], -a[2], b[0], b[1], -b[2]);
  }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tr, 3)); tg.computeVertexNormals();
  g.add(new THREE.Mesh(tg, BLACK));
  const rud = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.9, 0.12), RUDDER); rud.position.set(-6.75, -0.7, 0); g.add(rud);
  // Painted ports along the white band: a whaler's bluff that she carried guns.
  for (let x = -5.4; x <= 5.3; x += 1.34) for (const s of [1, -1]) {
    const y = 0.7 + sheer(x) * 0.8, p = side((x - AFT) / (FORE - AFT), y), q = side((x + 0.3 - AFT) / (FORE - AFT), y);
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.27, 0.05), BLACK);
    port.position.set(p[0], y, p[2] * s); port.rotation.y = -Math.atan2((q[2] - p[2]) * s, q[0] - p[0]); g.add(port);
  }
  return { skin, bits: g };
}

// The plainer outline the opened-up decks are cut to, seen from above at scale s.
export function trace(p, s) {
  p.moveTo(-7 * s, 0); p.lineTo(-7 * s, 1.45 * s); p.quadraticCurveTo(-6.7 * s, 1.9 * s, -5 * s, 1.95 * s);
  p.lineTo(2 * s, 1.95 * s); p.quadraticCurveTo(5.6 * s, 1.85 * s, 7.4 * s, 0);
  p.quadraticCurveTo(5.6 * s, -1.85 * s, 2 * s, -1.95 * s); p.lineTo(-5 * s, -1.95 * s);
  p.quadraticCurveTo(-6.7 * s, -1.9 * s, -7 * s, -1.45 * s); p.lineTo(-7 * s, 0);
  return p;
}
// Stand an outline up into a solid: its bottom face at y, its top at y + depth.
export function lift(shape, depth, y, steps = 1) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, steps, bevelEnabled: false, curveSegments: 8 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}
export function ring(outer, inner, depth, y, m) {
  const s = trace(new THREE.Shape(), outer);
  s.holes.push(trace(new THREE.Path(), inner));
  return new THREE.Mesh(lift(s, depth, y), m);
}
