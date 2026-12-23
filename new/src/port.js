// The port: a plank wharf on pilings, a crane at its head, barrels and
// crates, and a huddle of snowbound houses behind.
import * as THREE from 'three';
import { PIER, seeded } from './world.js';
import { groundHeight } from './land.js';
import { bake } from './bake.js';
import { FLAME } from './lamps.js';
import { figure } from './boats.js';
import { makeShip } from './ship.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, ...o });
const PILE = mat(0x3f2d20), BARREL = mat(0x6a4a2e), CRATE = mat(0x8b6a45), SNOW = mat(0xe9eef2);
const WALLS = [mat(0x8a6f52), mat(0xb59a5e), mat(0x7f8a8c), mat(0x9a4632), mat(0x6f7f6a)];
const GLOW = FLAME, TRIM = mat(0xe9e3d3), TAR = mat(0x3b2f27), STONE = mat(0x80858a), BRICKS = mat(0x8c4a38), DOOR = mat(0x2f4f52), WHITEWASH = mat(0xe8e4d8), ROOFING = mat(0x46525a);
const H = Math.PI / 2;

export const CHIMNEYS = [];
// Where lamplight falls about the harbour at dusk (see lamps.js).
export const LAMPS = [];

function box(w, h, d, m, x, y, z) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  return b;
}

export function makePort(scene) {
  const g = new THREE.Group(), rand = seeded(7);
  const len = PIER.x1 - PIER.x0, mid = (PIER.x0 + PIER.x1) / 2, plank = 0.75;

  // Planks laid across the wharf, each a slightly different board.
  for (let z = PIER.z0; z < PIER.z1 - 0.01; z += plank) {
    const shade = new THREE.Color(0x7d5b3d).multiplyScalar(0.85 + rand() * 0.3);
    g.add(box(len, 0.3, plank * 0.94, mat(shade), mid, 1.2, z + plank / 2));
  }
  // Pilings along both edges.
  const pile = new THREE.CylinderGeometry(0.28, 0.3, 5, 6);
  for (let x = PIER.x0 + 1; x < PIER.x1; x += 4) {
    for (const z of [PIER.z0 + 0.3, PIER.z1 - 0.3]) {
      const p = new THREE.Mesh(pile, PILE); p.position.set(x, -1.3, z); g.add(p);
    }
  }
  // Barrels and crates on the planks.
  const barrel = new THREE.CylinderGeometry(0.36, 0.36, 0.9, 8);
  for (let i = 0; i < 14; i++) {
    const b = new THREE.Mesh(barrel, BARREL);
    b.position.set(PIER.x0 + 8 + rand() * (len - 10), 1.8, PIER.z0 + 1 + rand() * 3);
    g.add(b);
  }
  for (let i = 0; i < 6; i++) {
    const s = 0.8 + rand() * 0.5;
    const c = box(s, s, s, CRATE, PIER.x0 + 10 + rand() * (len - 14), 1.35 + s / 2, PIER.z0 + 1 + rand() * 2);
    c.rotation.y = rand();
    g.add(c);
  }
  // A crane at the head of the wharf, for swaying up casks.
  g.add(box(0.4, 6, 0.4, PILE, PIER.x0 + 4, 4.3, PIER.z0 + 1));
  const arm = box(5, 0.3, 0.3, PILE, PIER.x0 + 2.2, 7, PIER.z0 + 1);
  arm.rotation.z = -0.35;
  g.add(arm);

  // The houses.
  // Where the houses stand; their chimneys smoke (see smoke.js).
  const spots = [[104, -20, 0], [106, 15, 1], [117, -5, 0], [122, 23, 1], [129, -25, 0], [113, 31, 0], [133, 5, 1], [101, -2, 1]];
  for (const [x, z, turn] of spots) {
    const w = 5 + rand() * 3, d = 4 + rand() * 2.5, h = 3 + rand() * 1.5;
    const house = houseMesh(w, d, h, WALLS[Math.floor(rand() * WALLS.length)]);
    house.position.set(x, groundHeight(x, z), z);
    house.rotation.y = turn * Math.PI / 2 + (rand() - 0.5) * 0.2;
    CHIMNEYS.push({ x, y: groundHeight(x, z) + h * 1.75 + 0.6, z, big: 1.5 });
    g.add(house);
    LAMPS.push({ x: x - 1.5, y: groundHeight(x - 1.5, z) + 0.3, z, big: 15 });
  }
  const church = churchMesh();
  church.position.set(127, groundHeight(127, -8) - 0.3, -8); church.rotation.y = -H; g.add(church);

  // Lamp posts along the wharf, bollards, a stack of casks, and men about their business.
  for (let x = PIER.x0 + 2; x < PIER.x1; x += 11) {
    g.add(box(0.16, 3.2, 0.16, PILE, x, 2.9, PIER.z1 - 0.5), box(0.45, 0.5, 0.45, GLOW, x, 4.6, PIER.z1 - 0.5), box(0.6, 0.12, 0.6, PILE, x, 4.9, PIER.z1 - 0.5));
    LAMPS.push({ x, y: 1.42, z: PIER.z1 - 0.8, big: 7 }, { x: x - 1, y: 0.62, z: PIER.z1 + 3, big: 8 });
  }
  for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(barrel, BARREL); c.rotation.x = H; c.position.set(PIER.x0 + 27 + (i % 3) * 0.78 + (i > 5 ? 0.78 : i > 2 ? 0.39 : 0), 1.72 + (i > 5 ? 1.3 : i > 2 ? 0.65 : 0), PIER.z0 + 1.4); if (i < 6 || i === 6) g.add(c); }
  for (const [x, z, k] of [[66, 2.6, 0], [67, 2.9, 1], [71.5, 1.2, 2], [78, -1.8, 3], [79, -1.4, 1], [84, 2.2, 4], [88, 0.4, 2], [99, 3, 0], [101, -8, 3]]) figure(g, x, x > 96 ? groundHeight(x, z) : 1.35, z, true, k);
  // Another whaler lying to her anchor off the town, her sails furled, waiting on her owners.
  const other = makeShip(); other.setSails(0, 0, 2.4, 0.01);
  other.group.position.set(76, 0, -27); other.group.rotation.y = 0.5; scene.add(other.group); bake(other.group);

  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(bake(g));
}

