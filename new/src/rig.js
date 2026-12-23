// Her rig: three masts, each stepped in three parts with its top and
// crosstrees; four yards to a mast with their footropes; shrouds with
// ratlines, stays and backstays; braces that follow the yards round. Her
// sails fill, go slack and shake, or come aback, by how the wind takes them.
import * as THREE from 'three';
import { sailcloth } from './shipdress.js';
import { bake } from './bake.js';
import { DECK_Y, beam, railY } from './hull.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, ...o });
const SPAR = mat(0x6b4a30), DOUBLING = mat(0xd8cbb0), TOP = mat(0x2f241c);
const cloth = sailcloth(), plain = sailcloth(false);
const canvas = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, emissive: 0x9a8f78, emissiveIntensity: 0.4, ...o });
const CANVAS = canvas({ map: cloth, emissiveMap: cloth }), STAYSAIL = canvas({ map: plain, emissiveMap: plain });
const TARRED = new THREE.LineBasicMaterial({ color: 0x17110d }), HEMP = new THREE.LineBasicMaterial({ color: 0x5d4c37 });

export const MASTS = [{ x: 3.9, h: 13, k: 1 }, { x: 0.3, h: 14.2, k: 1.08 }, { x: -3.7, h: 10.8, k: 0.8, mizzen: true }];
export const YARDS = [{ f: 0.35, w: 6.7 }, { f: 0.58, w: 5.5 }, { f: 0.77, w: 4.1 }, { f: 0.92, w: 2.9 }];

// The light through her canvas: the sun's colour, and how far it stands behind her sails, 0 to 1.
export function lightCanvas(colour, k) { for (const m of [CANVAS, STAYSAIL]) { m.emissive.copy(colour); m.emissiveIntensity = k; } }

const V = (a) => new THREE.Vector3(...a);
export function spar(a, b, r, m = SPAR, taper = 0.7) {
  const A = V(a), d = V(b).sub(A), s = new THREE.Mesh(new THREE.CylinderGeometry(r * taper, r, d.length(), 7), m);
  s.position.copy(A).addScaledVector(d, 0.5);
  s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return s;
}
function yard(y, w) {                                    // thick at the slings, fine at the yardarms
  const g = new THREE.Group();
  g.add(spar([0.2, y, 0], [0.2, y, w / 2], 0.085, SPAR, 0.45), spar([0.2, y, 0], [0.2, y, -w / 2], 0.085, SPAR, 0.45));
  return g;
}
const lineMesh = (pts, m) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  const l = new THREE.LineSegments(g, m); l.frustumCulled = false; return l;
};

