// Lamplight: every lit window and lantern shares one flame, turned up as the
// light goes, and each throws a pool of warm light on the snow or the water
// about it. The tryworks throw the greatest of all when they are going.
import * as THREE from 'three';

export const FLAME = new THREE.MeshStandardMaterial({ color: 0xffcf7a, emissive: 0xffa53a, emissiveIntensity: 1.4, flatShading: true });

const VERT = 'varying vec2 vUv; varying vec3 vTint; void main() { vUv = uv - 0.5; vTint = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }';
const FRAG = 'varying vec2 vUv; varying vec3 vTint; void main() { float d = 1.0 - min(1.0, length(vUv) * 2.0); gl_FragColor = vec4(vTint * d * d, 1.0); }';

// places: [{ x, y, z, big, tint }], the lamps that never move. The first two pools follow the ship: her lantern and her fires.
export function makeLamps(scene, helm, places) {
  const n = places.length + 2, pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), n);
  pools.frustumCulled = false; pools.renderOrder = 3;
  scene.add(pools);
  const fire = new THREE.PointLight(0xff8a3c, 0, 22, 1.6);        // the ship's own light on her decks and canvas
  helm.object.add(fire);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const put = (i, x, y, z, big, k, tint) => { pools.setMatrixAt(i, m4.compose(p.set(x, y, z), q, s.set(big, 1, big))); pools.setColorAt(i, c.set(tint).multiplyScalar(k)); };

  return {
    // dark: how far the light has gone, 0 to 1. trying: the tryworks are going.
    update(t, dark, trying) {
      FLAME.emissiveIntensity = 0.9 + 2.6 * dark;
      const flick = 1 + 0.12 * Math.sin(t * 11) + 0.08 * Math.sin(t * 17.3), h = helm.heading, at = (x) => [helm.pos.x + Math.cos(h) * x, helm.pos.z + Math.sin(h) * x];
      const [sx, sz] = at(-7.6), [fx, fz] = at(2.2);
      put(0, sx, 0.62, sz, 13, dark * 0.5, 0xffa348);
      put(1, fx, 0.64, fz, 30, (trying ? 0.25 + 0.75 * dark : 0) * flick, 0xff6a24);
      places.forEach((l, i) => put(i + 2, l.x, l.y, l.z, l.big || 7, dark * 0.34, l.tint || 0xff9a40));
      fire.position.set(trying ? 2.2 : -5.6, trying ? 3.4 : 3.2, trying ? 0 : 0);
      fire.intensity = trying ? (12 + 45 * dark) * flick : 14 * dark;
      pools.instanceMatrix.needsUpdate = true; pools.instanceColor.needsUpdate = true;
    },
  };
}