// A house of the town: clapboards, white corner boards and window frames, a door with its step,
// a deep snow-laden roof with eaves, a brick chimney, and a lean-to behind.
function houseMesh(w, d, h, walls) {
  const g = new THREE.Group(), rise = h * 0.72;
  g.add(box(w, h, d, walls, 0, h / 2, 0), box(w + 0.3, 0.35, d + 0.3, STONE, 0, 0.1, 0));
  for (let y = 0.6; y < h; y += 0.42) g.add(box(w + 0.05, 0.05, d + 0.05, TAR, 0, y, 0));
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) g.add(box(0.22, h, 0.22, TRIM, x, h / 2, z));
  const gable = (over, up, m, len) => { const t = new THREE.Shape(); t.moveTo(-w / 2 - over, 0); t.lineTo(w / 2 + over, 0); t.lineTo(0, rise + up); t.lineTo(-w / 2 - over, 0);
    const r = new THREE.Mesh(new THREE.ExtrudeGeometry(t, { depth: len, bevelEnabled: false }), m); r.position.set(0, h, -len / 2); g.add(r); return r; };
  gable(0, 0, walls, d + 0.02);
  const slope = Math.atan2(rise, w / 2), run = Math.hypot(rise, w / 2) + 0.55;                      // two thick slopes of snow over the eaves
  for (const s of [-1, 1]) { const r = box(run, 0.32, d + 0.9, SNOW, s * (w / 4 + 0.16), h + rise / 2 + 0.06, 0); r.rotation.z = -s * slope; const e = box(run + 0.08, 0.12, d + 0.75, TAR, s * (w / 4 + 0.13), h + rise / 2 - 0.13, 0); e.rotation.z = -s * slope; g.add(r, e); }
  g.add(box(0.75, 1.9, 0.75, BRICKS, w * 0.22, h + rise * 0.95, d * 0.12), box(0.9, 0.18, 0.9, SNOW, w * 0.22, h + rise * 0.95 + 1, d * 0.12));
  const window = (x, y, z, ry) => { const p = new THREE.Group(); p.add(box(0.95, 1.1, 0.1, TRIM, 0, 0, 0), box(0.7, 0.85, 0.14, GLOW, 0, 0, 0), box(0.06, 0.85, 0.17, TRIM, 0, 0, 0), box(0.7, 0.06, 0.17, TRIM, 0, 0, 0)); p.position.set(x, y, z); p.rotation.y = ry; g.add(p); };
  for (const s of [-1, 1]) { window(-w * 0.28, h * 0.55, s * (d / 2 + 0.03), 0); window(w * 0.28, h * 0.55, s * (d / 2 + 0.03), 0); window(s * (w / 2 + 0.03), h * 0.55, -d * 0.22, H); window(s * (w / 2 + 0.03), h * 0.55, d * 0.22, H); window(0, h + rise * 0.35, s * (d / 2 + 0.03), 0); }
  g.add(box(0.95, 1.7, 0.14, DOOR, 0, 0.95, d / 2 + 0.04), box(0.95, 1.7, 0.14, DOOR, 0, 0.95, -d / 2 - 0.04), box(1.5, 0.25, 0.8, STONE, 0, 0.12, d / 2 + 0.4));
  return g;
}
// The meeting house on the rise, its spire a mark from the sea.
function churchMesh() {
  const g = houseMesh(6, 10, 4.6, WHITEWASH);
  g.add(box(3, 9, 3, WHITEWASH, 0, 4.5, 5.6), box(3.4, 0.3, 3.4, TRIM, 0, 9, 5.6), box(2, 2.2, 2, WHITEWASH, 0, 10.1, 5.6));
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.7, 7, 4), ROOFING); spire.position.set(0, 14.6, 5.6); spire.rotation.y = Math.PI / 4; g.add(spire);
  for (const s of [-1, 1]) g.add(box(0.8, 1.2, 0.1, GLOW, 0, 6.6, 5.6 + s * 1.52), box(0.1, 1.2, 0.8, GLOW, s * 1.52, 6.6, 5.6));
  return g;
}
