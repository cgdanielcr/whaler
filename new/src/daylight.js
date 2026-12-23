// The hours of light. A day of light takes four minutes, far slower than the
// ship's calendar runs, so the eye can enjoy it: she sails at sunrise, the
// sun climbs, the afternoon turns gold, dusk goes violet with every lamp lit,
// and there is a moon. The sun comes up in the north-east and goes down in
// the north-west, as it does in summer in these latitudes.
import * as THREE from 'three';

const DAY = 240;                 // seconds from one sunrise to the next
export const SUNRISE = 0.05;    // the hour she lies at the wharf and casts off

// hour, sun (or moon): colour, strength, place; sky, ground: the light from above and below, and its strength;
// back: behind the sea; glow: the light in the air, and how strong; shadow: what the darks lean to; lamp: how far the lamps tell.
const HOURS = [
  [0.0, { sun: 0xff9358, sunK: 2.7, at: [78, 36, -90], sky: 0xb39cc8, ground: 0x4a5078, skyK: 1.75, back: 0x24405c, glow: 0xff9d62, glowK: 0.34, shadow: 0x8f86c8, lamp: 0.6 }],
  [0.09, { sun: 0xffd2a0, sunK: 3.0, at: [55, 66, -90], sky: 0xdcdcec, ground: 0x33586e, skyK: 1.35, back: 0x14506a, glow: 0xffd9a0, glowK: 0.2, shadow: 0xb4b8e0, lamp: 0.12 }],
  [0.26, { sun: 0xfff1da, sunK: 2.9, at: [-5, 112, -66], sky: 0xdcefff, ground: 0x1c5064, skyK: 1.3, back: 0x10546e, glow: 0xfff2d0, glowK: 0.07, shadow: 0xc8d8f0, lamp: 0 }],
  [0.48, { sun: 0xffe4b8, sunK: 3.0, at: [-62, 86, -70], sky: 0xe2e6f0, ground: 0x20505f, skyK: 1.2, back: 0x12536a, glow: 0xffe0a4, glowK: 0.14, shadow: 0xbcc4e8, lamp: 0 }],
  [0.64, { sun: 0xffb768, sunK: 3.3, at: [-102, 50, -58], sky: 0xeec8b2, ground: 0x4a5c74, skyK: 1.55, back: 0x1c4c60, glow: 0xffb05a, glowK: 0.32, shadow: 0x9c96d4, lamp: 0.2 }],
  [0.75, { sun: 0xff7038, sunK: 3.0, at: [-116, 30, -56], sky: 0xa386c4, ground: 0x4a4a78, skyK: 1.7, back: 0x2c3866, glow: 0xff6e34, glowK: 0.42, shadow: 0x7a70c0, lamp: 0.75 }],
  [0.8, { sun: 0xb06a80, sunK: 0.5, at: [-116, 40, -60], sky: 0x7478b0, ground: 0x36406e, skyK: 1.65, back: 0x1b2850, glow: 0xb06080, glowK: 0.2, shadow: 0x7078c0, lamp: 1 }],
  [0.85, { sun: 0xa9c4f4, sunK: 1.35, at: [-46, 92, -70], sky: 0x6076ac, ground: 0x2a3c66, skyK: 1.55, back: 0x0e2040, glow: 0xa4c0f4, glowK: 0.12, shadow: 0x7088c8, lamp: 1 }],
  [0.95, { sun: 0xa9c4f4, sunK: 1.2, at: [34, 88, -80], sky: 0x6478ae, ground: 0x2c3e68, skyK: 1.55, back: 0x122444, glow: 0xa4c0f4, glowK: 0.12, shadow: 0x7488c8, lamp: 1 }],
];
// The weather lays its own hand on the hour: how much sun gets through, how far the colours go to
// grey, how thick the air, how the sun lies on the water, and how heavy the cloud shadow.
export const SKIES = {
  fair: { sun: 1, grey: 0, sky: 1, shine: 0.9, mist: 0, shade: 0.18 },
  overcast: { sun: 0.5, grey: 0.6, sky: 1.15, shine: 0.12, mist: 0.15, shade: 0.3 },
  mist: { sun: 0.5, grey: 0.45, sky: 1.35, shine: 0.1, mist: 1, shade: 0.08 },
  fresh: { sun: 0.85, grey: 0.25, sky: 1.05, shine: 0.5, mist: 0, shade: 0.3 },
  gale: { sun: 0.42, grey: 0.75, sky: 1.1, shine: 0, mist: 0.35, shade: 0.34 },
};
const COLOURS = ['sun', 'sky', 'ground', 'back', 'glow', 'shadow'], NUMBERS = ['sunK', 'skyK', 'glowK', 'lamp'];
const GREY = { sun: 0xc4d0d8, sky: 0xa9b7c2, ground: 0x1c3644, back: 0x163848, glow: 0xb9c6cc, shadow: 0xb6c2d2 };
const FORCED = { dawn: 0.0, morning: 0.1, noon: 0.26, golden: 0.65, dusk: 0.755, night: 0.87 }[new URLSearchParams(location.search).get('hour')];
HOURS.push([1, HOURS[0][1]]);

export function makeDaylight() {
  const now = { at: new THREE.Vector3(), hour: SUNRISE, dark: 0 }, a = new THREE.Color(), b = new THREE.Color();
  for (const c of COLOURS) now[c] = new THREE.Color();
  const mix = { sun: 1, grey: 0, sky: 1, shine: 0.9, mist: 0, shade: 0.18 };

  // dt: seconds of the world gone by; real: seconds of the eye's; sky: which of SKIES; moored: she lies at the wharf.
  now.update = (dt, real, sky, moored) => {
    now.hour = FORCED ?? (moored ? SUNRISE : (now.hour + dt / DAY) % 1);
    for (const k in mix) mix[k] += (SKIES[sky][k] - mix[k]) * Math.min(1, real * 0.35);
    let i = 1; while (HOURS[i][0] < now.hour) i++;
    const [h0, p] = HOURS[i - 1], [h1, q] = HOURS[i], raw = (now.hour - h0) / (h1 - h0), f = raw * raw * (3 - 2 * raw), of = (n) => p[n] + (q[n] - p[n]) * f;
    now.at.set(...p.at.map((n, j) => n + (q.at[j] - n) * f));
    for (const n of NUMBERS) now[n] = of(n);
    now.dark = now.lamp;
    const dim = 1 - 0.62 * now.lamp * mix.grey;            // a grey night is darker than a grey noon
    for (const c of COLOURS) now[c].copy(a.set(p[c]).lerp(b.set(q[c]), f)).lerp(b.set(GREY[c]).multiplyScalar(dim), mix.grey * (1 - 0.35 * now.lamp));
    now.sunK *= mix.sun; now.skyK *= mix.sky * 1.25; now.glowK *= 1 - 0.7 * mix.grey;
    now.shine = mix.shine; now.mist = mix.mist; now.shade = mix.shade; now.lamp = Math.min(1, now.lamp + mix.grey * 0.45);
  };
  return now;
}
