// Emberlight Survey — main.js
// Wires the game together: the state machine (title → play → paused → end),
// the fixed-step loop, the discovery log, the mission clock, the toast
// messages and the deterministic screenshot modes (?shot=start|play|end).

import { COLORS, FUEL, MISSION, VIEW } from './config.js';
import { buildWorld, stationPosition } from './world.js';
import { createShip, stepShip } from './physics.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { clamp } from './random.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot') || '';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

const world = buildWorld(seed);
const ship = createShip();

const state = {
  phase: 'title', // title | play | paused | end
  complete: false,
  world,
  ship,
  cam: { x: 0, y: 0 },
  timeSeconds: 0,
  timeLeft: MISSION.durationSeconds,
  points: 0,
  resources: { helium3: 0, ferrum: 0, ice: 0, xenocrystal: 0, biomass: 0 },
  log: [],
  message: '',
  messageTimer: 0,
  muted: false,
  waypoint: null,
  deepScan: false,
  dockedBefore: false,
  // Screenshot modes freeze the simulation so the staged scene stays
  // exactly as set while the screenshot is taken.
  frozen: false,
  scanPingTimer: 0,
};

function toast(msg, seconds = 3.2) {
  state.message = msg;
  state.messageTimer = seconds;
}

function addLog(text) {
  state.log.push(text);
}

// Apply a discovery: resources, points, log line, sound, and the
// xenocrystal deep-scan bonus that changes every later scan.
function applyDiscovery(target) {
  const body = target.body;
  for (const [key, amount] of Object.entries(body.yield)) {
    state.resources[key] = (state.resources[key] || 0) + amount;
  }
  const pts = target.kind === 'planet' ? MISSION.pointsPerPlanet : MISSION.pointsPerSite;
  state.points += pts;
  addLog(`${body.name} — ${body.finding}`);
  if (body.yield.xenocrystal && !state.deepScan) {
    state.deepScan = true;
    addLog('Xenocrystal resonance — deep-scan range extended.');
  }
  audio.discovery();
  toast(`${body.name} charted! +${pts} pts`, 3.5);
}

function resetMission() {
  const fresh = buildWorld(seed);
  state.world = fresh;
  const s = createShip();
  state.ship.x = s.x; state.ship.y = s.y; state.ship.vx = 0; state.ship.vy = 0;
  state.ship.angle = s.angle; state.ship.fuel = FUEL.max;
  state.ship.scanProgress = 0; state.ship.scanning = null;
  state.timeSeconds = 0;
  state.timeLeft = MISSION.durationSeconds;
  state.points = 0;
  state.resources = { helium3: 0, ferrum: 0, ice: 0, xenocrystal: 0, biomass: 0 };
  state.log = [];
  state.deepScan = false;
  state.complete = false;
  state.dockedBefore = false;
  state.frozen = false;
  state.scanPingTimer = 0;
  input.clearWaypoint();
  state.waypoint = null;
  toast('Survey launched — chart the seven worlds.', 4);
}

// Screenshot modes: deterministic staged scenes for the entry's screenshots.
// start — the title screen. play — mid-mission near Seren with four worlds
// charted, resources banked and a course set. end — the completed survey.
function applyShotMode() {
  if (shot === 'start') {
    state.phase = 'title';
    return;
  }
  if (shot === 'play') {
    state.phase = 'play';
    state.frozen = true;
    const w = state.world;
    // Chart three worlds and one site, as a mid-mission survey would show;
    // Seren stays uncharted so the scan beam has a live target.
    for (const id of ['veyr', 'thessa', 'korrin']) {
      const p = w.planets.find((x) => x.id === id);
      p.charted = true;
    }
    w.sites[0].charted = true;
    state.points = 360;
    state.resources = { helium3: 0, ferrum: 28, ice: 38, xenocrystal: 4, biomass: 22 };
    state.deepScan = true;
    state.timeLeft = 342;
    state.timeSeconds = MISSION.durationSeconds - state.timeLeft;
    state.log = [
      'Veyr Prime — Blue oceans and old coastlines.',
      'Thessa — A world with no land at all.',
      'Korrin — Dune seas hide ferrum veins.',
      'Probe K-77 — Its core is still warm.',
    ];
    // Park the ship off Seren's shore, scan beam halfway to lock, course
    // set onward to Ostram.
    const seren = w.planets.find((x) => x.id === 'seren');
    state.ship.x = seren.x - 300;
    state.ship.y = seren.y + 160;
    state.ship.vx = 24;
    state.ship.vy = -12;
    state.ship.angle = 0.5;
    state.ship.fuel = 61;
    state.ship.thrusting = true;
    state.ship.scanning = { kind: 'planet', body: seren };
    state.ship.scanProgress = 0.55;
    state.waypoint = { x: 2600, y: 2650 };
    toast('Xenocrystal resonance — deep-scan range extended.', 3.5);
    return;
  }
  if (shot === 'dock') {
    state.phase = 'play';
    state.frozen = true;
    const w = state.world;
    // Five worlds charted, docked at Lantern Station over Veyr Prime with
    // the tanks refilling — the refuel half of the fuel loop.
    for (const id of ['veyr', 'thessa', 'korrin', 'seren', 'ilya']) {
      const p = w.planets.find((x) => x.id === id);
      p.charted = true;
    }
    w.sites[1].charted = true;
    state.points = 560;
    state.resources = { helium3: 0, ferrum: 26, ice: 64, xenocrystal: 16, biomass: 50 };
    state.deepScan = true;
    state.timeLeft = 208;
    state.timeSeconds = MISSION.durationSeconds - state.timeLeft;
    state.log = [
      'Veyr Prime — Blue oceans and old coastlines.',
      'Thessa — A world with no land at all.',
      'Korrin — Dune seas hide ferrum veins.',
      'Seren — Canopy signals in a language…',
      'Ilya — Meltwater lakes under the ice.',
      'The Pale Monolith — It hums when scanned.',
    ];
    const st = stationPosition(w, state.timeSeconds);
    state.ship.x = st.x + 60;
    state.ship.y = st.y + 40;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = -0.9;
    state.ship.fuel = 58;
    state.ship.thrusting = false;
    state.waypoint = { x: 3400, y: 2300 };
    toast('Docked at Lantern Station — tanks refilled.', 3.5);
    return;
  }
  if (shot === 'end') {
    state.phase = 'end';
    state.frozen = true;
    state.complete = true;
    const w = state.world;
    for (const p of w.planets) p.charted = true;
    for (const s of w.sites) s.charted = true;
    state.points = 1030;
    state.resources = { helium3: 30, ferrum: 62, ice: 72, xenocrystal: 32, biomass: 50 };
    state.timeLeft = 96;
    state.timeSeconds = MISSION.durationSeconds - state.timeLeft;
    state.ship.fuel = 44;
    state.ship.x = 2100;
    state.ship.y = 1260;
    state.log = [
      'Veyr Prime — Blue oceans and old coastlines.',
      'Thessa — A world with no land at all.',
      'Ostram — Xenocrystals in the cooling rock.',
      'The Pale Monolith — It hums when scanned.',
    ];
  }
}

