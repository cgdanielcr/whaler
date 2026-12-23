// The ship: a black-hulled, three-masted whaler with a white band, put
// together from her hull, her rig and her dressing, with the tryworks
// amidships and boats on her davits. The bow points along +x.
import * as THREE from 'three';
import { boatMesh } from './boats.js';
import { bake } from './bake.js';
import { dress } from './shipdress.js';
import { hull, DECK_Y } from './hull.js';
import { makeRig, MASTS } from './rig.js';
export { trace, lift, ring } from './hull.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...o });
const BRICK = mat(0x9a5238), HOUSE = mat(0xcfc3a6), ROOF = mat(0x4a5a52), IRON = mat(0x26282b), DAVIT = mat(0x30261e);
const FLAG = mat(0xa8322a, { side: THREE.DoubleSide });

// Her boats on the davits, as [x along her, side]: three on the larboard side and one on
// the starboard quarter, leaving the starboard waist clear for cutting in. The first two
// listed are the first lowered. (The Morgan carried five; we play with four.)
export const DAVITS = [[0.9, -1], [-4.3, 1], [3.4, -1], [-1.9, -1]];

export function makeShip() {
  const g = new THREE.Group(), body = hull(), rig = makeRig(g);
  g.add(body.skin, body.bits);
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  const pole = (r, h, m, x, y, z) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 9), m); o.position.set(x, y, z); g.add(o); return o; };
  // The tryworks: two great pots set in brick, with their chimneys.
  box(1.5, 0.75, 1.8, BRICK, 2.2, 1.28, 0);
  for (const z of [-0.45, 0.45]) { pole(0.38, 0.22, IRON, 2.3, 1.72, z); pole(0.1, 0.7, BRICK, 1.6, 1.95, z); }
  // The after house, with a cambered roof and its skylight.
  box(2.1, 0.75, 2.3, HOUSE, -5.15, 1.27, 0); box(2.35, 0.1, 2.55, ROOF, -5.15, 1.69, 0);
  dress(g, DECK_Y);
  const flag = new THREE.Group(), FN = 9, cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85, FN, 2).translate(0.85, 0, 0), FLAG);
  flag.add(cloth); flag.position.set(MASTS[1].x + 0.27, DECK_Y + MASTS[1].h - 0.35, 0);   // it streams from the hoist
  g.add(flag);

  // Boats on the davits, and two spares bottom-up on the skids over the after house.
  const davits = DAVITS.map(([x, side]) => {
    const boat = bake(boatMesh(false));
    boat.scale.setScalar(0.8);
    boat.position.set(x, 1.95, side * 2.5);
    g.add(boat);
    for (const e of [-1.1, 1.1]) {                    // each davit a curved timber: up, and out over the boat
      box(0.09, 1.35, 0.09, DAVIT, x + e, 2.0, side * 2.0).rotation.x = side * 0.14;
      box(0.08, 0.08, 0.7, DAVIT, x + e, 2.68, side * 2.35);
    }
    return boat;
  });
  for (const z of [-0.55, 0.55]) {
    const spare = boatMesh(false);
    spare.scale.setScalar(0.72);
    spare.rotation.x = Math.PI;
    spare.position.set(-5.2, 2.25, z);
    g.add(spare);
  }

  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  bake(g, [...rig.keep, body.skin, flag, ...davits]);

  let t = 0;
  const fp = cloth.geometry.attributes.position, rest = fp.array.slice();
  return {
    group: g,
    // As trim() in rig.js, and her ensign streaming down the wind.
    setSails(set, plan = 0, rel = Math.PI, dt = 0) {
      rig.trim(set, plan, rel, dt);
      t += dt;
      flag.rotation.y = -(rel + Math.PI);
      for (let i = 0; i < fp.count; i++) { const x = rest[i * 3]; fp.setZ(i, Math.sin(x * 3.6 - t * 8) * 0.13 * x); fp.setY(i, rest[i * 3 + 1] - x * x * 0.06); }
      fp.needsUpdate = true; cloth.geometry.computeVertexNormals();
    },
    setLost: rig.setLost,
    // Show each boat on her davits, or not (lost, or away after a whale). In DAVITS order.
    showBoats(flags) { davits.forEach((b, i) => { b.visible = flags[i]; }); },
  };
}
