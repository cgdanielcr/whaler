// Whaleboats and the men in them. The ship carries boats on her davits; when
// she lowers for a whale, one or two pull away, get fast to her, and come back,
// unless the whale stoves one, when it rolls over and goes down.
import * as THREE from 'three';
import { bake } from './bake.js';

const mat = (color) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85 });
const ROPE = new THREE.LineBasicMaterial({ color: 0xe6d9b8 });
const mat2 = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide });
const WHITE = mat2(0xe9e2d0), STRAKE = mat2(0x2f5d62), INSIDE = mat2(0x9a7850), FACE = mat(0xc99770), OAR = mat(0xcbb389), TROUSERS = mat(0x3b3a38);
const COATS = [mat(0x27324a), mat(0x9a3b30), mat(0xc9bfa6), mat(0x4d6070), mat(0x6b5a3c)], HATS = [mat(0x2a2522), mat(0xc2a463), mat(0x7c2f28)];
const SIT = new THREE.CylinderGeometry(0.1, 0.15, 0.44, 7), STAND = new THREE.CylinderGeometry(0.12, 0.13, 0.42, 7), LEGS = new THREE.CylinderGeometry(0.11, 0.09, 0.36, 6);
const HEAD = new THREE.SphereGeometry(0.1, 7, 5), CAP = new THREE.SphereGeometry(0.115, 7, 4, 0, 7, 0, 1.5), BRIM = new THREE.CylinderGeometry(0.09, 0.19, 0.1, 8);
const OAR_GEO = new THREE.BoxGeometry(0.05, 0.05, 2.4), BLADE = new THREE.BoxGeometry(0.16, 0.03, 0.6), ARM = new THREE.CylinderGeometry(0.035, 0.035, 0.4, 5);

// A small figure of a man: trousers, a shirt or coat, a head and a hat; k picks what he wears.
export function figure(parent, x, y, z, standing, k = 0) {
  const h = standing ? 0.75 : 0.45, put = (geo, m, yy, sx = 1) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y + yy, z); o.scale.setScalar(sx); parent.add(o); };
  if (standing) put(LEGS, TROUSERS, 0.17);
  put(standing ? STAND : SIT, COATS[k % COATS.length], standing ? 0.52 : 0.24);
  put(HEAD, FACE, h + 0.08); put(k % 2 ? CAP : BRIM, HATS[k % HATS.length], h + 0.16);
}

