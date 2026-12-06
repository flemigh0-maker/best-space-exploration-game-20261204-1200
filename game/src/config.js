// VOIDFARER — Deep Field Expedition. Every tuning number and colour in one place.
// The view is a fixed 1280x720 logical area; the renderer scales it to the window, and the
// camera follows the ship across a 2600x1800 star map, so no rule below depends on the screen.
export const VIEW = { width: 1280, height: 720 };
export const MAP = { width: 2600, height: 1800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  thrust: 400,
  maxSpeed: 280,
  damping: 0.4, // velocity lost per second when not thrusting (drift, not a full stop)
  turnRate: 7, // radians per second toward the thrust heading
  fuelMax: 100,
  fuelThrustDrain: 9, // per second while thrusting
  fuelIdleDrain: 0.5, // per second, life support
  hullMax: 100,
  asteroidDamage: 12,
  invulnerable: 1.0, // seconds after a hit
  surveyRange: 90, // extra reach past a site's radius while surveying
  surveySeconds: 3.0,
};

export const SUN = { x: 1300, y: 900, radius: 110, heatRadius: 230, heatDamage: 2, refuelRate: 12 };
export const HOME = { x: 1300, y: 300, name: 'Hearth Station', radius: 46, refuelRate: 25 };

/** The six sites worth reaching. Each one surveyed (charted) pays its yield once. */
export const SITES = [
  { id: 'ferrum', name: 'Ferrum Prime', kind: 'Rocky world', x: 520, y: 420, radius: 54, color: '#c96a3b', ring: null, yield: { ferrum: 40 }, blurb: 'Iron-rich badlands under a thin orange sky.' },
  { id: 'verdant', name: 'Verdant Reach', kind: 'Terra world', x: 2080, y: 470, radius: 62, color: '#3fae6a', ring: null, yield: { data: 35 }, blurb: 'A green world humming with unknown signals.' },
  { id: 'helios', name: 'Helios Drift', kind: 'Gas giant', x: 2080, y: 1360, radius: 80, color: '#d9a441', ring: '#c98f2e', yield: { helium: 45 }, blurb: 'Banded clouds hide rich helium-3 scoops.' },
  { id: 'cryo', name: 'Cryo Shelf', kind: 'Ice world', x: 560, y: 1390, radius: 48, color: '#7ec8e3', ring: null, yield: { data: 25, ferrum: 10 }, blurb: 'Frozen seas, and something glinting under the ice.' },
  { id: 'ember', name: 'Ember Maw', kind: 'Volcanic world', x: 1300, y: 1560, radius: 58, color: '#e5534b', ring: null, yield: { ferrum: 25, salvage: 15 }, blurb: 'Lava flows crack a crust of rare metals.' },
  { id: 'derelict', name: 'The Derelict', kind: 'Wreck station', x: 1300, y: 620, radius: 40, color: '#9aa5b1', ring: null, yield: { salvage: 40, data: 20 }, blurb: 'A silent station, holds still warm with salvage.' },
];

export const ASTEROID_CLUSTERS = [
  { x: 900, y: 800, radius: 190, count: 10 },
  { x: 1750, y: 950, radius: 210, count: 12 },
  { x: 1300, y: 1150, radius: 150, count: 8 },
];
export const ASTEROID = { minRadius: 10, maxRadius: 26, maxDrift: 14 };

/** Floating canisters: fuel refills the tank, salvage patches the hull. */
export const CANISTERS = [
  { kind: 'fuel', x: 850, y: 560 }, { kind: 'fuel', x: 1650, y: 620 },
  { kind: 'fuel', x: 950, y: 1250 }, { kind: 'fuel', x: 1750, y: 1250 },
  { kind: 'fuel', x: 1300, y: 900 }, { kind: 'salvage', x: 700, y: 950 },
  { kind: 'salvage', x: 1900, y: 900 }, { kind: 'salvage', x: 1150, y: 1500 },
  { kind: 'fuel', x: 400, y: 900 }, { kind: 'salvage', x: 2200, y: 900 },
];
export const CANISTER = { radius: 12, fuelGain: 20, salvageGain: 8 };

export const SCAN = { radius: 300, cooldown: 1.2, ringSpeed: 420 };

export const PALETTE = {
  space: '#05070f',
  nebula1: '#141b3d',
  nebula2: '#2a1540',
  star: '#ffffff',
  ship: '#7fd4ff',
  shipDark: '#2b6cb0',
  flame: '#ffb347',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelBorder: 'rgba(127, 212, 255, 0.35)',
  text: '#eef4ff',
  muted: '#93a4c4',
  good: '#58d68d',
  warn: '#f2c94c',
  bad: '#e5534b',
  ferrum: '#e08a4c',
  helium: '#f2c94c',
  data: '#58c4dc',
  salvage: '#b8a7e6',
  fuel: '#58d68d',
  hull: '#7fd4ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'voidfarer.best';
