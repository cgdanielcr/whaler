// The hands at sea, as they are seen from outside: men at the wheel and the
// mastheads, the watch strolling in the waist, all tailing on to the braces
// when she goes about, and running up the shrouds and out along the yards
// when sail is made or taken in. They are the ship's own men in their own
// clothes; the watch below stays below.
import * as THREE from 'three';
import { makeCrewFigures } from './crewfig.js';
import { DECK_Y } from './hull.js';
import { MASTS, YARDS } from './rig.js';

const N = 15, H = Math.PI / 2;
const masthead = (m) => [m.x + 0.1, DECK_Y + m.h * 0.7, 0.25];
const POSTS = [{ p: [-6.65, DECK_Y, 0.05], pose: 'wheel', face: 0 }, { p: masthead(MASTS[0]), pose: 'lookout', face: 0 }, { p: masthead(MASTS[1]), pose: 'lookout', face: -H }];
const BRACES = [[-2.7, 1.2], [-3.1, 1.25], [-2.3, 1.2], [1.0, -1.2], [0.6, -1.25], [0.2, -1.2], [-2.5, -1.2], [-2.9, -1.2], [3.2, 1.3], [2.8, 1.35], [4.6, 0.7], [4.9, -0.7]];

export function makeSeaCrew(scene, helm, company) {
  const figs = makeCrewFigures(scene, N, false), world = new THREE.Matrix4(), v = new THREE.Vector3(), turn = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), out = new THREE.Quaternion();
  const men = Array.from({ length: N }, (_, i) => ({ p: [2 - i * 0.5, DECK_Y, (i % 2 ? 1 : -1) * 0.9], face: 0, pose: 'idle', aloft: 0, stroll: i * 3 }));
  let dressed = '', hauling = 0, wasTack = 0;

  // Walk or climb toward a place; true once there. Going aloft he goes to the shrouds, up them, and out.
  function go(m, to, dt, pace) {
    const d = [to[0] - m.p[0], to[1] - m.p[1], to[2] - m.p[2]], len = Math.hypot(...d), step = pace * dt;
    if (len <= step) { m.p = [...to]; return true; }
    for (let i = 0; i < 3; i++) m.p[i] += (d[i] / len) * step;
    if (Math.hypot(d[0], d[2]) > 0.05) m.face = Math.atan2(-d[2], d[0]);
    return false;
  }

  return {
    // job: which way sail is being handled (true while the hands are aloft); show: false while her decks are opened up.
    update(dt, t, show, job, plan) {
      const crew = company.alive().filter((m) => m.watch).slice(0, N), key = crew.map((m) => m.id).join();
      if (!show) { for (let i = 0; i < N; i++) figs.place(i, null, null, 0); figs.done(); figs.rings.visible = false; return; }
      if (key !== dressed && crew.length) { dressed = key; figs.dress(crew); }
      if (helm.tack !== wasTack || Math.abs(helm.turning || 0) > 0.25) hauling = 3; wasTack = helm.tack;
      hauling -= dt;
      const tier = plan < 1 ? [0, 2] : [1, 1];
      helm.object.updateMatrixWorld(true);
      world.copy(helm.object.children[0].matrixWorld).decompose(pos, turn, sc);
      men.forEach((m, i) => {
        const who = crew[i];
        if (!who) return figs.place(i, null, null, 0);
        let pose = 'walk';
        if (i < POSTS.length) { const s = POSTS[i]; m.p = [...s.p]; m.face = s.face + (i ? Math.sin(t * 0.35 + i * 2) * 1.2 : 0); pose = s.pose; }
        else if (job && i < 13) {                              // up the weather shrouds and out along the footropes
          const mast = MASTS[i % 2], yd = YARDS[tier[i % 4 > 1 ? 1 : 0]], y = DECK_Y + mast.h * yd.f - 0.42, side = i % 4 < 2 ? 1 : -1, z = side * (0.5 + ((i * 7) % 5) * 0.42);
          if (m.aloft === 0 && go(m, [mast.x - 0.2, DECK_Y + 0.3, side * 1.75], dt, 3.4)) m.aloft = 1;
          else if (m.aloft === 1) { pose = 'climb'; if (go(m, [mast.x, y, side * 0.35], dt, 3)) m.aloft = 2; m.face = side * H; }
          else if (m.aloft === 2) { pose = 'reef'; go(m, [mast.x + 0.02, y, z], dt, 1.4); m.face = 0; }
        } else if (m.p[1] > DECK_Y + 0.05) {                   // down again
          pose = 'climb'; if (go(m, [m.p[0], DECK_Y, Math.sign(m.p[2]) * 1.6], dt, 3.6)) m.aloft = 0; m.face = Math.sign(m.p[2]) * H;
        } else if (hauling > 0) {
          const b = BRACES[i % BRACES.length]; m.aloft = 0;
          if (go(m, [b[0], DECK_Y, b[1]], dt, 3)) { pose = 'haul'; m.face = b[1] > 0 ? 0.3 : -0.3; m.p[0] += Math.sin(t * 5) * 0.004; }
        } else {                                               // the watch about the deck, each on his own beat
          m.aloft = 0; m.stroll -= dt;
          if (m.stroll < 0) { m.stroll = 5 + Math.random() * 9; m.to = [-3.4 + Math.random() * 8.4, DECK_Y, (Math.random() < 0.5 ? -1 : 1) * (1.05 + Math.random() * 0.4)]; }
          if (!m.to || go(m, m.to, dt, 0.8)) pose = 'idle';
        }
        v.set(...m.p).applyMatrix4(world);
        figs.place(i, who, v, 1, false, m.face, pose, turn);
      });
      figs.done(); figs.rings.visible = false;
    },
  };
}
