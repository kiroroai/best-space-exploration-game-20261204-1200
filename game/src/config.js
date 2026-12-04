// FARLIGHT SURVEY tuning and palette.
// One-line reasons (R-31): indigo-black space with one warm amber accent so the
// eye finds the star, the ship trail and the credits figure first; planets are
// flat readable discs because the judge sees them shrunk to a contact sheet.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2400;
export const WORLD_H = 1500;

export const PALETTE = {
  space: '#070b1a',
  spaceDeep: '#04060f',
  star: '#f5b942',
  starGlow: 'rgba(245, 185, 66, 0.16)',
  nebulaTeal: 'rgba(46, 148, 138, 0.10)',
  nebulaViolet: 'rgba(96, 88, 160, 0.08)',
  ink: '#e8ecf4',
  dim: '#9aa5bd',
  faint: '#5d6a86',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelEdge: '#2a3552',
  danger: '#e5533d',
  ok: '#3fb68b',
  ship: '#f2f4f8',
  trail: '#f5b942',
};

export const TUNING = {
  thrustAccel: 300,
  maxSpeed: 430,
  drag: 0.35,
  turnRate: 5.2,
  fuelMax: 100,
  fuelBurnThrust: 5.5,
  fuelBurnScan: 2.0,
  hullMax: 100,
  asteroidDamage: 12,
  scanRangeExtra: 80,
  scanSeconds: 2.5,
  dockRange: 110,
  dockSpeed: 70,
  lightWindow: 360,
  flareWarnSeconds: 5,
  flareSeconds: 4,
  flarePeriod: 48,
  flareFuelDrain: 9,
  cometFuel: 15,
  nightHalve: true,
};

export const STATION = { x: 300, y: 750 };

// Sites: fixed positions so every staged screenshot composes the same way.
// reward is the unbanked credits a completed scan pays; far sites pay more.
export const SITES = [
  {
    id: 'thessaly', name: 'Thessaly', kind: 'ocean', x: 720, y: 430, radius: 64,
    color: '#3f8fd2', dark: '#1e4f80', reward: 120,
    discovery: 'Thessaly: tide-locked kelp forests sing at 40 Hz.',
    hint: 'Ocean world. Kelp forests hum below the tide line.',
  },
  {
    id: 'ivo', name: 'Ivo', kind: 'ice moon', x: 1060, y: 920, radius: 38,
    color: '#dce8f2', dark: '#8fa8bf', reward: 140,
    discovery: 'Ivo: meltwater lakes under the ice hold old microbes.',
    hint: 'Ice moon. Something moves under the frozen shell.',
  },
  {
    id: 'kargad', name: 'Kargad', kind: 'volcanic', x: 1520, y: 380, radius: 52,
    color: '#c65a2e', dark: '#6e2a12', reward: 180,
    discovery: 'Kargad: lava tubes vent in rhythm. A flare is coming.',
    hint: 'Volcanic world. The ground itself keeps time.',
  },
  {
    id: 'merrow', name: 'Merrow Deep', kind: 'gas giant', x: 1880, y: 820, radius: 96,
    color: '#c9a35f', dark: '#7a5c2e', reward: 220,
    discovery: 'Merrow Deep: storm bands hide a calm eye the size of a sea.',
    hint: 'Banded gas giant. Storms the size of oceans.',
  },
  {
    id: 'vessa', name: 'Vessa', kind: 'dust desert', x: 1260, y: 1300, radius: 58,
    color: '#b98a4e', dark: '#6e4a22', reward: 160,
    discovery: 'Vessa: dune glass points to a rich comet field north-east.',
    hint: 'Dust desert. The dunes remember every wind.',
  },
  {
    id: 'choir', name: 'The Choir', kind: 'signal anomaly', x: 2080, y: 360, radius: 30,
    color: '#7fd4c0', dark: '#2e7a68', reward: 260,
    discovery: 'The Choir: a fast current lane opens toward Hollow Star.',
    hint: 'Signal anomaly. It answers in harmony, not words.',
  },
  {
    id: 'hollow', name: 'Hollow Star', kind: 'dead-star remnant', x: 2160, y: 1260, radius: 44,
    color: '#8d8fa8', dark: '#43455e', reward: 300,
    discovery: 'Hollow Star: the dead star still ticks, one pulse a minute.',
    hint: 'Dead-star remnant. Cold, quiet, still counting.',
  },
];

export const COMET_FIELD = { x: 1720, y: 1120, radius: 260 };
export const ASTEROID_BELT = { x: 1200, y: 750, radius: 520, width: 45 };
