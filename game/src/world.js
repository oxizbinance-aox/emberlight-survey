// Emberlight Survey — world.js
// Builds the Veyr Sector: the starfield, the seven planets, the three bonus
// sites and Lantern Station. Everything is placed from the config plus a
// seeded generator, so the sector is the same every run with the same seed
// and the screenshots are reproducible.

import { PLANETS, SITES, STATION, WORLD } from './config.js';
import { makeRng, range } from './random.js';

export function buildWorld(seed) {
  const rng = makeRng(seed);

  // Three depth layers of stars so the sector has parallax when the camera
  // moves; each star carries its layer, position, size and twinkle phase.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [380, 250, 140][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * WORLD.width,
        y: rng() * WORLD.height,
        layer,
        size: range(rng, 0.9, 2.2 + layer * 0.6),
        phase: rng() * Math.PI * 2,
        warm: rng() < 0.22,
      });
    }
  }

  // Drifting asteroid specks: grey texture in the empty reaches, so no
  // view of the sector is ever bare black.
  const asteroids = [];
  for (let i = 0; i < 70; i++) {
    asteroids.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      size: range(rng, 1.5, 4.5),
      rot: rng() * Math.PI * 2,
    });
  }

  // Soft nebula blobs, fixed positions, drawn as radial gradients.
  const nebulae = [];
  for (let i = 0; i < 12; i++) {
    nebulae.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      r: range(rng, 320, 640),
      hue: i % 3,
    });
  }
  // Two hero nebulae anchor the sector's busiest approaches — the Seren
  // run and the Veyr home approach — so the cover shot is never bare.
  nebulae.push({ x: 1500, y: 1000, r: 620, hue: 0 });
  nebulae.push({ x: 2200, y: 1000, r: 560, hue: 1 });

  // Planets and sites are the config's data plus runtime survey state.
  const planets = PLANETS.map((p) => ({
    ...p,
    charted: false,
    // Orbit ring radius drawn around each planet, for navigation at a glance.
    ring: p.radius + 130,
    spin: rng() * Math.PI * 2,
  }));
  const sites = SITES.map((s) => ({ ...s, charted: false }));

  const station = {
    ...STATION,
    // The station circles Veyr Prime; its angle advances with mission time.
    angle: -0.6,
  };

  return { seed, stars, asteroids, nebulae, planets, sites, station };
}

// Station position at a given mission time (seconds since launch).
export function stationPosition(world, timeSeconds) {
  const home = world.planets[0];
  const a = world.station.angle + world.station.orbitSpeed * timeSeconds;
  return {
    x: home.x + Math.cos(a) * world.station.orbitRadius,
    y: home.y + Math.sin(a) * world.station.orbitRadius,
  };
}

// The nearest chartable body or site inside scan range of a point, or null.
export function nearestScannable(world, x, y, rangeLimit) {
  let best = null;
  let bestD = rangeLimit;
  for (const p of world.planets) {
    if (p.charted) continue;
    const d = Math.hypot(p.x - x, p.y - y) - p.radius;
    if (d < bestD) { bestD = d; best = { kind: 'planet', body: p, edge: d }; }
  }
  for (const s of world.sites) {
    if (s.charted) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { bestD = d; best = { kind: 'site', body: s, edge: d }; }
  }
  return best;
}
