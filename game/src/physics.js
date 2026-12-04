// Emberlight Survey — physics.js
// The ship's motion: thrust, drift, a whisper of gravity near planets, fuel
// burn, gas-giant scooping, station refuelling and docking. Pure update
// logic — no drawing here, so the numbers can be tested on their own.

import { FUEL, SCAN, SHIP, STATION } from './config.js';
import { angleDiff, clamp, dist } from './random.js';
import { stationPosition } from './world.js';

export function createShip() {
  return {
    // Launched from Lantern Station's orbit, nose pointed at open space.
    x: 2100, y: 1260, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: FUEL.max,
    thrusting: false,
    braking: false,
    scanProgress: 0,
    scanning: null,
  };
}

// One fixed step of ship motion. Returns a small report of what happened
// this step, which main.js turns into sounds, log lines and HUD flashes.
export function stepShip(ship, world, input, dt, timeSeconds, deepScan) {
  const report = { docked: false, scooped: false, scanned: null, outOfFuel: false };
  ship.thrusting = false;
  ship.braking = false;

  // Manual rotation, or the autopilot turning toward a clicked waypoint.
  const wp = input.waypoint;
  if (wp && !wp.screen) {
    const want = Math.atan2(wp.y - ship.y, wp.x - ship.x);
    const turn = angleDiff(ship.angle, want);
    const maxTurn = SHIP.turnRate * dt;
    ship.angle += clamp(turn, -maxTurn, maxTurn);
  } else {
    if (input.left) ship.angle -= SHIP.turnRate * dt;
    if (input.right) ship.angle += SHIP.turnRate * dt;
  }

  const wantThrust = input.thrust || (wp && !wp.screen);
  if (wantThrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - FUEL.thrustBurnPerSecond * dt);
    ship.thrusting = true;
    if (ship.fuel <= 0) report.outOfFuel = true;
  }
  if (input.retro && ship.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const bx = -ship.vx / speed;
      const by = -ship.vy / speed;
      ship.vx += bx * SHIP.retroAccel * dt;
      ship.vy += by * SHIP.retroAccel * dt;
      ship.fuel = Math.max(0, ship.fuel - FUEL.retroBurnPerSecond * dt);
      ship.braking = true;
    }
  }

  // A whisper of gravity: planets tug the ship when it flies close, so
  // a fast pass bends instead of flying straight.
  for (const p of world.planets) {
    const d = dist(ship.x, ship.y, p.x, p.y);
    if (d < p.radius + 500 && d > p.radius + 4) {
      const pull = (42000 / (d * d)) * dt;
      ship.vx += ((p.x - ship.x) / d) * pull * 60;
      ship.vy += ((p.y - ship.y) / d) * pull * 60;
    }
  }

  // Drag and the speed cap keep the ship controllable at any range.
  ship.vx *= Math.max(0, 1 - SHIP.drag * dt);
  ship.vy *= Math.max(0, 1 - SHIP.drag * dt);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x = clamp(ship.x + ship.vx * dt, 40, 4160);
  ship.y = clamp(ship.y + ship.vy * dt, 40, 2960);
  if (ship.x <= 40 || ship.x >= 4160) ship.vx = 0;
  if (ship.y <= 40 || ship.y >= 2960) ship.vy = 0;

  // Waypoint reached: close enough and slow enough, or overshot past it.
  if (wp && !wp.screen) {
    const d = dist(ship.x, ship.y, wp.x, wp.y);
    if (d < 60 || (speed > 40 && Math.abs(angleDiff(Math.atan2(ship.vy, ship.vx), Math.atan2(wp.y - ship.y, wp.x - ship.x))) > 2.4)) {
      input.clearWaypoint();
    }
  }

  // Scooping at the gas giant: slow inside its cloud band, tanks fill.
  const giant = world.planets.find((p) => p.scoopable);
  if (giant) {
    const d = dist(ship.x, ship.y, giant.x, giant.y) - giant.radius;
    if (d > 0 && d < 170 && speed < 180 && ship.fuel < FUEL.max) {
      ship.fuel = Math.min(FUEL.max, ship.fuel + FUEL.scoopPerSecond * dt);
      report.scooped = true;
    }
  }

  // Lantern Station: inside dock range the tanks refill and the ship holds.
  const st = stationPosition(world, timeSeconds);
  const stD = dist(ship.x, ship.y, st.x, st.y);
  if (stD < STATION.dockRange) {
    if (ship.fuel < FUEL.max) {
      ship.fuel = Math.min(FUEL.max, ship.fuel + FUEL.stationRefillPerSecond * dt);
    }
    if (speed < 60) report.docked = true;
  }

  // Scanning: hold the scan key inside range; the beam locks, then the
  // discovery lands and the body is charted.
  const rangeLimit = SCAN.range + (deepScan ? SCAN.deepRangeBonus : 0);
  let target = null;
  let bestD = rangeLimit;
  for (const p of world.planets) {
    if (p.charted) continue;
    const d = dist(ship.x, ship.y, p.x, p.y) - p.radius;
    if (d < bestD) { bestD = d; target = { kind: 'planet', body: p }; }
  }
  for (const s of world.sites) {
    if (s.charted) continue;
    const d = dist(ship.x, ship.y, s.x, s.y);
    if (d < bestD) { bestD = d; target = { kind: 'site', body: s }; }
  }
  if (target && input.scan) {
    ship.scanning = target;
    ship.scanProgress += dt / SCAN.lockSeconds;
    if (ship.scanProgress >= 1) {
      target.body.charted = true;
      report.scanned = target;
      ship.scanProgress = 0;
      ship.scanning = null;
    }
  } else {
    ship.scanning = null;
    ship.scanProgress = Math.max(0, ship.scanProgress - dt * 2);
  }

  return report;
}
