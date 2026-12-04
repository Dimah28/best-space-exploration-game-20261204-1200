// The game's rules and state, with no drawing and no browser in it: the
// ship's thrust-and-drift flight, the six survey sites, scanning, fuel and
// hull, the asteroid belt, the cargo and the ship's log. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns.

import {
  ASTEROID_HIT, BELT, FIELD, FUEL_MAX, HULL_MAX, LOG_MAX, REFUEL_RATE,
  REPAIR_RATE, SCAN_RANGE, SCAN_SECONDS, SHIP, SITES, STATION,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_SCAN = 2;
export const EVENT_COMPLETE = 4;
export const EVENT_OVER = 8;
export const EVENT_REFUEL = 16;

function clamp(value, low, high) {
  return value < low ? low : value > high ? value : value;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function formatTime(seconds) {
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `T+${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function createWorld(random) {
  const ship = { x: STATION.x + 60, y: STATION.y, vx: 0, vy: 0, angle: 0, thrusting: false, invulnerable: 0 };
  const sites = SITES.map((site) => ({ ...site, surveyed: false }));
  const asteroids = [];
  for (let index = 0; index < BELT.count; index += 1) {
    const verts = [];
    const points = 7 + Math.floor(random() * 3);
    for (let v = 0; v < points; v += 1) verts.push(0.7 + random() * 0.5);
    asteroids.push({
      x: BELT.x0 + random() * (BELT.x1 - BELT.x0),
      y: BELT.y0 + random() * (BELT.y1 - BELT.y0),
      vx: (random() - 0.5) * 14,
      vy: (random() - 0.5) * 14,
      radius: 12 + random() * 14,
      rot: random() * Math.PI * 2,
      vr: (random() - 0.5) * 0.5,
      verts,
    });
  }
  const stars = [];
  for (let index = 0; index < 170; index += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      size: 0.6 + random() * 1.7,
      phase: random() * Math.PI * 2,
    });
  }
  // Thrust exhaust: a fixed pool, reused every frame.
  const particles = [];
  for (let index = 0; index < 48; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  }
  const log = [];
  const cargo = {};
  const state = {
    ship, sites, asteroids, stars, particles, log, cargo,
    fuel: FUEL_MAX, hull: HULL_MAX, credits: 0, surveyed: 0,
    elapsed: 0, scan: null, status: 'playing', cause: '',
  };

  function addLog(text) {
    log.unshift(`${formatTime(state.elapsed)} — ${text}`);
    if (log.length > LOG_MAX) log.length = LOG_MAX;
  }

  function reset() {
    ship.x = STATION.x + 60;
    ship.y = STATION.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = 0;
    ship.thrusting = false;
    ship.invulnerable = 0;
    for (const site of sites) site.surveyed = false;
    for (const rock of asteroids) {
      rock.x = BELT.x0 + random() * (BELT.x1 - BELT.x0);
      rock.y = BELT.y0 + random() * (BELT.y1 - BELT.y0);
    }
    for (const p of particles) p.active = false;
    log.length = 0;
    for (const key of Object.keys(cargo)) delete cargo[key];
    state.fuel = FUEL_MAX;
    state.hull = HULL_MAX;
    state.credits = 0;
    state.surveyed = 0;
    state.elapsed = 0;
    state.scan = null;
    state.status = 'playing';
    state.cause = '';
    addLog('Clear of Meridian Station — survey all 6 sites.');
  }

  function nearestSite() {
    let best = null;
    let bestDist = Infinity;
    for (const site of sites) {
      if (site.surveyed) continue;
      const d = distance(ship.x, ship.y, site.x, site.y);
      if (d < bestDist) {
        bestDist = d;
        best = site;
      }
    }
    return best;
  }

  function spawnParticle() {
    for (const p of particles) {
      if (p.active) continue;
      const back = ship.angle + Math.PI;
      p.active = true;
      p.x = ship.x + Math.cos(back) * SHIP.radius;
      p.y = ship.y + Math.sin(back) * SHIP.radius;
      p.vx = Math.cos(back) * 90 + (random() - 0.5) * 40 - ship.vx * 0.2;
      p.vy = Math.sin(back) * 90 + (random() - 0.5) * 40 - ship.vy * 0.2;
      p.life = 0.35 + random() * 0.25;
      return;
    }
  }

  /**
   * One fixed step. `input` is {ax, ay} thrust (-1..1 each), brake and
   * scanPressed. With `harmless` set (a staged screenshot) asteroids drift
   * but never damage the hull, so the scene always reaches its frame.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.status !== 'playing') return events;
    state.elapsed += dt;

    const thrusting = (input.ax !== 0 || input.ay !== 0) && state.fuel > 0;
    ship.thrusting = thrusting;
    if (thrusting) {
      ship.vx += input.ax * SHIP.thrust * dt;
      ship.vy += input.ay * SHIP.thrust * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.fuelDrain * dt);
      spawnParticle();
    }
    if (input.brake) {
      ship.vx -= ship.vx * SHIP.brake * dt;
      ship.vy -= ship.vy * SHIP.brake * dt;
    }
    const drag = 1 - SHIP.drag * dt;
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x = clamp(ship.x + ship.vx * dt, 16, FIELD.width - 16);
    ship.y = clamp(ship.y + ship.vy * dt, 76, FIELD.height - 16);
    if (ship.x <= 16 || ship.x >= FIELD.width - 16) ship.vx *= -0.4;
    if (ship.y <= 76 || ship.y >= FIELD.height - 16) ship.vy *= -0.4;
    if (speed > 12) ship.angle = Math.atan2(ship.vy, ship.vx);
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Docking at Meridian Station refuels and patches the hull.
    const docked = distance(ship.x, ship.y, STATION.x, STATION.y) < STATION.radius + 46;
    if (docked) {
      if (state.fuel < FUEL_MAX) {
        state.fuel = Math.min(FUEL_MAX, state.fuel + REFUEL_RATE * dt);
        events |= EVENT_REFUEL;
      }
      if (state.hull < HULL_MAX) state.hull = Math.min(HULL_MAX, state.hull + REPAIR_RATE * dt);
    }

    // Scanning: hold E near an unsurveyed site; drift out of range and the
    // scan slips back. A finished scan banks the haul and writes the log.
    if (state.scan) {
      const target = state.scan.target;
      if (distance(ship.x, ship.y, target.x, target.y) > target.radius + SCAN_RANGE) {
        state.scan.progress = Math.max(0, state.scan.progress - dt / SCAN_SECONDS);
        if (state.scan.progress === 0) state.scan = null;
      } else {
        state.scan.progress += dt / SCAN_SECONDS;
        if (state.scan.progress >= 1) {
          target.surveyed = true;
          state.surveyed += 1;
          state.credits += target.amount;
          cargo[target.resource] = (cargo[target.resource] ?? 0) + target.amount;
          addLog(`${target.name} surveyed · ${target.resource} +${target.amount}`);
          if (target.name === 'HALCYON DERELICT') {
            state.fuel = Math.min(FUEL_MAX, state.fuel + 40);
            addLog('Halcyon cache tapped · fuel +40');
          }
          state.scan = null;
          events |= EVENT_SCAN;
          if (state.surveyed === sites.length) {
            state.status = 'complete';
            events |= EVENT_COMPLETE;
          }
        }
      }
    } else if (input.scanPressed) {
      for (const site of sites) {
        if (site.surveyed) continue;
        if (distance(ship.x, ship.y, site.x, site.y) < site.radius + SCAN_RANGE) {
          state.scan = { target: site, progress: 0 };
          break;
        }
      }
    }

    // The belt: a glancing hit costs hull and throws the ship off course.
    for (const rock of asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.vr * dt;
      if (rock.x < BELT.x0 - 60) rock.x = BELT.x1 + 40;
      if (rock.x > BELT.x1 + 60) rock.x = BELT.x0 - 40;
      if (rock.y < BELT.y0 - 60) rock.y = BELT.y1 + 40;
      if (rock.y > BELT.y1 + 60) rock.y = BELT.y0 - 40;
      if (harmless || ship.invulnerable > 0) continue;
      const d = distance(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.radius + SHIP.radius) {
        state.hull -= ASTEROID_HIT;
        ship.invulnerable = SHIP.invulnerable;
        const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx += Math.cos(push) * 180;
        ship.vy += Math.sin(push) * 180;
        addLog(`Hull strike in the belt · −${ASTEROID_HIT} hull`);
        events |= EVENT_HIT;
        if (state.hull <= 0) {
          state.hull = 0;
          state.status = 'over';
          state.cause = 'hull';
          events |= EVENT_OVER;
          break;
        }
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, nearestSite, formatTime };
}
