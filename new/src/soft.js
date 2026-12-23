// Soft things: spray, smoke and foam. Painted once onto small canvases as
// loose dabs, and shown on flat cards: standing cards turned to face the
// one looking on (who never moves round), or lying flat on the water.
import * as THREE from 'three';
import { seeded } from './world.js';

function dabs(n, spread, size, seed, hole = 0) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), rand = seeded(seed);
  for (let i = 0; i < n; i++) {
    const a = rand() * 6.283, d = (hole + (1 - hole) * Math.sqrt(rand())) * spread, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = size * (0.5 + rand());
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, `rgba(255,255,255,${0.35 + rand() * 0.4})`); s.addColorStop(0.55, 'rgba(255,255,255,0.22)'); s.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  return new THREE.CanvasTexture(c);
}
export const PUFF = dabs(26, 34, 20, 3), FOAM = dabs(34, 44, 17, 5), RIM = dabs(90, 50, 11, 9, 0.74);

// A card facing the one looking on (LOOK in view.js), and a card lying on the sea.
const facing = new THREE.Matrix4().lookAt(new THREE.Vector3(-1, 1.3, 1), new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
export const standing = new THREE.PlaneGeometry(1.7, 1.7).applyMatrix4(facing);
export const lying = new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2);
// Soft things take no light of their own accord, so they are told the hour: lightSoft dims and tints them all.
export function softMat(map, o = {}) {
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, ...o });
  m.onBeforeCompile = (s) => { s.uniforms.uAir = air; s.fragmentShader = 'uniform vec3 uAir;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= uAir;\n#include <opaque_fragment>'); };
  return m;
}
const air = { value: new THREE.Color(1, 1, 1) };
export function lightSoft(day) {
  const k = 0.42 + 0.58 * (1 - day.dark);
  air.value.copy(day.sky).lerp(day.sun, 0.35).multiplyScalar(k * 1.1);
}
