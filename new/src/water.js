// The sea: a faceted, moving surface, deep blue offshore and paler over the
// shallows, a little see-through so a sounding whale shows as a dark shape.
import * as THREE from 'three';
import { shoreX, EDGE, seeded } from './world.js';

// The slope of the small waves at a place: three sizes of them, drawn out across the wind and running down it.
const RIPPLES = `
  vec2 h2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453) * 2.0 - 1.0; }
  vec2 wave(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
  vec2 ripples(vec2 at) {
    vec2 q = vec2(dot(at, uDir), dot(at, vec2(-uDir.y, uDir.x)));                 // down the wind, and across it
    vec2 s = wave(q * vec2(0.2, 0.085) - vec2(uTime * 0.28, 0.0)) * 0.2 + wave(q * vec2(0.62, 0.24) - vec2(uTime * 0.75, uTime * 0.08)) * 0.24
           + wave(q * vec2(1.7, 0.7) - vec2(uTime * 1.5, 0.0)) * 0.16;
    s *= 0.8 + 0.7 * uCaps;
    return uDir * s.x + vec2(-uDir.y, uDir.x) * s.y;
  }
`;

export function makeWater(scene) {
  const rand = seeded(3);
  const size = EDGE * 2 + 60, seg = 150, step = size / seg;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);

  const p = geo.attributes.position, col = [];
  const deep = new THREE.Color(0x147f9e), shallow = new THREE.Color(0x5fd6cb), foam = new THREE.Color(0xe9fbf8), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + (rand() - 0.5) * step * 0.7;
    const z = p.getZ(i) + (rand() - 0.5) * step * 0.7;
    p.setX(i, x); p.setZ(i, z);
    const t = Math.max(0, Math.min(1, 1 - (shoreX(z) - x) / 45));
    c.copy(deep).lerp(shallow, t * t).multiplyScalar(0.9 + rand() * 0.18);
    if (t > 0.86) c.lerp(foam, Math.min(0.75, (t - 0.86) * 5 * rand()));       // surf along the shore
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));

  const uTime = { value: 0 }, uAmp = { value: 1 }, uDir = { value: new THREE.Vector2(1, 0) }, uCaps = { value: 0.3 }, uSun = { value: new THREE.Vector2(0, -1) }, uFocus = { value: new THREE.Vector2() }, uRoad = { value: new THREE.Color(0, 0, 0) };
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.55, metalness: 0.05,
    transparent: true, opacity: 0.86,
  });
  // The swell is worked out on the graphics card, so the whole sea can move.
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime, uAmp, uDir, uCaps, uSun, uFocus, uRoad });
    // The swell runs down the wind, with a cross sea over it; the crests catch the light and, when it blows, break white.
    shader.vertexShader = 'uniform float uTime;\nuniform float uAmp;\nuniform vec2 uDir;\nvarying float vCrest;\nvarying vec2 vSea;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `vec3 transformed = vec3(position);
       float along = dot(position.xz, uDir), across = dot(position.xz, vec2(-uDir.y, uDir.x));
       float w = 0.24 * sin(along * 0.33 - uTime * 1.3) + 0.17 * sin(across * 0.27 + along * 0.11 - uTime * 0.9)
               + 0.10 * sin((along + across) * 0.71 - uTime * 2.1);
       transformed.y += uAmp * w;
       vCrest = w / 0.51;
       vSea = position.xz;`);
    shader.fragmentShader = 'uniform float uCaps;\nuniform vec2 uSun;\nuniform vec2 uFocus;\nuniform vec3 uRoad;\nuniform float uTime;\nuniform vec2 uDir;\nvarying float vCrest;\nvarying vec2 vSea;\n' + RIPPLES + shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       diffuseColor.rgb += vec3(0.07, 0.15, 0.14) * smoothstep(0.0, 0.9, vCrest);
       diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.98, 0.97), uCaps * smoothstep(0.72, 0.98, vCrest));
       diffuseColor.rgb *= 1.0 - 0.2 * smoothstep(-0.05, -0.9, vCrest);
       // Broad lighter and darker reaches of water, and cat's-paws of wind drifting over it.
       float reach = sin(vSea.x * 0.021 + sin(vSea.y * 0.017) * 2.0) * sin(vSea.y * 0.019 + sin(vSea.x * 0.013) * 2.0);
       vec2 d = vSea - uDir * uTime * 3.0;
       float paw = smoothstep(0.55, 0.95, sin(d.x * 0.09 + sin(d.y * 0.05) * 1.7) * sin(d.y * 0.07 + sin(d.x * 0.04) * 1.9));
       diffuseColor.rgb *= 1.0 + 0.09 * reach - 0.1 * paw * (0.4 + uCaps);
       diffuseColor.rgb += vec3(0.0, 0.035, 0.03) * reach;`).replace('#include <opaque_fragment>',
      `// The water keeps its own colour whatever the light, and only leans toward the sun's.
       vec3 lw = vec3(0.299, 0.587, 0.114);
       outgoingLight = mix(outgoingLight, diffuseColor.rgb * dot(outgoingLight, lw) / max(0.02, dot(diffuseColor.rgb, lw)), 0.62);
       // The road of light the low sun or the moon lays on the water, broken into dabs by the waves that tilt toward it.
       vec2 off = vSea - uFocus; float up = dot(off, uSun), wide = dot(off, vec2(-uSun.y, uSun.x));
       float road = exp(-wide * wide / (130.0 + 9.0 * max(0.0, up + 45.0))) * smoothstep(-60.0, 40.0, up);
       float tilt = dot(slope, uSun) * 0.45 + dot(ripples(vSea * 2.9 + 40.0), uSun) * 0.75;
       outgoingLight += mix(uRoad, vec3(dot(uRoad, lw)), 0.18) * (road * (0.07 + 1.9 * smoothstep(0.12, 0.34, tilt)) + 0.1 * smoothstep(0.26, 0.44, tilt));
       #include <opaque_fragment>`).replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
       vec2 slope = ripples(vSea);
       normal = normalize((viewMatrix * vec4(-slope.x, 1.0, -slope.y, 0.0)).xyz);`);
  };

  const sea = new THREE.Mesh(geo, mat);
  sea.receiveShadow = true;
  sea.renderOrder = -1;       // drawn before foam and spouts, so they sit on top
  scene.add(sea);

  // The bottom, seen dimly through the water.
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x0c4a63 }));
  bed.position.y = -8;
  scene.add(bed);

  // amp: how heavy the swell is; 1 in fair weather, more in a gale.
  // from: where the wind blows from; blow: how hard, by its drive.
  return {
    // The light on it: day from daylight.js, focus where the one looking on looks.
    light(day, focus) {
      uFocus.value.set(focus.x, focus.z); uSun.value.set(day.at.x, day.at.z).normalize();
      uRoad.value.copy(day.sun).multiplyScalar(day.shine * Math.min(1, day.sunK) * (0.15 + 0.85 * Math.max(0, Math.min(1, (day.dark ? 125 : 100) / Math.max(30, day.at.y) - 0.8))));
    },
    update(t, amp = 1, from = Math.PI, blow = 0.5) {
      uTime.value = t; uAmp.value = amp;
      uDir.value.set(-Math.cos(from), -Math.sin(from));
      uCaps.value += (Math.max(0, Math.min(0.85, (blow - 0.6) * 1.5)) - uCaps.value) * 0.02;
    },
  };
}
