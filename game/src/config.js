// STARFALL SURVEY — tuning, palette and the star map in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size. The whole survey
// map fits on one screen: the ship, every planet, the log panel and the HUD
// are all visible at once, which is what the screenshots have to show.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 11,
  thrust: 300,
  maxSpeed: 210,
  drag: 0.22,
  brake: 3.2,
  fuelDrain: 5.0,
  invulnerable: 1.0,
};

export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const SCAN_RANGE = 118;
export const SCAN_SECONDS = 2.6;
export const REFUEL_RATE = 26;
export const REPAIR_RATE = 9;
export const ASTEROID_HIT = 12;

/** Home base: docking near it refuels the ship and patches the hull. */
export const STATION = { name: 'MERIDIAN STATION', x: 140, y: 360, radius: 26 };

/**
 * The six survey sites, nearest first, richest last: going further pays
 * more, so the route is a decision, not a lap. Each site's resource, its
 * haul in credits and the log line its survey writes.
 */
export const SITES = [
  { name: 'VEYRA', kind: 'rocky', x: 340, y: 168, radius: 34, resource: 'Ferrite', amount: 42, color: '#c96a4a', dark: '#7e3b28', detail: 'craters' },
  { name: 'OSSA MINOR', kind: 'rocky', x: 302, y: 566, radius: 28, resource: 'Basalt', amount: 30, color: '#8d8578', dark: '#57503f', detail: 'craters' },
  { name: 'TESSALINE', kind: 'ice', x: 566, y: 536, radius: 30, resource: 'Water Ice', amount: 36, color: '#bfe6f2', dark: '#6fa8bd', detail: 'cracks' },
  { name: 'KETH-9', kind: 'gas', x: 706, y: 158, radius: 48, resource: 'Helium-3', amount: 55, color: '#e8b64c', dark: '#9c6f24', detail: 'bands' },
  { name: 'HALCYON DERELICT', kind: 'wreck', x: 884, y: 436, radius: 22, resource: 'Xenocrystal', amount: 70, color: '#7fe0c3', dark: '#2e7d68', detail: 'wreck' },
  { name: 'THE PALE ANOMALY', kind: 'anomaly', x: 890, y: 130, radius: 26, resource: 'Void Spore', amount: 90, color: '#c9a7f5', dark: '#6b4a9e', detail: 'swirl' },
];

/** The asteroid belt the route to the far sites has to cross. */
export const BELT = { x0: 470, x1: 660, y0: 250, y1: 430, count: 9 };

export const LOG_MAX = 7;

export const PALETTE = {
  backdrop: '#05070f',
  sky: '#0a0e1e',
  panel: '#10182b',
  panelEdge: '#2a3a5c',
  text: '#eef1f5',
  muted: '#93a1bd',
  gold: '#f2c94c',
  fuel: '#4fc3f7',
  hull: '#7ee787',
  danger: '#e5534b',
  logTitle: '#8fd3ff',
  ship: '#e8ecf4',
  flame: '#ffb347',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best credits total is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-survey.best';
