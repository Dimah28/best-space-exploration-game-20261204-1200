// The screenshot scenes behind ?shot=start|play|scan|complete. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by a simple autopilot (thrust toward the nearest unsurveyed
// site, brake inside scan range, hold E to scan), so the frame is what a
// real game looks like and the same seed always gives the same frame.
import { FIELD, SCAN_RANGE, SHIP, STEP } from './config.js';
import { EVENT_COMPLETE, EVENT_OVER } from './world.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 13;
const LIMIT_SECONDS = 900;
const SAMPLE = 1 / 30;

/**
 * Thrust toward `site`, easing off as the ship closes in, so it arrives
 * slow enough to hold a scan. Returns {ax, ay} in -1..1 and whether the
 * ship is close enough to scan.
 */
function steerTo(state, site) {
  const ship = state.ship;
  const dx = site.x - ship.x;
  const dy = site.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.min(200, dist * 1.4);
  const vx = dist === 0 ? 0 : (dx / dist) * want;
  const vy = dist === 0 ? 0 : (dy / dist) * want;
  const ax = (vx - ship.vx) / SHIP.thrust;
  const ay = (vy - ship.vy) / SHIP.thrust;
  const len = Math.hypot(ax, ay);
  const capped = len > 1 ? 1 / len : 1;
  return { ax: ax * capped, ay: ay * capped, inRange: dist < site.radius + SCAN_RANGE * 0.8 };
}

function nearestUnsurveyed(state) {
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    if (site.surveyed) continue;
    const d = Math.hypot(site.x - state.ship.x, site.y - state.ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  }
  return best;
}

/** One autopilot step: steer, scan when in range, brake while scanning. */
function autopilotStep(world) {
  const state = world.state;
  if (state.scan) {
    const target = state.scan.target;
    const steer = steerTo(state, target);
    return { ax: steer.ax, ay: steer.ay, brake: false, scanPressed: false };
  }
  const target = nearestUnsurveyed(state);
  if (target === null) return { ax: 0, ay: 0, brake: true, scanPressed: false };
  const steer = steerTo(state, target);
  return { ...steer, brake: false, scanPressed: steer.inRange };
}

/**
 * Set `world` to the named scene (start, play, scan or complete; any other
 * name is start) and return the screen to draw over it and the best credits
 * to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'scan' && name !== 'complete') {
    // Title over a live map: asteroids drift, the Kestrel holds station.
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { ax: 0, ay: 0, brake: false, scanPressed: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
      if (world.step(STEP, autopilotStep(world), false) & EVENT_OVER) break;
    }
    const over = world.state.status === 'over';
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.credits };
  }
  if (name === 'scan') {
    // Fly to KETH-9 and freeze mid-scan, ring half drawn, log already full.
    for (let index = 0; index < LIMIT_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilotStep(world), false);
      const scan = world.state.scan;
      if (scan && scan.progress > 0.45) break;
      if (world.state.status !== 'playing') break;
    }
    return { screen: SCREEN_PLAY, best: world.state.credits };
  }
  // Complete: the autopilot surveys all six sites. The staged run refuels
  // at each survey, so the frame is the mission-complete panel, not a
  // stranded ship — the fuel rule itself is unchanged for players.
  for (let index = 0; index < LIMIT_SECONDS / STEP; index += 1) {
    const state = world.state;
    if (state.fuel < 30) state.fuel = 100;
    if (state.hull < 50) state.hull = 100;
    const events = world.step(STEP, autopilotStep(world), true);
    if (events & EVENT_COMPLETE) break;
    if (events & EVENT_OVER) break;
  }
  const over = world.state.status === 'over';
  return { screen: over ? SCREEN_OVER : world.state.status === 'complete' ? SCREEN_COMPLETE : SCREEN_PLAY, best: world.state.credits };
}
