// The look of the weather: the light by the hour (see daylight.js) and as it comes on
// to blow, the shadows of clouds drifting down the wind across the sea, the
// white streaks the wind tears off the wave tops, and rain in a gale.
import * as THREE from 'three';
import { dayOfYear } from './season.js';
import { makeGlints } from './glints.js';
import { makeDaylight, SKIES } from './daylight.js';
import { lightCanvas } from './rig.js';
import { lightSoft } from './soft.js';

// What the sky may be on a quiet day, early in the season and late.
const EARLY = ['fair', 'fair', 'fair', 'fair', 'overcast', 'mist'], LATE = ['fair', 'fair', 'overcast', 'overcast', 'mist', 'mist'];
const FORCED = new URLSearchParams(location.search).get('sky');
const CLOUDS = 9, STREAKS = 70, SPAN = 150;

function softDisc() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.6, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function makeWeather(view, voyage) {
  const { scene, sun, sky, sunFrom } = view, rain = document.getElementById('rain'), snow = document.getElementById('snow'), haze = document.getElementById('haze');
  const glints = makeGlints(scene);
  const day = makeDaylight(), lit = new THREE.Color();
  let today = -1, skyNow = 'fair';

  // Cloud shadows: soft dark patches lying on the sea.
  const shade = new THREE.MeshBasicMaterial({ map: softDisc(), color: 0x04202e, transparent: true, opacity: 0.2, depthWrite: false });
  const clouds = Array.from({ length: CLOUDS }, (_, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade);
    m.scale.set(50 + (i * 37) % 60, 1, 34 + (i * 53) % 44);
    m.position.set(((i * 97) % (SPAN * 2)) - SPAN, 0.75, ((i * 61) % (SPAN * 2)) - SPAN);
    m.rotation.y = i; m.renderOrder = 0;
    scene.add(m);
    return m;
  });

  // Wind streaks: thin white dashes on the water, running down the wind.
  const dash = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const streaks = new THREE.InstancedMesh(dash, new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.2, depthWrite: false }), STREAKS);
  streaks.renderOrder = 0; streaks.frustumCulled = false;
  scene.add(streaks);
  const at = Array.from({ length: STREAKS }, (_, i) => ({ x: ((i * 73) % 200) - 100, z: ((i * 131) % 200) - 100, life: (i * 0.37) % 1, len: 1 + (i % 4) * 0.7 }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const wrapTo = (n, c) => c + ((((n - c + SPAN) % (SPAN * 2)) + SPAN * 2) % (SPAN * 2)) - SPAN;

  return {
    // real: seconds gone by; from: where the wind blows from; blow: how hard (its drive); focus: where the camera looks.
    day,
    get dim() { return Math.min(1, day.mist + day.dark + (voyage.season.gale ? 0.8 : 0)); },   // how thick or dark it is
    update(real, t, from, blow, focus, dt) {
      const s = voyage.season, v = voyage.v, late = dayOfYear(v.date) > 235;
      if (v.days !== today && (today = v.days) % 3 === 0) { const list = late ? LATE : EARLY; skyNow = list[Math.floor(Math.random() * list.length)]; }   // the sky changes every few days
      if (!voyage.atSea()) skyNow = 'fair';
      if (FORCED in SKIES) skyNow = FORCED;
      const blowing = s.gale ? 'gale' : s.wind === 'strong breeze' ? 'fresh' : skyNow;
      day.update(dt, real, voyage.atSea() ? blowing : 'fair', !voyage.atSea());
      sunFrom.copy(day.at);
      sun.color.copy(day.sun); sun.intensity = day.sunK;
      sky.color.copy(day.sky); sky.groundColor.copy(day.ground); sky.intensity = day.skyK;
      scene.background.copy(day.back);
      // Her canvas takes the light, and glows most when the sun is low and behind it.
      lightCanvas(lit.copy(day.sun).lerp(day.sky, 0.45), 0.1 + 0.3 * day.sunK * (0.35 + 0.65 * Math.max(0, 1 - day.at.y / 115)));
      lightSoft(day);
      const cold = voyage.atSea() && (s.edge - v.pos.z > -110 || dayOfYear(v.date) > 262);
      snow.classList.toggle('on', cold && !s.gale && skyNow !== 'fair');
      haze.style.opacity = (day.mist * (0.8 - 0.45 * day.dark)).toFixed(2);
      glints.update(real, focus, from, 0.25 * day.shine * (1 - 0.6 * day.dark), day.mist);
      shade.opacity = day.shade * (1 - 0.7 * day.dark);
      rain.classList.toggle('on', s.gale && voyage.atSea());

      const dx = -Math.cos(from), dz = -Math.sin(from);                 // the way the wind blows
      for (const c of clouds) {
        c.position.x = wrapTo(c.position.x + dx * real * (1.5 + 5 * blow), focus.x);
        c.position.z = wrapTo(c.position.z + dz * real * (1.5 + 5 * blow), focus.z);
      }
      q.setFromAxisAngle(up, -Math.atan2(dz, dx));
      const show = Math.round(STREAKS * Math.min(1, Math.max(0.12, blow * 1.1 - 0.25)));
      at.forEach((a, i) => {
        a.life += real * (0.25 + 0.2 * (i % 3));
        if (a.life > 1) { a.life = 0; a.x = focus.x + (Math.random() - 0.5) * 170; a.z = focus.z + (Math.random() - 0.5) * 170; }
        a.x += dx * real * (6 + 16 * blow); a.z += dz * real * (6 + 16 * blow);
        const fade = i < show ? Math.sin(a.life * Math.PI) : 0;
        m4.compose(p.set(a.x, 0.42, a.z), q, sc.set(a.len * (0.5 + blow) * fade + 0.001, 1, 0.13 * fade + 0.001));
        streaks.setMatrixAt(i, m4);
      });
      streaks.instanceMatrix.needsUpdate = true;
    },
  };
}
