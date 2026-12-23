// Whales: they wander the grounds, surface to blow and sound again. When the
// boats get fast to one she runs; if she gets away she sounds and is lost for
// a while; when she is killed she rolls fin out, and floats (or sinks) until
// she is cut in alongside the ship, cast adrift, or eaten.
import * as THREE from 'three';
import { shoreX, EDGE, GROUNDS, wrap } from './world.js';
import { SPECIES, pickKind } from './species.js';
import { whaleBody, whaleFlukes } from './whalebody.js';
import { PUFF, standing, softMat } from './soft.js';

const rand = Math.random;
const COUNT = 16;
const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, side: THREE.DoubleSide });   // wet, so she shines

// Where each kind blows from and which way: [blowhole, direction], along her body.
const BLOWS = {
  v: [[[3.3, 1.1, -0.3], [0, 5, -0.9]], [[3.3, 1.1, 0.3], [0, 5, 0.9]]],   // two streams, a V
  forward: [[[5.3, 0.9, -0.5], [2.8, 3.8, -0.3]]],                          // the sperm whale's, bent forward
  column: [[[3.0, 1.0, 0], [0, 7, 0]]],                                     // one tall column
};

function whaleMesh(kind) {
  const g = new THREE.Group();
  g.rotation.order = 'YZX';                  // turn, then pitch, then roll about her length
  g.add(new THREE.Mesh(whaleBody(kind), bodyMat));
  const pivot = new THREE.Group();
  pivot.position.x = SPECIES[kind].body === 'fin' ? -5.8 : -5.3;
  pivot.add(new THREE.Mesh(whaleFlukes(kind), bodyMat));
  g.add(pivot);
  g.userData.pivot = pivot;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function makeWhales(scene, startEdge) {
  const list = [], puffs = [];
  for (let i = 0; i < 120; i++) {
    const m = new THREE.Mesh(standing, softMat(PUFF, { color: 0xf4fbff, opacity: 0 }));
    m.visible = false; m.renderOrder = 2;
    scene.add(m);
    puffs.push({ m, age: 99, v: new THREE.Vector3() });
  }
  let nextPuff = 0, edge = startEdge, bias = () => 1;
  const hole = new THREE.Vector3();

  function spawn(away) {
    let x, z, tries = 0;
    const zMin = Math.min(EDGE - 40, Math.max(-EDGE + 40, edge + 20));   // never inside the pack
    do {
      z = zMin + rand() * (EDGE - 40 - zMin);
      x = GROUNDS.x0 + rand() * (GROUNDS.x1 - GROUNDS.x0);
    } while ((x > shoreX(z) - 40 || rand() > bias(z) || (away && Math.hypot(x - away.x, z - away.z) < 110)) && tries++ < 60);
    const kind = pickKind(z, rand, edge), sp = SPECIES[kind];
    const size = sp.size[0] + rand() * (sp.size[1] - sp.size[0]), k = (size - sp.size[0]) / (sp.size[1] - sp.size[0]);
    const group = whaleMesh(kind);
    group.scale.setScalar(size);
    group.position.set(x, -1, z);
    scene.add(group);
    list.push({
      kind, sp, group, size, barrels: Math.round((sp.bbl[0] + (sp.bbl[1] - sp.bbl[0]) * k) * (0.9 + rand() * 0.2)),
      heading: rand() * 6.3, turn: 0, state: 'free', phase: 'up', clock: 5 + rand() * 10, away: 0,
      diveT: 0, pitch: 0, spoutIn: rand() * 3, sighted: false, known: false, sinks: false, seed: rand() * 6,
      get surfaced() { return this.group.position.y > -1.2 && this.state !== 'dead'; },
    });
  }
  for (let i = 0; i < COUNT; i++) spawn(null);

  function blow(w) {
    for (const [h, d] of BLOWS[w.sp.blow]) {
      for (let k = 0; k < 5; k++) {
        const p = puffs[nextPuff++ % puffs.length];
        w.group.localToWorld(hole.set(...h));
        p.m.position.copy(hole);
        p.v.set(d[0] + (rand() - 0.5) * 0.6, d[1] * (0.8 + rand() * 0.4), d[2] + (rand() - 0.5) * 0.6).applyQuaternion(w.group.quaternion);
        p.age = -k * 0.05; p.m.visible = true;
        p.m.material.color.set(w.bleeding ? 0xc8382c : 0xf4fbff);     // at the last she spouts blood
      }
    }
  }

  // White water thrown up all about a place along her.
  function splash(w, along) {
    for (let k = 0; k < 16; k++) {
      const p = puffs[nextPuff++ % puffs.length], a = k * 0.39;
      w.group.localToWorld(hole.set(along, 0.6, 0)); p.m.position.copy(hole).setY(0.8);
      p.v.set(Math.cos(a) * 5, 3 + rand() * 4, Math.sin(a) * 5);
      p.age = -k * 0.02; p.m.visible = true; p.m.material.color.set(0xf4fbff);
    }
  }

  function update(dt, t, ship, iceEdge) {
    edge = iceEdge;
    for (const w of [...list]) {
      const g = w.group, p = g.position;
      if (w.state === 'dead') {
        w.clock += dt;
        if (w.alongside) {                         // made fast along the starboard side
          const h = ship.heading, k = Math.min(1, dt * 2);
          p.x += (ship.pos.x - Math.sin(h) * 4.8 - p.x) * k;
          p.z += (ship.pos.z + Math.cos(h) * 4.8 - p.z) * k;
          w.heading += wrap(h - w.heading) * k;
        }
        g.rotation.set(Math.min(Math.PI, w.clock * 1.2), -w.heading, 0);
        const down = w.sinks ? w.clock > 2 : w.cast;
        p.y += ((down ? -10 : -0.6) - p.y) * Math.min(1, dt * (down ? 0.3 : 1));
        if (p.y < -8.5) { scene.remove(g); list.splice(list.indexOf(w), 1); spawn(ship.pos); }
        continue;
      }
      if (w.state === 'escaped' && (w.away -= dt) <= 0) {
        w.state = 'free'; w.sighted = w.known = false;
      }
      const fleeing = w.state !== 'free';
      if (w.state === 'fast') w.phase = 'up';
      else if (w.state === 'free' && (w.clock -= dt) <= 0) {
        w.phase = w.phase === 'up' ? 'down' : 'up';
        w.clock = w.phase === 'up' ? 10 + rand() * 8 : 7 + rand() * 7;
        w.diveT = 0;
      }
      w.diveT += dt;

      if (fleeing) {                               // run from the ship
        const from = Math.atan2(p.z - ship.pos.z, p.x - ship.pos.x);
        w.heading += wrap(from - w.heading) * Math.min(1, dt * 0.5);
      } else {                                     // wander, and keep to the grounds
        w.turn = (w.turn + (rand() - 0.5) * dt * 0.6) * 0.98;
        w.heading += w.turn * dt;
      }
      if (p.z < edge + 15) w.heading += wrap(Math.PI / 2 - w.heading) * Math.min(1, dt * 1.5);   // out of the pack
      else if (p.x > shoreX(p.z) - 45 || Math.abs(p.z) > EDGE - 40 || p.x < -EDGE + 40) {
        w.heading += wrap(Math.atan2(-p.z, -200 - p.x) - w.heading) * Math.min(1, dt * 0.8);
      }
      const speed = fleeing ? w.sp.flee : w.sp.wander;
      p.x += Math.cos(w.heading) * speed * dt;
      p.z += Math.sin(w.heading) * speed * dt;
      // Going down she rounds her back and throws her flukes clear of the water; now and then one leaps clean out of it.
      const diving = w.phase === 'down' && w.diveT < 3.2;
      p.y += ((w.phase === 'up' ? -0.35 : diving ? -1.5 : -5.5) - p.y) * Math.min(1, dt * (diving ? 0.9 : 0.8));
      w.pitch += ((diving ? -0.85 * Math.sin((w.diveT / 3.2) * Math.PI * 0.75) : 0) - w.pitch) * Math.min(1, dt * 2.4);
      let roll = w.state === 'fast' ? Math.sin(t * 1.3 + w.seed) * 0.28 : Math.sin(t * 0.5 + w.seed) * 0.08;
      if (w.leap > 0) {
        w.leap -= dt; const k = 1 - w.leap / 2.2;
        p.y = -2 + Math.sin(k * Math.PI) * 6.5; w.pitch = 1.15 * Math.cos(k * Math.PI * 0.9); roll = k * 2.2;
        if (w.leap <= 0) { p.y = -1; splash(w, 0); }
      } else if (w.state === 'free' && w.phase === 'up' && w.sp.leaps && rand() < dt * w.sp.leaps) { w.leap = 2.2; splash(w, 2); }
      g.rotation.set(roll, -w.heading, w.pitch);
      g.userData.pivot.rotation.z = Math.sin(t * (w.angry ? 9 : fleeing ? 4 : 1.6) + w.seed) * (w.angry ? 0.7 : 0.3);

      if (w.surfaced && (w.spoutIn -= dt) <= 0) { blow(w); w.spoutIn = fleeing ? 1.8 : 3.5 + rand() * 2; }
    }
    for (const p of puffs) {
      if (p.age > 1.8) { p.m.visible = false; continue; }
      p.age += dt;
      if (p.age < 0) continue;
      p.m.position.addScaledVector(p.v, dt);
      p.v.multiplyScalar(1 - Math.min(1, dt * 1.6));
      p.m.scale.setScalar(0.5 + p.age * 1.9);
      p.m.material.opacity = 0.8 * (1 - p.age / 1.8);
    }
  }

  const dist = (w, pos) => Math.hypot(w.group.position.x - pos.x, w.group.position.z - pos.z);
  return {
    list,
    update,
    // A new season: the whales lie where they lie this year (see the report in season.js).
    restock(where, iceEdge) {
      bias = where; edge = iceEdge;
      for (const w of list) scene.remove(w.group);
      list.length = 0;
      for (let i = 0; i < COUNT; i++) spawn(null);
    },
    within: (pos, r) => list.filter((w) => w.state === 'free' && dist(w, pos) < r),
    nearest(pos, r) {
      let best = null, bd = r;
      for (const w of list) if (w.state === 'free' && dist(w, pos) < bd) { best = w; bd = dist(w, pos); }
      return best;
    },
    hunt(w) { w.state = 'fast'; },
    // She lashes out: white water thrown up all about her flukes.
    thrash(w) { splash(w, -5.5); },
    escape(w) { Object.assign(w, { state: 'escaped', away: 25, phase: 'down', diveT: 0, angry: false }); },
    kill(w, sinks) { Object.assign(w, { state: 'dead', clock: 0, sinks }); },
  };
}
