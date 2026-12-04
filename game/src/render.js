// Emberlight Survey — render.js
// Everything the player sees: the sector, the ship, the HUD, the discovery
// log, the minimap and the title / pause / end screens. All drawing is
// canvas 2D with procedural shapes — no image assets — so the game is one
// self-contained set of static files.

import { COLORS, FUEL, MISSION, RESOURCES, VIEW } from './config.js';
import { clamp, lerp } from './random.js';
import { stationPosition } from './world.js';

// A stable hash of a string, so each planet's landmasses and craters are
// fixed without storing them in the world.
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawSpace(world, cam, time) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, COLORS.spaceTop);
    g.addColorStop(1, COLORS.spaceBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // Nebulae drift with the camera at a fraction of its movement.
    for (const n of world.nebulae) {
      const sx = n.x - cam.x * 0.92;
      const sy = n.y - cam.y * 0.92;
      if (sx < -n.r || sx > VIEW.width + n.r || sy < -n.r || sy > VIEW.height + n.r) continue;
      const col = [COLORS.nebulaA, COLORS.nebulaB, COLORS.nebulaC][n.hue];
      const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
      rg.addColorStop(0, col);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
    }

    // Stars twinkle and parallax by layer.
    for (const s of world.stars) {
      const par = [0.25, 0.5, 0.8][s.layer];
      const sx = s.x - cam.x * par;
      const sy = s.y - cam.y * par;
      const wx = ((sx % 4400) + 4400) % 4400 - 100;
      const wy = ((sy % 3200) + 3200) % 3200 - 100;
      if (wx < -4 || wx > VIEW.width + 4 || wy < -4 || wy > VIEW.height + 4) continue;
      const tw = 0.65 + 0.35 * Math.sin(time * 1.6 + s.phase);
      ctx.globalAlpha = tw * (0.65 + s.layer * 0.2);
      ctx.fillStyle = s.warm ? '#ffe9c4' : '#dfeaff';
      ctx.fillRect(wx, wy, s.size, s.size);
    }
    ctx.globalAlpha = 1;

    // Asteroid specks drift with the camera at mid parallax.
    for (const a of world.asteroids) {
      const wx = a.x - cam.x * 0.6;
      const wy = a.y - cam.y * 0.6;
      const px = ((wx % 4400) + 4400) % 4400 - 100;
      const py = ((wy % 3200) + 3200) % 3200 - 100;
      if (px < -6 || px > VIEW.width + 6 || py < -6 || py > VIEW.height + 6) continue;
      ctx.fillStyle = 'rgba(150, 160, 180, 0.55)';
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a.rot);
      ctx.fillRect(-a.size / 2, -a.size / 2, a.size, a.size * 0.7);
      ctx.restore();
    }
  }

  function drawPlanet(ctx2, p, cam, time) {
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    if (sx < -p.ring - 40 || sx > VIEW.width + p.ring + 40 || sy < -p.ring - 40 || sy > VIEW.height + p.ring + 40) return;

    // Faint orbit ring for navigation.
    ctx2.strokeStyle = 'rgba(140, 200, 255, 0.14)';
    ctx2.lineWidth = 1;
    ctx2.beginPath();
    ctx2.arc(sx, sy, p.ring, 0, Math.PI * 2);
    ctx2.stroke();

    // Atmosphere halo.
    const halo = ctx2.createRadialGradient(sx, sy, p.radius * 0.7, sx, sy, p.radius * 1.35);
    halo.addColorStop(0, p.atmosphere + '55');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx2.fillStyle = halo;
    ctx2.beginPath();
    ctx2.arc(sx, sy, p.radius * 1.35, 0, Math.PI * 2);
    ctx2.fill();

    // Body with landmasses placed by the planet's hash.
    ctx2.fillStyle = p.color;
    ctx2.beginPath();
    ctx2.arc(sx, sy, p.radius, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.save();
    ctx2.beginPath();
    ctx2.arc(sx, sy, p.radius, 0, Math.PI * 2);
    ctx2.clip();
    const h = hashStr(p.id);
    ctx2.fillStyle = p.land;
    for (let i = 0; i < 5; i++) {
      const a = h * 6.28 + i * 1.31;
      const rr = p.radius * (0.22 + ((h * (i + 3)) % 0.3));
      const bx = sx + Math.cos(a + time * 0.01) * p.radius * 0.55;
      const by = sy + Math.sin(a * 1.7) * p.radius * 0.5;
      ctx2.beginPath();
      ctx2.ellipse(bx, by, rr, rr * 0.62, a, 0, Math.PI * 2);
      ctx2.fill();
    }
    // Night side shading on the lower right.
    const shade = ctx2.createLinearGradient(sx - p.radius, sy - p.radius, sx + p.radius, sy + p.radius);
    shade.addColorStop(0, 'rgba(255,255,255,0.10)');
    shade.addColorStop(0.55, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,10,0.42)');
    ctx2.fillStyle = shade;
    ctx2.fillRect(sx - p.radius, sy - p.radius, p.radius * 2, p.radius * 2);
    ctx2.restore();

    // The gas giant wears a ring; the rest wear a thin equator line.
    if (p.id === 'bhalt') {
      ctx2.strokeStyle = 'rgba(242, 212, 154, 0.75)';
      ctx2.lineWidth = 7;
      ctx2.beginPath();
      ctx2.ellipse(sx, sy, p.radius * 1.7, p.radius * 0.42, -0.28, 0, Math.PI * 2);
      ctx2.stroke();
      ctx2.strokeStyle = 'rgba(242, 212, 154, 0.35)';
      ctx2.lineWidth = 3;
      ctx2.beginPath();
      ctx2.ellipse(sx, sy, p.radius * 1.95, p.radius * 0.5, -0.28, 0, Math.PI * 2);
      ctx2.stroke();
    }

    // Name label, and a charted checkmark once surveyed.
    text(ctx2, p.name.toUpperCase(), sx, sy - p.radius - 14, 13, COLORS.hudText, 'center', '700');
    text(ctx2, p.kind, sx, sy - p.radius + 2, 11, COLORS.hudDim, 'center');
    if (p.charted) {
      ctx2.fillStyle = '#9dff8a';
      ctx2.beginPath();
      ctx2.arc(sx + p.radius * 0.72, sy - p.radius * 0.72, 11, 0, Math.PI * 2);
      ctx2.fill();
      text(ctx2, '✓', sx + p.radius * 0.72, sy - p.radius * 0.72 + 4, 12, '#06210a', 'center', '800');
    }
  }

  function drawSite(ctx2, s, cam, time) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -60 || sx > VIEW.width + 60 || sy < -60 || sy > VIEW.height + 60) return;
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.4);
    ctx2.strokeStyle = s.charted ? 'rgba(157, 255, 138, 0.8)' : `rgba(255, 210, 127, ${0.45 + pulse * 0.4})`;
    ctx2.lineWidth = 2;
    ctx2.save();
    ctx2.translate(sx, sy);
    ctx2.rotate(Math.PI / 4);
    ctx2.strokeRect(-11, -11, 22, 22);
    ctx2.restore();
    ctx2.fillStyle = s.charted ? '#9dff8a' : '#ffd27f';
    ctx2.beginPath();
    ctx2.arc(sx, sy, 3.5, 0, Math.PI * 2);
    ctx2.fill();
    text(ctx2, s.name.toUpperCase(), sx, sy - 22, 11, COLORS.hudDim, 'center', '700');
  }

  function drawStation(ctx2, world, cam, time) {
    const st = stationPosition(world, time);
    const sx = st.x - cam.x;
    const sy = st.y - cam.y;
    if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) return;
    ctx2.strokeStyle = 'rgba(140, 200, 255, 0.25)';
    ctx2.setLineDash([4, 6]);
    ctx2.beginPath();
    ctx2.arc(sx, sy, 130, 0, Math.PI * 2);
    ctx2.stroke();
    ctx2.setLineDash([]);
    // Rotating ring station with a lit hub.
    ctx2.save();
    ctx2.translate(sx, sy);
    ctx2.rotate(time * 0.25);
    ctx2.strokeStyle = '#9fc8ee';
    ctx2.lineWidth = 4;
    ctx2.beginPath();
    ctx2.arc(0, 0, 24, 0, Math.PI * 2);
    ctx2.stroke();
    ctx2.strokeStyle = '#5d8fc0';
    ctx2.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx2.beginPath();
      ctx2.moveTo(Math.cos(a) * 24, Math.sin(a) * 24);
      ctx2.lineTo(Math.cos(a) * 34, Math.sin(a) * 34);
      ctx2.stroke();
    }
    ctx2.restore();
    ctx2.fillStyle = '#ffd27f';
    ctx2.beginPath();
    ctx2.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx2.fill();
    text(ctx2, 'LANTERN STATION', sx, sy - 46, 12, COLORS.hudText, 'center', '700');
    text(ctx2, 'dock to refuel', sx, sy - 30, 11, COLORS.hudDim, 'center');
  }

  function drawShip(ctx2, ship, cam) {
    const sx = ship.x - cam.x;
    const sy = ship.y - cam.y;
    ctx2.save();
    ctx2.translate(sx, sy);
    ctx2.rotate(ship.angle + Math.PI / 2);
    // Engine flame while thrusting, flickering with time.
    if (ship.thrusting) {
      const fl = 22 + Math.random() * 10;
      const fg = ctx2.createLinearGradient(0, 10, 0, 10 + fl);
      fg.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
      fg.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
      fg.addColorStop(1, 'rgba(255, 80, 40, 0)');
      ctx2.fillStyle = fg;
      ctx2.beginPath();
      ctx2.moveTo(-6, 10);
      ctx2.lineTo(0, 10 + fl);
      ctx2.lineTo(6, 10);
      ctx2.closePath();
      ctx2.fill();
    }
    // Hull: a survey arrow with swept wings and a gold stripe.
    ctx2.fillStyle = '#e8eef7';
    ctx2.strokeStyle = '#5d8fc0';
    ctx2.lineWidth = 1.5;
    ctx2.beginPath();
    ctx2.moveTo(0, -18);
    ctx2.lineTo(11, 10);
    ctx2.lineTo(4, 6);
    ctx2.lineTo(-4, 6);
    ctx2.lineTo(-11, 10);
    ctx2.closePath();
    ctx2.fill();
    ctx2.stroke();
    ctx2.fillStyle = '#ffd27f';
    ctx2.beginPath();
    ctx2.moveTo(0, -18);
    ctx2.lineTo(3.5, -4);
    ctx2.lineTo(-3.5, -4);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = '#2e7fb8';
    ctx2.beginPath();
    ctx2.arc(0, -6, 3.4, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.restore();
  }

  function drawScan(ctx2, ship, cam, target) {
    if (!ship.scanning) return;
    const t = ship.scanning.body;
    const tx = t.x - cam.x;
    const ty = t.y - cam.y;
    const sx = ship.x - cam.x;
    const sy = ship.y - cam.y;
    ctx2.strokeStyle = COLORS.scanBeam;
    ctx2.lineWidth = 2;
    ctx2.setLineDash([8, 6]);
    ctx2.beginPath();
    ctx2.moveTo(sx, sy);
    ctx2.lineTo(tx, ty);
    ctx2.stroke();
    ctx2.setLineDash([]);
    // Lock ring around the target, filling as the scan completes.
    const r = (t.radius || 30) + 26;
    ctx2.strokeStyle = 'rgba(127, 231, 255, 0.9)';
    ctx2.lineWidth = 4;
    ctx2.beginPath();
    ctx2.arc(tx, ty, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ship.scanProgress);
    ctx2.stroke();
    // The label is clamped left of the discovery-log panel so it never
    // runs underneath it when the target sits at the screen's right edge,
    // and drops below the planet when the top of the screen is crowded.
    const lx = Math.max(150, Math.min(tx, VIEW.width - 400));
    const above = ty - r - 12;
    const ly = above < 140 ? ty + r + 22 : above;
    text(ctx2, `SCANNING ${t.name.toUpperCase()} — ${Math.floor(ship.scanProgress * 100)}%`, lx, ly, 12, COLORS.scanBeam, 'center', '700');
  }

  function drawWaypoint(ctx2, ship, cam, waypoint) {
    if (!waypoint || waypoint.screen) return;
    const wx = waypoint.x - cam.x;
    const wy = waypoint.y - cam.y;
    const sx = ship.x - cam.x;
    const sy = ship.y - cam.y;
    ctx2.strokeStyle = 'rgba(127, 231, 255, 0.55)';
    ctx2.setLineDash([6, 8]);
    ctx2.lineWidth = 1.5;
    ctx2.beginPath();
    ctx2.moveTo(sx, sy);
    ctx2.lineTo(wx, wy);
    ctx2.stroke();
    ctx2.setLineDash([]);
    ctx2.strokeStyle = COLORS.waypoint;
    ctx2.lineWidth = 2;
    ctx2.beginPath();
    ctx2.arc(wx, wy, 10, 0, Math.PI * 2);
    ctx2.stroke();
    ctx2.beginPath();
    ctx2.moveTo(wx - 16, wy);
    ctx2.lineTo(wx + 16, wy);
    ctx2.moveTo(wx, wy - 16);
    ctx2.lineTo(wx, wy + 16);
    ctx2.stroke();
  }

  function drawHud(state) {
    const { ship, world, timeLeft, points, log, message, muted } = state;
    // Top bar: fuel, resources, clock, points, charted count.
    panel(ctx, 12, 12, 1256, 54);
    const fuelW = 190;
    const fuelFrac = ship.fuel / FUEL.max;
    text(ctx, 'FUEL', 28, 34, 12, COLORS.hudDim, 'left', '700');
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, 78, 24, fuelW, 14, 7);
    ctx.fill();
    const fg = ctx.createLinearGradient(78, 0, 78 + fuelW, 0);
    fg.addColorStop(0, fuelFrac < 0.25 ? '#ff5a4a' : '#ffb347');
    fg.addColorStop(1, fuelFrac < 0.25 ? '#ff8a6a' : '#7fe7ff');
    ctx.fillStyle = fg;
    if (fuelFrac > 0) {
      roundRect(ctx, 78, 24, fuelW * fuelFrac, 14, 7);
      ctx.fill();
    }
    text(ctx, `${Math.ceil(ship.fuel)}`, 78 + fuelW + 10, 36, 14, fuelFrac < 0.25 ? '#ff8a7a' : COLORS.hudText, 'left', '700');

    // Resource figures, one chip per resource.
    let rx = 330;
    for (const key of Object.keys(RESOURCES)) {
      const r = RESOURCES[key];
      const val = state.resources[key] || 0;
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      roundRect(ctx, rx, 22, 92, 30, 6);
      ctx.fill();
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx2dot(ctx, rx + 12, 37, 4);
      text(ctx, `${r.label} ${val}`, rx + 21, 41, 13, COLORS.hudText, 'left', '700');
      rx += 100;
    }

    // Clock, points and charted count on the right of the bar.
    const mm = Math.floor(timeLeft / 60);
    const ss = Math.floor(timeLeft % 60).toString().padStart(2, '0');
    text(ctx, `T-${mm}:${ss}`, 1090, 36, 15, timeLeft < 60 ? '#ff8a7a' : COLORS.hudText, 'left', '700');
    text(ctx, `★ ${points}`, 1170, 36, 15, COLORS.hudAccent, 'left', '700');
    const charted = world.planets.filter((p) => p.charted).length;
    text(ctx, `${charted}/${MISSION.planetsToChart} WORLDS`, 1090, 58, 11, COLORS.hudDim, 'left', '700');

    // Discovery log, right side. Entries are shortened with an ellipsis so
    // no line ever runs past the panel's edge, whatever the finding says.
    const logH = 34 + log.length * 20;
    panel(ctx, 1004, 78, 264, Math.max(74, logH));
    text(ctx, 'DISCOVERY LOG', 1018, 100, 12, COLORS.hudAccent, 'left', '700');
    const fitLog = (s) => {
      ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
      let out = s;
      while (out.length > 4 && ctx.measureText(out).width > 244) out = out.slice(0, -1);
      return out.length < s.length ? `${out.trimEnd()}…` : out;
    };
    log.slice(-6).forEach((entry, i) => {
      text(ctx, fitLog(entry), 1018, 122 + i * 20, 12, COLORS.hudText, 'left', '500');
    });
    if (log.length === 0) {
      text(ctx, 'No discoveries yet.', 1018, 122, 12, COLORS.hudDim, 'left', '500');
      text(ctx, 'Fly close and hold E to scan.', 1018, 142, 12, COLORS.hudDim, 'left', '500');
    }

    // Minimap, bottom left.
    const mw = 200;
    const mh = 142;
    panel(ctx, 12, VIEW.height - mh - 12, mw, mh);
    text(ctx, 'VEYR SECTOR', 24, VIEW.height - mh + 6, 11, COLORS.hudDim, 'left', '700');
    const mx = 12;
    const my = VIEW.height - mh - 12;
    const sx = (x) => mx + 8 + (x / 4200) * (mw - 16);
    const sy = (y) => my + 20 + (y / 3000) * (mh - 28);
    for (const p of world.planets) {
      ctx.fillStyle = p.charted ? '#9dff8a' : p.color;
      ctx.beginPath();
      ctx.arc(sx(p.x), sy(p.y), p.charted ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of world.sites) {
      ctx.fillStyle = s.charted ? '#9dff8a' : '#ffd27f';
      ctx.fillRect(sx(s.x) - 2, sy(s.y) - 2, 4, 4);
    }
    const st = stationPosition(world, state.timeSeconds);
    ctx.fillStyle = '#ffd27f';
    ctx.beginPath();
    ctx.arc(sx(st.x), sy(st.y), 3, 0, Math.PI * 2);
    ctx.fill();
    // Ship marker: a small white triangle pointing along its heading.
    ctx.save();
    ctx.translate(sx(ship.x), sy(ship.y));
    ctx.rotate(ship.angle + Math.PI / 2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Controls hint, bottom right.
    text(ctx, 'W thrust · A/D steer · S brake · E scan · click: set course · P pause · M mute', VIEW.width - 16, VIEW.height - 16, 12, COLORS.hudDim, 'right', '500');

    // Centre toast message.
    if (message) {
      ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
      const w = ctx.measureText(message).width + 36;
      panel(ctx, (VIEW.width - w) / 2, 84, w, 40);
      text(ctx, message, VIEW.width / 2, 111, 20, COLORS.hudAccent, 'center', '700');
    }

    // Low fuel warning.
    if (ship.fuel < FUEL.lowWarnAt && state.phase === 'play') {
      const blink = Math.sin(state.timeSeconds * 6) > 0;
      if (blink) text(ctx, '⚠ LOW FUEL — dock at Lantern Station or scoop at Bhalt', VIEW.width / 2, 150, 15, '#ff8a7a', 'center', '700');
    }
    if (muted) text(ctx, 'MUTED', VIEW.width - 16, 100, 12, COLORS.hudDim, 'right', '700');
  }

  function ctx2dot(c, x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(3, 6, 16, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'SSV EMBERLIGHT', VIEW.width / 2, 210, 20, COLORS.hudAccent, 'center', '700');
    text(ctx, 'EMBERLIGHT SURVEY', VIEW.width / 2, 280, 58, '#f2f7ff', 'center', '800');
    text(ctx, 'A deep-sector survey of the uncharted Veyr Sector', VIEW.width / 2, 322, 19, COLORS.hudDim, 'center', '500');
    text(ctx, 'Chart all 7 worlds, log 3 hidden sites, and bring the survey home', VIEW.width / 2, 352, 16, COLORS.hudText, 'center', '500');
    text(ctx, 'before the mission clock runs out — and mind your fuel.', VIEW.width / 2, 376, 16, COLORS.hudText, 'center', '500');
    const lines = [
      'W / ↑ — main engine      A / D — steer      S / ↓ — retro brake',
      'E / SPACE — hold to scan a world or site      CLICK — set a course',
      'Dock at Lantern Station to refuel · Scoop Helium-3 at Bhalt · P pause · M mute',
    ];
    lines.forEach((l, i) => text(ctx, l, VIEW.width / 2, 452 + i * 30, 15, COLORS.hudDim, 'center', '500'));
    const pulse = 0.65 + 0.35 * Math.sin(state.timeSeconds * 3);
    ctx.globalAlpha = pulse;
    text(ctx, 'PRESS ENTER TO LAUNCH', VIEW.width / 2, 580, 22, COLORS.hudAccent, 'center', '700');
    ctx.globalAlpha = 1;
    text(ctx, 'An original game — art, sound and names made for this survey.', VIEW.width / 2, 640, 13, COLORS.hudDim, 'center', '500');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(3, 6, 16, 0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'PAUSED', VIEW.width / 2, 380, 48, '#f2f7ff', 'center', '800');
    text(ctx, 'Press P to resume the survey', VIEW.width / 2, 424, 17, COLORS.hudDim, 'center', '500');
  }

  function drawEnd(state, complete) {
    ctx.fillStyle = 'rgba(3, 6, 16, 0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const title = complete ? 'SECTOR COMPLETE' : 'MISSION CLOCK EXPIRED';
    const sub = complete
      ? 'All seven worlds charted — the Emberlight brings the survey home.'
      : 'The clock ran out with worlds still uncharted. The sector keeps its secrets.';
    text(ctx, title, VIEW.width / 2, 220, 44, complete ? '#9dff8a' : '#ffd27f', 'center', '800');
    text(ctx, sub, VIEW.width / 2, 262, 17, COLORS.hudText, 'center', '500');
    const charted = state.world.planets.filter((p) => p.charted).length;
    const sites = state.world.sites.filter((s) => s.charted).length;
    const rows = [
      ['Survey points', `${state.points}`],
      ['Worlds charted', `${charted} / 7`],
      ['Sites logged', `${sites} / 3`],
      ['Helium-3', `${state.resources.helium3 || 0}`],
      ['Ferrum', `${state.resources.ferrum || 0}`],
      ['H2O Ice', `${state.resources.ice || 0}`],
      ['Xenocrystal', `${state.resources.xenocrystal || 0}`],
      ['Biomass', `${state.resources.biomass || 0}`],
      ['Fuel remaining', `${Math.ceil(state.ship.fuel)}`],
    ];
    const y0 = 320;
    rows.forEach(([k, v], i) => {
      const y = y0 + i * 30;
      text(ctx, k, VIEW.width / 2 - 130, y, 16, COLORS.hudDim, 'left', '600');
      text(ctx, v, VIEW.width / 2 + 130, y, 16, COLORS.hudText, 'right', '700');
    });
    text(ctx, 'PRESS ENTER TO SURVEY AGAIN', VIEW.width / 2, y0 + rows.length * 30 + 30, 18, COLORS.hudAccent, 'center', '700');
  }

  return {
    render(state) {
      const { world, ship, cam, timeSeconds } = state;
      drawSpace(world, cam, timeSeconds);
      // Title and end screens sit over the starfield alone: planet and
      // station labels behind the overlay would collide with the text.
      if (state.phase === 'title') {
        drawTitle(state);
        return;
      }
      if (state.phase === 'end') {
        drawHud(state);
        drawEnd(state, state.complete);
        return;
      }
      // Draw order: sites under planets, station, waypoint, ship, scan beam.
      for (const s of world.sites) drawSite(ctx, s, cam, timeSeconds);
      for (const p of world.planets) drawPlanet(ctx, p, cam, timeSeconds);
      drawStation(ctx, world, cam, timeSeconds);
      drawWaypoint(ctx, ship, cam, state.waypoint);
      drawShip(ctx, ship, cam);
      drawScan(ctx, ship, cam, ship.scanning);
      if (state.phase === 'play' || state.phase === 'paused') drawHud(state);
      if (state.phase === 'paused') drawPaused();
    },
  };
}
