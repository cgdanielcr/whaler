// Ice: flat floes and a few tall bergs scattered over the sea. The ship
// cannot sail through them.
import * as THREE from 'three';
import { shoreX, EDGE, BERTH, seeded } from './world.js';
import { bake } from './bake.js';
import { PUFF, RIM, lying, softMat } from './soft.js';

// A floe: a cake of ice with a ragged edge, its snow drifted into ridges and a hummock, and a blue lip worn by the sea.
function floe(r, rand, white, blue) {
  const n = 20, edge = Array.from({ length: n }, () => r * (0.86 + rand() * 0.22)), top = 0.42 + r * 0.05, rings = [0.001, 0.3, 0.55, 0.78, 0.95], hx = rand() - 0.5, hz = rand() - 0.5, g = new THREE.Group();
  const at = (i, k) => { const a = ((i % n) / n) * 6.283, d = edge[i % n] * k; return [Math.cos(a) * d, Math.sin(a) * d]; };
  const grid = (rows, y) => { const pos = [], idx = []; rows.forEach((k, j) => { for (let i = 0; i < n; i++) { const [x, z] = at(i, k); pos.push(x, y(x, z, j), z); } });
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n); idx.push(a, b, a + n, b, b + n, a + n); }
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setIndex(idx); return m; };
  const drift = (x, z) => 0.14 * Math.sin(x * 1.3 + z * 0.6 + r) + 0.1 * Math.sin(z * 2.1 - x * 0.7) + (0.12 * r) * Math.exp(-((x / r - hx) ** 2 + (z / r - hz) ** 2) * 14);
  g.add(new THREE.Mesh(grid(rings, (x, z, j) => top + (j === rings.length - 1 ? -0.06 : drift(x, z))), white));
  g.add(new THREE.Mesh(grid([0.95, 1.0, 0.97, 1.03], (x, z, j) => [top - 0.06, top - 0.22, 0.2, -0.3][j]), blue));
  return g;
}
// A berg: a cluster of leaning crags, one or two of them running up to a peak, on a worn foot.
function bergMesh(r, rand, white, blue) {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + rand(), d = i ? r * (0.3 + rand() * 0.28) : 0, h = i ? r * (0.5 + rand() * 0.85) : r * (1.3 + rand() * 0.5), w = r * (i ? 0.42 : 0.52);
    const geo = new THREE.CylinderGeometry(w * (0.12 + rand() * 0.3), w, h, 7, 3), p = geo.attributes.position, lean = (rand() - 0.5) * 0.5;
    for (let k = 0; k < p.count; k++) {                    // the same crack for every point at the same place, so the crag stays whole
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), v = y / h + 0.5, j = Math.sin(x * 5.1 + y * 3.3 + z * 7.7 + i) * 0.09 * r * v;
      p.setXYZ(k, x + lean * v * w * 2 + j, y + (Math.hypot(x, z) > 0.01 ? j : 0), z - j);
    }
    const crag = new THREE.Mesh(geo.toNonIndexed(), i % 3 === 2 ? blue : white);
    crag.position.set(Math.cos(a) * d, h / 2 - 0.4, Math.sin(a) * d); crag.rotation.y = rand() * 6; g.add(crag);
  }
  g.add(floe(r * 0.92, rand, white, blue));
  return g;
}

export function makeIce(scene) {
  const rand = seeded(11), floes = [], all = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: 0xd3e6f4, emissive: 0x1a3650, flatShading: true, roughness: 0.55 });
  const blue = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: 0x8cc6da, emissive: 0x123c50, flatShading: true, roughness: 0.55 });

  for (let tries = 0; floes.length < 85 && tries < 3000; tries++) {
    const z = (rand() * 2 - 1) * (EDGE - 20);
    const x = -EDGE + 20 + rand() * (shoreX(z) - 14 + EDGE - 20);
    if (Math.hypot(x - BERTH.x, z - BERTH.z) < 55) continue;          // keep the harbour clear
    const berg = rand() < 0.15;
    const r = berg ? 5 + rand() * 6 : 1.5 + rand() * rand() * 8;
    if (floes.some((f) => Math.hypot(f.x - x, f.z - z) < f.r + r + 4)) continue;

    const mesh = berg ? bergMesh(r, rand, white, blue) : floe(r, rand, white, blue);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = rand() * 6.3;
    all.add(mesh);
    floes.push({ x, z, r, berg });
  }
  // Under each floe the pale green of the ice below the water, and a broken rim of slush about it.
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const cards = (map, color, opacity, k, y) => {
    const m = new THREE.InstancedMesh(lying, softMat(map, { color, opacity }), floes.length);
    floes.forEach((f, i) => m.setMatrixAt(i, m4.compose(new THREE.Vector3(f.x, y, f.z), q.setFromAxisAngle(up, f.x), new THREE.Vector3(1, 1, 1).multiplyScalar(f.r * k + 0.5))));
    m.renderOrder = 0; m.frustumCulled = false; scene.add(m);
  };
  cards(PUFF, 0x6fdccf, 0.6, 1.65, 0.36); cards(RIM, 0xeafaf6, 0.55, 1.12, 0.44);
  scene.add(bake(all));        // all the ice drawn as two shapes

  return {
    floes,
    // Shove a point out of any floe it has run into. True if it hit one.
    push(pos, radius) {
      let hit = false;
      for (const f of floes) {
        const dx = pos.x - f.x, dz = pos.z - f.z, d = Math.hypot(dx, dz), min = f.r * 0.9 + radius;
        if (d < min && d > 0.001) {
          pos.x = f.x + (dx / d) * min;
          pos.z = f.z + (dz / d) * min;
          hit = true;
        }
      }
      return hit;
    },
  };
}