function update(dt) {
  if (state.phase !== 'play' || state.frozen) return;
  state.timeSeconds += dt;
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.messageTimer > 0) {
    state.messageTimer -= dt;
    if (state.messageTimer <= 0) state.message = '';
  }

  // The clicked waypoint is converted from screen to world coordinates
  // once per frame, so the autopilot steers toward the right place.
  const rawWp = input.waypoint;
  if (rawWp && rawWp.screen) {
    state.waypoint = {
      x: rawWp.x + state.cam.x,
      y: rawWp.y + state.cam.y,
    };
    input.clearWaypoint();
    audio.waypoint();
  }

  const report = stepShip(state.ship, state.world, { ...input, waypoint: state.waypoint ? { ...state.waypoint } : null, clearWaypoint: () => { state.waypoint = null; } }, dt, state.timeSeconds, state.deepScan);
  if (report.scanned) applyDiscovery(report.scanned);
  if (report.outOfFuel) toast('Fuel empty — drift to Lantern Station or Bhalt.', 4);
  if (report.docked && !state.dockedBefore) {
    state.dockedBefore = true;
    audio.dock();
    toast('Docked at Lantern Station — tanks refilled.', 3.5);
  }
  if (!report.docked) state.dockedBefore = false;

  audio.setThrust(state.ship.thrusting);
  if (state.ship.fuel < FUEL.lowWarnAt) audio.alarm(dt);
  // One soft ping per half second while a scan is locking, not one per frame.
  if (state.ship.scanning) {
    state.scanPingTimer -= dt;
    if (state.scanPingTimer <= 0) {
      state.scanPingTimer = 0.5;
      audio.scanPing();
    }
  }

  // Mission complete: every world charted and docked home.
  const charted = state.world.planets.filter((p) => p.charted).length;
  if (charted === MISSION.planetsToChart && report.docked) {
    state.points += MISSION.pointsForReturn;
    state.complete = true;
    state.phase = 'end';
    audio.discovery();
  }
  // Mission over: the clock ran out.
  if (state.timeLeft <= 0) {
    state.complete = false;
    state.phase = 'end';
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;

  // Global keys, handled in every phase.
  if (input.wasPressed('Enter')) {
    audio.unlock();
    if (state.phase === 'title' || state.phase === 'end') {
      resetMission();
      state.phase = 'play';
    }
  }
  if (input.wasPressed('KeyP') && (state.phase === 'play' || state.phase === 'paused')) {
    state.phase = state.phase === 'play' ? 'paused' : 'play';
  }
  if (input.wasPressed('KeyM')) {
    state.muted = audio.toggleMute();
  }
  if (input.wasPressed('KeyR') && state.phase === 'end') {
    resetMission();
    state.phase = 'play';
  }

  update(dt);

  // Camera follows the ship, clamped to the sector.
  state.cam.x = clamp(state.ship.x - VIEW.width / 2, 0, 4200 - VIEW.width);
  state.cam.y = clamp(state.ship.y - VIEW.height / 2, 0, 3000 - VIEW.height);

  renderer.render(state);
  input.endFrame();
  requestAnimationFrame(frame);
}

let last = performance.now();
applyShotMode();
if (!shot) state.phase = 'title';
requestAnimationFrame(frame);

// Expose a tiny hook for the screenshot helper: the page is ready when the
// first frame has rendered.
window.__emberlightReady = true;