// A square sail hanging from its yard: bellied forward, its foot cut in a curve, its leeches drawn in.
function square(wTop, wBot, h) {
  const g = new THREE.PlaneGeometry(1, 1, 10, 7), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = 0.5 - p.getY(i), w = (wTop + (wBot - wTop) * v) * (1 - 0.06 * Math.sin(v * Math.PI)), arch = 1 - 4 * u * u;
    p.setXYZ(i, (Math.pow(Math.sin(Math.min(1, v * 0.62 + 0.38 * v * v) * Math.PI * 0.86), 0.9) * arch * 0.17 + 0.03 * v) * wBot, -v * h + arch * 0.13 * h * v * v, u * w);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, CANVAS);
}
// A three-cornered sail between tack, head and clew, bellied to one side.
function staysail(tack, head, clew, belly, m = STAYSAIL) {
  const n = 7, pos = [], uv = [], idx = [], T = V(tack), H = V(head), C = V(clew), q = new THREE.Vector3(), row = [];
  for (let i = 0; i <= n; i++) { row.push(pos.length / 3); for (let j = 0; j <= n - i; j++) {
    const a = i / n, b = j / n, c = 1 - a - b;             // toward head, toward clew, toward tack
    q.set(0, 0, 0).addScaledVector(H, a).addScaledVector(C, b).addScaledVector(T, c);
    pos.push(q.x, q.y, q.z + belly * 6 * b * (1 - b) * (1 - a) * (0.4 + c)); uv.push(q.x / 4.4, q.y / 7); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
    const a = row[i] + j, b = row[i + 1] + j; idx.push(a, a + 1, b); if (j < n - i - 1) idx.push(a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}

export function makeRig(g) {
  const squares = [], braced = [], stand = [], braces = [];
  for (const m of MASTS) {
    const y = (f) => DECK_Y + m.h * f, yards = new THREE.Group(), feet = [];
    yards.position.x = m.x;
    g.add(spar([m.x, DECK_Y, 0], [m.x, y(0.46), 0], 0.21 * m.k, SPAR, 0.85), spar([m.x + 0.16, y(0.37), 0], [m.x + 0.16, y(0.76), 0], 0.13 * m.k),
      spar([m.x + 0.26, y(0.69), 0], [m.x + 0.26, y(1), 0], 0.08 * m.k, SPAR, 0.4), spar([m.x, y(0.375), 0], [m.x, y(0.46), 0], 0.215 * m.k, DOUBLING, 1), yards);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.85 * m.k, 0.07, 1.25 * m.k), TOP); top.position.set(m.x + 0.08, y(0.385), 0);
    const tree = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.8 * m.k), TOP); tree.position.set(m.x + 0.2, y(0.7), 0); g.add(top, tree);
    braced.push(yards);
    YARDS.forEach((yd, i) => {
      const yy = y(yd.f), w = yd.w * m.k;
      yards.add(yard(yy, w));
      for (const s of [-1, 1]) {                         // footropes, and the brace from each yardarm
        for (let k = 0; k < 4; k++) feet.push([0.12, yy - 0.34 * Math.sin((k / 4) * Math.PI * 0.94), (s * w * (1 - k / 4)) / 2], [0.12, yy - 0.34 * Math.sin(((k + 1) / 4) * Math.PI * 0.94), (s * w * (1 - (k + 1) / 4)) / 2]);
        if (i < 3) braces.push({ mast: braced.length - 1, x: m.x, arm: [0.2, yy, (s * w) / 2], to: [m.x + (m.mizzen ? 3.4 : -3.2), i === 0 ? railY(m.x - 3) : yy - 1.6, i === 0 ? s * 1.9 : s * 0.12] });
      }
      if (m.mizzen && i === 0) return;                   // no course on the mizzen: the spanker is there
      const below = i === 0 ? y(0.12) : y(YARDS[i - 1].f), wb = i === 0 ? w * 1.04 : YARDS[i - 1].w * m.k, sail = new THREE.Group();
      sail.userData.sail = true;
      sail.position.set(0.3, yy - 0.06, 0);
      sail.add(square(w * 0.93, wb * 0.93, yy - below - 0.22));
      yards.add(sail);
      squares.push({ sail, tier: i, mast: braced.length - 1, phase: squares.length * 1.7 });
    });
    bake(yards, yards.children.filter((o) => o.userData.sail));
    yards.add(lineMesh(feet, HEMP));
    // Shrouds spread from the channels to the top, rattled down for the men to climb; then the topmast shrouds; then backstays.
    for (const s of [-1, 1]) {
      const foot = (k) => [m.x + 0.25 - k * 0.42, railY(m.x), s * (beam(m.x - k * 0.4) + 0.1)], head = [m.x, y(0.375), s * 0.2];
      for (let k = 0; k < 5; k++) stand.push(foot(k), head);
      for (let r = 1; r < 13; r++) { const f = r / 14, a = foot(0), b = foot(4), mix = (p) => p.map((n, i) => n + (head[i] - n) * f); stand.push(mix(a), mix(b)); }
      for (let k = 0; k < 3; k++) stand.push([m.x + 0.4 - k * 0.32, y(0.385), s * 0.6 * m.k], [m.x + 0.16, y(0.7), s * 0.1]);
      for (let r = 1; r < 7; r++) { const f = r / 8; stand.push([m.x + 0.4 - 0.24 * f, y(0.385 + 0.315 * f), s * (0.6 - 0.5 * f) * m.k], [m.x - 0.24 + 0.4 * f, y(0.385 + 0.315 * f), s * (0.6 - 0.5 * f) * m.k]); }
      stand.push([m.x + 0.16, y(0.74), 0], [m.x - 1.9, railY(m.x - 1.9), s * beam(m.x - 1.9)], [m.x + 0.26, y(0.97), 0], [m.x - 2.3, railY(m.x - 2.3), s * beam(m.x - 2.3)]);
    }
  }
  // Bowsprit and jib-boom, with the martingale under them, and the stays from mast to mast.
  g.add(spar([5.9, 1.25, 0], [9.6, 2.75, 0], 0.17, SPAR, 0.8), spar([8.6, 2.45, 0], [12.4, 3.75, 0], 0.09), spar([9.5, 2.7, 0], [9.6, 1.4, 0], 0.05));
  const [F, M, Z] = MASTS, h = (m, f) => [m.x + 0.1, DECK_Y + m.h * f, 0];
  stand.push(h(F, 0.38), [8.2, 2.2, 0], h(F, 0.74), [9.6, 2.8, 0], h(F, 0.76), [11, 3.3, 0], h(F, 0.97), [12.3, 3.75, 0], h(M, 0.38), [4.1, 1.2, 0], h(M, 0.74), h(F, 0.4), h(M, 0.97), h(F, 0.72),
    h(Z, 0.4), [0.5, 1.4, 0], h(Z, 0.75), h(M, 0.4), h(Z, 0.97), h(M, 0.6), [12.3, 3.7, 0], [9.6, 1.4, 0], [9.6, 1.4, 0], [7.3, 0.4, 0]);
  g.add(lineMesh(stand, TARRED));

  const jibs = new THREE.Group();
  jibs.add(staysail([9.4, 2.75, 0], h(F, 0.55), [5.3, 2.1, 0.75], 0.32), staysail([10.8, 3.3, 0], h(F, 0.69), [6.5, 3.1, 0.75], 0.34), staysail([12.1, 3.75, 0], h(F, 0.88), [8.1, 4.5, 0.7], 0.34));
  // The spanker on its gaff and boom, all swinging from the mizzen.
  const spanker = new THREE.Group(), setSail = new THREE.Group(), lo = [-0.2, 1.95, 0], hi = [-0.2, 7, 0], peak = [-3.7, 8.7, 0], clew = [-4.3, 2.05, 0];
  spanker.position.x = Z.x;
  setSail.add(staysail(lo, peak, clew, 0.34), staysail(lo, hi, peak, 0.05));
  spanker.add(setSail, spar([-0.2, 6.95, 0], [-3.9, 8.75, 0], 0.075), spar([-0.2, 1.9, 0], [-4.7, 2, 0], 0.09));
  g.add(jibs, spanker);

  const braceLines = lineMesh(braces.flatMap((b) => [b.to, b.to]), HEMP), bp = braceLines.geometry.attributes.position;
  g.add(braceLines);

  let swing = 0, lost = 0, t = 0, lee = 1, boom = 0;
  const clamp01 = (n) => Math.max(0, Math.min(1, n));
  return {
    keep: [...braced, jibs, spanker],
    setLost(n) { lost = n; },
    // set: 0 furled at the wharf to 1 set. plan: her canvas, 0 all plain sail, 1 topsails, 2 close-reefed
    // topsails, 3 hove to. rel: where the wind is from, off her bow. dt: seconds gone by.
    trim(set, plan, rel, dt) {
      t += dt;
      const light = clamp01(1 - plan), reef = plan <= 1 ? 1 : 0.5, hove = clamp01(plan - 2), off = Math.abs(rel);
      // Yards square before the wind, braced sharp up when she is close-hauled; the weather yardarm goes forward.
      const want = Math.sign(Math.sin(rel)) * Math.min(0.95, (Math.PI - off) * 0.62) * set;
      swing += (want - swing) * Math.min(1, dt * 1.2);
      braced.forEach((y, i) => { y.rotation.y = i === 1 && hove > 0.5 ? -swing : swing; });        // main topsail aback when hove to
      // How the wind takes the squares: drawing well free of six points, shaking close to it, aback head to wind.
      const draw = clamp01((off - 0.95) / 0.35), slack = 1 - draw;
      for (const { sail, tier, mast, phase } of squares) {
        let k = set * (tier === 1 ? reef : light);
        if (tier === 1 && mast < lost) k = 0;                       // a topsail blown out of its bolt-ropes
        if (tier === 1 && mast === 2) k *= 1 - hove;                // hove to under fore and main topsails
        const breath = 1 + 0.07 * Math.sin(t * 1.7 + phase), shake = 0.3 * Math.sin(t * 13 + phase * 3) * slack - (off < 0.6 ? 0.7 : 0) * slack;
        const fill = (mast === 1 && hove > 0.5 ? -0.8 : draw * breath) + shake;
        sail.scale.set((Math.abs(fill) < 0.05 ? 0.05 : fill) * (0.3 + 0.7 * k), 0.06 + 0.94 * k, k < 0.1 ? 0.94 : 1);
      }
      // Jibs and spanker belly to leeward, and flog when she is head to wind.
      lee += (-(Math.sign(Math.sin(rel)) || 1) - lee) * Math.min(1, dt * 2.5);
      jibs.scale.z = lee * (1 + 0.06 * Math.sin(t * 2.1)) + (off < 0.7 ? 0.35 * Math.sin(t * 15) : 0) || 0.01;
      boom += (lee * Math.min(1.1, 0.12 + Math.max(0, off - 1) * 0.5) - boom) * Math.min(1, dt * 2);
      spanker.rotation.y = boom; setSail.scale.z = lee || 0.01;
      jibs.visible = set > 0.4 && plan < 2.5;
      setSail.visible = set > 0.4 && plan < 1.5;
      braces.forEach((b, i) => {
        const a = braced[b.mast].rotation.y, c = Math.cos(a), s = Math.sin(a);
        bp.setXYZ(i * 2, b.x + b.arm[0] * c + b.arm[2] * s, b.arm[1], -b.arm[0] * s + b.arm[2] * c);
      });
      bp.needsUpdate = true;
    },
  };
}
