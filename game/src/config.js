// Emberlight Survey — config.js
// Every tunable number for the game lives here, so a balance pass touches
// one file and the rest of the code only reads named constants.

export const VIEW = { width: 1280, height: 800 };

export const WORLD = { width: 4200, height: 3000 };

export const MISSION = {
  // Mission clock in seconds; the expedition ends when it reaches zero.
  durationSeconds: 600,
  // Survey points awarded per planet charted, per bonus site, per docking.
  pointsPerPlanet: 100,
  pointsPerSite: 60,
  pointsForReturn: 150,
  // Planets that must be charted for a complete sector.
  planetsToChart: 7,
};

export const SHIP = {
  radius: 14,
  // Linear acceleration while the main engine burns, units per second squared.
  thrustAccel: 150,
  // Rotation speed in radians per second.
  turnRate: 3.4,
  // Retro burn is weaker than the main engine on purpose: braking is a choice.
  retroAccel: 90,
  // Gentle drag so the ship drifts but never slides forever.
  drag: 0.22,
  maxSpeed: 540,
};

export const FUEL = {
  max: 100,
  // Burned per second of full thrust.
  thrustBurnPerSecond: 5.5,
  retroBurnPerSecond: 3.0,
  // Gas-giant scooping and station refuel rates.
  scoopPerSecond: 26,
  stationRefillPerSecond: 60,
  // Below this the low-fuel alarm and HUD warning switch on.
  lowWarnAt: 22,
};

export const SCAN = {
  // How close the ship must be to chart a body or a site.
  range: 240,
  // Seconds the scan beam needs to lock before the discovery lands.
  lockSeconds: 1.4,
  // Deep-scan range bonus once a xenocrystal has been found.
  deepRangeBonus: 90,
};

export const RESOURCES = {
  helium3: { key: 'helium3', label: 'He-3', color: '#7fe7ff' },
  ferrum: { key: 'ferrum', label: 'Ferrum', color: '#ffb37f' },
  ice: { key: 'ice', label: 'H2O Ice', color: '#bfe9ff' },
  xenocrystal: { key: 'xenocrystal', label: 'Xenocrystal', color: '#d9a7ff' },
  biomass: { key: 'biomass', label: 'Biomass', color: '#9dff8a' },
};

// The seven chartable worlds of the Veyr Sector. Each entry is the planet's
// identity: where it sits, how big it reads, what it looks like, what a
// survey finds there, and the one-line log text the discovery writes.
export const PLANETS = [
  {
    id: 'veyr', name: 'Veyr Prime', kind: 'Terran homeworld',
    x: 2100, y: 1500, radius: 96, color: '#4d8fd1', land: '#3f7a4e',
    atmosphere: '#8ec9ff', yield: { ice: 12, biomass: 8 },
    finding: 'Blue oceans and old coastlines — the sector’s home port.',
  },
  {
    id: 'thessa', name: 'Thessa', kind: 'Ocean world',
    x: 900, y: 700, radius: 74, color: '#2e7fb8', land: '#2a6f8f',
    atmosphere: '#7fd4ff', yield: { ice: 22, biomass: 14 },
    finding: 'A world with no land at all; the seas glow at night.',
  },
  {
    id: 'korrin', name: 'Korrin', kind: 'Desert world',
    x: 3300, y: 800, radius: 68, color: '#d8a05a', land: '#b57e3e',
    atmosphere: '#ffd9a0', yield: { ferrum: 20, ice: 4 },
    finding: 'Dune seas hide ferrum veins under every ridge.',
  },
  {
    id: 'ilya', name: 'Ilya', kind: 'Ice world',
    x: 700, y: 2400, radius: 62, color: '#cfe9ff', land: '#9fc4e8',
    atmosphere: '#eaf6ff', yield: { ice: 26, ferrum: 6 },
    finding: 'Glaciers a kilometre deep; meltwater lakes under the ice.',
  },
  {
    id: 'bhalt', name: 'Bhalt', kind: 'Gas giant',
    x: 3400, y: 2300, radius: 150, color: '#d8b06a', land: '#c08a4a',
    atmosphere: '#f2d49a', yield: { helium3: 30 },
    finding: 'Helium-3 clouds thick enough to scoop by the hold-full.',
    scoopable: true,
  },
  {
    id: 'seren', name: 'Seren', kind: 'Jungle world',
    x: 1750, y: 620, radius: 80, color: '#3fae6a', land: '#2c8a4e',
    atmosphere: '#9fe8b0', yield: { biomass: 24, xenocrystal: 6 },
    finding: 'Canopy signals in a language no one has decoded yet.',
  },
  {
    id: 'ostram', name: 'Ostram', kind: 'Volcanic world',
    x: 2600, y: 2650, radius: 58, color: '#c94f2e', land: '#7e2a16',
    atmosphere: '#ff9a6a', yield: { ferrum: 16, xenocrystal: 12 },
    finding: 'Lava rivers run bright; xenocrystals grow in the cooling rock.',
  },
];

// Bonus survey sites: small, worth a detour, each with its own log line.
export const SITES = [
  {
    id: 'probe', name: 'Derelict Probe K-77', kind: 'Derelict probe',
    x: 1500, y: 1900, yield: { ferrum: 8, xenocrystal: 4 },
    finding: 'Probe K-77, silent for forty years — its core is still warm.',
  },
  {
    id: 'monolith', name: 'The Pale Monolith', kind: 'Ancient structure',
    x: 2900, y: 1500, yield: { xenocrystal: 10, biomass: 4 },
    finding: 'A monolith that predates every chart. It hums when scanned.',
  },
  {
    id: 'freighter', name: 'Wreck of the Halcyon', kind: 'Crashed freighter',
    x: 1150, y: 1150, yield: { ferrum: 12, ice: 8 },
    finding: 'The Halcyon’s manifest lists cargo no colony ever claimed.',
  },
];

// Lantern Station orbits Veyr Prime; docking here refuels and ends a
// completed survey.
export const STATION = {
  name: 'Lantern Station', orbitRadius: 210, orbitSpeed: 0.05,
  dockRange: 130, radius: 26,
};

export const COLORS = {
  spaceTop: '#050914',
  spaceBottom: '#0b1030',
  nebulaA: 'rgba(88, 60, 160, 0.26)',
  nebulaB: 'rgba(20, 110, 140, 0.22)',
  nebulaC: 'rgba(160, 60, 90, 0.18)',
  hudPanel: 'rgba(6, 14, 30, 0.82)',
  hudBorder: 'rgba(140, 200, 255, 0.35)',
  hudText: '#d8ecff',
  hudDim: '#8fb0d0',
  hudAccent: '#ffd27f',
  waypoint: '#7fe7ff',
  scanBeam: 'rgba(127, 231, 255, 0.85)',
};