// Her hull, lofted: sharp at both ends, with a springing sheer, and open, so the men sit down in her.
const LEN = 2.15, STEPS = 14;
const wide = (x) => 0.56 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / LEN, 2.2)), 0.8), gun = (x) => 0.24 + 0.26 * Math.pow(x / LEN, 2);
let shell = null;
function boatHull() {
  if (shell) return shell;
  const skin = (inset, ys) => {
    const pos = [], idx = [];
    for (const s of [1, -1]) { const base = pos.length / 3;
      for (const [f, w] of ys) for (let i = 0; i <= STEPS; i++) { const x = -LEN + (2 * LEN * i) / STEPS; pos.push(x * (0.86 + 0.14 * f), -0.3 + (gun(x) + 0.3) * f, Math.max(0, wide(x) * w - inset) * s); }
      for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < STEPS; i++) { const a = base + j * (STEPS + 1) + i, b = a + STEPS + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  return (shell = { out: skin(0, [[0, 0], [0.12, 0.55], [0.45, 0.9], [0.86, 1]]), rail: skin(-0.02, [[0.84, 1], [1, 1.02]]), in: skin(0.05, [[0.1, 0], [0.16, 0.7], [0.5, 0.92], [1, 1]]) });
}

export function boatMesh(manned) {
  const g = new THREE.Group(), h = boatHull(), put = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  put(h.out, WHITE, 0, 0, 0); put(h.rail, STRAKE, 0, 0, 0); put(h.in, INSIDE, 0, 0, 0);
  for (let i = 0; i < 5; i++) { const x = 1.2 - i * 0.6; put(new THREE.BoxGeometry(0.16, 0.04, wide(x) * 1.9), OAR, x, 0.12, 0); }   // the thwarts
  put(new THREE.CylinderGeometry(0.2, 0.17, 0.26, 9), OAR, -1.1, 0.1, 0.12);                                                          // the line tub
  put(new THREE.CylinderGeometry(0.06, 0.07, 0.34, 6), STRAKE, -1.9, 0.5, 0);                                                         // the loggerhead
  for (const z of [0.16, -0.2]) put(new THREE.CylinderGeometry(0.018, 0.018, 1.7, 5), OAR, 1.1, 0.4, z).rotation.z = Math.PI / 2 - 0.08;   // irons in the crotch
  g.userData.oars = []; g.userData.men = [];
  if (manned) {
    for (let i = 0; i < 5; i++) {
      const x = 1.2 - i * 0.6, side = i % 2 ? 1 : -1, man = new THREE.Group();
      man.position.set(x, 0.1, -side * 0.12);
      figure(man, 0, 0, 0, false, i);
      for (const z of [-0.13, 0.13]) { const arm = new THREE.Mesh(ARM, COATS[i % COATS.length]); arm.position.set(-0.2, 0.32, z); arm.rotation.z = 1.25; man.add(arm); }   // both hands on the loom, facing aft
      g.add(bake(man)); g.userData.men.push(man);
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.35, side * 0.42);
      const oar = new THREE.Mesh(OAR_GEO, OAR), blade = new THREE.Mesh(BLADE, WHITE);
      oar.position.z = side * 1.1; blade.position.z = side * 2.3;
      pivot.add(oar, blade);
      g.add(pivot);
      g.userData.oars.push({ pivot, side, i });
    }
    figure(g, -1.7, 0.05, 0, true, 5);     // the mate at the steering oar
    const sweep = put(OAR_GEO, OAR, -2.5, 0.35, 0.1); sweep.scale.set(1, 1, 1.25); sweep.rotation.set(0, Math.PI / 2, 0); sweep.rotateX(-0.22);
    const bow = new THREE.Group(), iron = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.1, 5), OAR);
    figure(bow, 0, 0, 0, true, 1); iron.position.set(0.25, 0.82, 0.16); iron.rotation.z = Math.PI / 2 + 0.25; bow.add(iron);   // the boatsteerer in the bow, his iron up
    bow.position.set(1.65, 0.1, 0); g.add(bake(bow)); g.userData.bow = bow;
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function makeBoats(scene) {
  const boats = [];
  const active = () => boats.filter((b) => b.userData.mode !== 'stove');
  let lying = false;
  let reach = () => true;                   // asked when a boat comes up with the whale: does the dart go home?
  return {
    get fast() { const a = active(); return a.length > 0 && a.every((b) => b.userData.mode === 'fast'); },
    get aboard() { return boats.length === 0; },
    get out() { return active().length; },
    // The crews (by boat number) now fast to the whale.
    fastCrews: () => active().filter((b) => b.userData.mode === 'fast').map((b) => b.userData.crew),
    isOut: (crew) => boats.some((b) => b.userData.crew === crew && b.userData.mode !== 'stove'),
    onReach(fn) { reach = fn; },
    lieOff(on) { lying = on; },
    // The iron is thrown from the boat poised over her: it holds, or it does not.
    darted(hit) { for (const b of active()) if (b.userData.mode === 'poise') { b.userData.mode = hit ? 'fast' : 'missed'; b.userData.wait = 3; } },               // the fast boats lie off clear of her flukes, or haul up alongside

    // crews: [{ crew: boat number, pull: how fast her oarsmen pull, 1 for ordinary }]
    launch(pos, heading, crews) {
      crews.forEach(({ crew, pull }, i) => {
        const side = crews.length === 1 ? 1 : i ? 1 : -1;
        const b = boatMesh(true);
        bake(b, [...b.userData.oars.map((o) => o.pivot), ...b.userData.men, b.userData.bow]);
        const rope = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(21), 3)), ROPE);
        rope.frustumCulled = false; rope.visible = false; scene.add(rope); b.userData.rope = rope;
        b.rotation.order = 'YXZ';           // so she can roll over along her length
        b.position.set(pos.x - Math.sin(heading) * side * 3.2, 0, pos.z + Math.cos(heading) * side * 3.2);
        Object.assign(b.userData, { mode: 'out', side, heading, crew, pull, wait: 0 });
        scene.add(b);
        boats.push(b);
      });
    },

    recall() { for (const b of active()) b.userData.mode = 'home'; },

    // The whale smashes one of the boats, fast ones first. Says which, and on which side.
    stove() {
      const a = active(), f = a.filter((b) => b.userData.mode === 'fast'), pool = f.length ? f : a;
      const b = pool[Math.floor(Math.random() * pool.length)];
      b.userData.mode = 'stove'; b.userData.sunk = 0;
      return { crew: b.userData.crew, side: b.userData.side < 0 ? 'larboard' : 'starboard' };
    },

    update(dt, t, whale, ship) {
      for (const b of [...boats]) {
        const u = b.userData;
        if (u.mode === 'stove') {                    // over she goes, and down
          u.sunk += dt; u.rope.visible = false;
          b.rotation.x = Math.min(Math.PI, u.sunk * 2.5);
          b.position.y = u.sunk < 2 ? 0.1 : 0.1 - (u.sunk - 2) * 1.5;
          if (u.sunk > 5) { scene.remove(b, u.rope); boats.splice(boats.indexOf(b), 1); }
          continue;
        }
        if (!whale || whale.state !== 'fast') u.mode = 'home';
        let tx = ship.x, tz = ship.z, speed = 8 * u.pull;
        if (u.mode !== 'home') {                       // make for the whale's flank
          const h = whale.heading, w = whale.group.position, off = (lying && u.mode === 'fast' ? 8 : 3.4) * whale.size;
          tx = w.x - Math.cos(h) * 1.5 - Math.sin(h) * u.side * off;
          tz = w.z - Math.sin(h) * 1.5 + Math.cos(h) * u.side * off;
          speed = 7 * u.pull;
        }
        const dx = tx - b.position.x, dz = tz - b.position.z, d = Math.hypot(dx, dz);
        if (u.mode === 'missed' && (u.wait -= dt) <= 0) u.mode = 'out';       // the line is coiled down again
        if (u.mode === 'out' && d < 1.5) { const r = reach(u.crew); u.mode = r === 'poise' ? 'poise' : r ? 'fast' : (u.wait = 3, 'missed'); }
        if (u.mode === 'home' && d < 3.5) { scene.remove(b, u.rope); boats.splice(boats.indexOf(b), 1); continue; }
        if (u.mode === 'fast' || u.mode === 'poise') {   // towed along beside her, or poised over her with the iron raised
          const k = Math.min(1, dt * 3);
          b.position.x += (tx - b.position.x) * k; b.position.z += (tz - b.position.z) * k; u.heading = whale.heading;
        } else if (u.mode !== 'missed' && d > 0.01) {
          const step = Math.min(d, speed * dt);
          b.position.x += (dx / d) * step; b.position.z += (dz / d) * step;
          u.heading = Math.atan2(dz, dx);
        }
        b.rotation.y = -u.heading;
        b.position.y = 0.12 + Math.sin(t * 2 + u.side) * 0.06;
        for (const o of u.oars) {                       // pull, or peak the oars when fast
          const rowing = u.mode === 'out' || u.mode === 'home';
          o.pivot.rotation.y = rowing ? Math.sin(t * 5.5 * u.pull) * 0.45 * o.side : 0;
          o.pivot.rotation.x = rowing ? o.side * (0.2 + 0.16 * Math.cos(t * 5.5 * u.pull)) : -o.side * 0.45;
        }
        // The men swing to their oars together; the boatsteerer leans back to throw; the line runs from her bow to the iron.
        const pulling = u.mode === 'out' || u.mode === 'home';
        for (const m of u.men) m.rotation.z = pulling ? -0.12 - 0.3 * Math.sin(t * 5.5 * u.pull) : 0;
        u.bow.rotation.z = u.mode === 'poise' ? 0.22 + 0.05 * Math.sin(t * 5) : u.mode === 'fast' ? -0.35 + 0.3 * Math.sin(t * 7 + u.side) : 0;
        u.rope.visible = u.mode === 'fast' && !!whale;
        if (u.rope.visible) {
          const p = u.rope.geometry.attributes.position, c = Math.cos(u.heading), s = Math.sin(u.heading), w = whale.group.position, wc = Math.cos(whale.heading), ws = Math.sin(whale.heading);
          for (let i = 0; i < 7; i++) { const f = i / 6, ax = b.position.x + c * 1.7, az = b.position.z + s * 1.7, bx = w.x + wc * 1.2, bz = w.z + ws * 1.2; p.setXYZ(i, ax + (bx - ax) * f, 0.75 + (w.y + 1.2 - 0.75) * f - (lying ? 0.7 : 0.15) * Math.sin(f * Math.PI), az + (bz - az) * f); }
          p.needsUpdate = true;
        }
      }
    },
  };
}
