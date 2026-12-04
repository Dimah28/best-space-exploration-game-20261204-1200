// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the
// margin filled with the backdrop colour. One screen holds the whole survey
// map — ship, planets, HUD and the ship's log — so every screenshot reads
// as a complete space exploration game at a glance.
import { FIELD, FONT, FUEL_MAX, HULL_MAX, PALETTE, SCAN_RANGE, STATION } from './config.js';
import { formatTime } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

const HUD_H = 64;
const LOG = { x: 984, y: 76, width: 280, height: 560 };
const PANEL = { width: 640, line: 32 };

function cachedLabel(prefix, suffix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next + (suffix ?? '');
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const creditsLabel = cachedLabel('⛁ ', ' cr');
  const surveyedLabel = cachedLabel('SURVEYED ', ' / 6');
  const fuelLabel = cachedLabel('', '');
  const hullLabel = cachedLabel('', '');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}${weight ?? ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function bar(x, y, width, height, fraction, color, label) {
    context.fillStyle = '#0a1220';
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, width, height);
    text(label, x + 6, y + height / 2 + 5, 13, PALETTE.text, 'left', 'bold');
  }

  function drawStars(state, time) {
    for (const star of state.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.7 + star.phase);
      context.globalAlpha = twinkle;
      context.fillStyle = '#dfe8ff';
      context.fillRect(star.x, star.y, star.size, star.size);
    }
    context.globalAlpha = 1;
    // Two slow nebulae, fixed in the sky, so the map reads as a place.
    const nebulae = [
      { x: 240, y: 90, r: 190, color: 'rgba(64, 90, 180, 0.20)' },
      { x: 1050, y: 620, r: 210, color: 'rgba(150, 70, 160, 0.16)' },
      { x: 620, y: 330, r: 150, color: 'rgba(40, 140, 120, 0.10)' },
    ];
    for (const neb of nebulae) {
      const grad = context.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
      grad.addColorStop(0, neb.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = grad;
      context.fillRect(neb.x - neb.r, neb.y - neb.r, neb.r * 2, neb.r * 2);
    }
  }

  function drawSite(site, state, time) {
    const pulse = 1 + 0.04 * Math.sin(time * 2 + site.x);
    context.save();
    context.translate(site.x, site.y);
    // Glow ring: the survey radius, faint until scanned, gold once done.
    context.beginPath();
    context.arc(0, 0, site.radius + SCAN_RANGE * 0.32, 0, Math.PI * 2);
    context.strokeStyle = site.surveyed ? 'rgba(242, 201, 76, 0.35)' : 'rgba(143, 211, 255, 0.16)';
    context.lineWidth = 1.5;
    context.setLineDash([6, 8]);
    context.stroke();
    context.setLineDash([]);

    if (site.kind === 'anomaly') {
      const r = site.radius * pulse;
      const grad = context.createRadialGradient(0, 0, 2, 0, 0, r * 1.6);
      grad.addColorStop(0, '#efe6ff');
      grad.addColorStop(0.45, site.color);
      grad.addColorStop(1, 'rgba(107, 74, 158, 0)');
      context.fillStyle = grad;
      context.beginPath();
      context.arc(0, 0, r * 1.6, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#efe6ff';
      context.lineWidth = 1.5;
      for (let arm = 0; arm < 3; arm += 1) {
        context.beginPath();
        for (let a = 0; a <= Math.PI * 2; a += 0.3) {
          const rr = 4 + (a / (Math.PI * 2)) * site.radius;
          const px = Math.cos(a + arm * 2.1 + time * 0.6) * rr;
          const py = Math.sin(a + arm * 2.1 + time * 0.6) * rr;
          if (a === 0) context.moveTo(px, py);
          else context.lineTo(px, py);
        }
        context.stroke();
      }
    } else {
      const grad = context.createRadialGradient(-site.radius * 0.35, -site.radius * 0.4, 2, 0, 0, site.radius * 1.05);
      grad.addColorStop(0, site.color);
      grad.addColorStop(1, site.dark);
      context.fillStyle = grad;
      context.beginPath();
      context.arc(0, 0, site.radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(0,0,0,0.28)';
      if (site.detail === 'craters') {
        const spots = [[-0.4, -0.2, 0.22], [0.3, 0.25, 0.17], [0.1, -0.45, 0.13], [-0.15, 0.4, 0.11]];
        for (const [dx, dy, dr] of spots) {
          context.beginPath();
          context.arc(dx * site.radius, dy * site.radius, dr * site.radius, 0, Math.PI * 2);
          context.fill();
        }
      } else if (site.detail === 'bands') {
        context.save();
        context.beginPath();
        context.arc(0, 0, site.radius, 0, Math.PI * 2);
        context.clip();
        for (let band = -2; band <= 2; band += 1) {
          context.fillRect(-site.radius, band * site.radius * 0.42 - 4, site.radius * 2, 8);
        }
        context.restore();
        // KETH-9's ring.
        context.strokeStyle = 'rgba(232, 182, 76, 0.75)';
        context.lineWidth = 5;
        context.beginPath();
        context.ellipse(0, 0, site.radius * 1.7, site.radius * 0.42, -0.35, 0, Math.PI * 2);
        context.stroke();
      } else if (site.detail === 'cracks') {
        context.strokeStyle = 'rgba(255,255,255,0.5)';
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(-site.radius * 0.7, -site.radius * 0.2);
        context.lineTo(-site.radius * 0.1, site.radius * 0.1);
        context.lineTo(site.radius * 0.5, -site.radius * 0.35);
        context.moveTo(site.radius * 0.1, site.radius * 0.6);
        context.lineTo(-site.radius * 0.3, site.radius * 0.2);
        context.stroke();
      } else if (site.detail === 'wreck') {
        context.fillStyle = '#5d6b7d';
        context.fillRect(-site.radius * 0.9, -4, site.radius * 1.8, 8);
        context.fillStyle = '#39445a';
        context.fillRect(-site.radius * 0.4, -site.radius * 0.9, 9, site.radius * 0.7);
        context.fillStyle = Math.floor(time * 2) % 2 === 0 ? '#ff5d5d' : '#7a2020';
        context.beginPath();
        context.arc(site.radius * 0.55, -site.radius * 0.55, 3, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.restore();

    // Name, distance from the ship, and what the survey found (or promises).
    const dist = Math.round(Math.hypot(state.ship.x - site.x, state.ship.y - site.y) * 2);
    text(site.name, site.x, site.y - site.radius - 26, 15, PALETTE.text, 'center', 'bold');
    text(
      site.surveyed ? `✓ SURVEYED · ${site.resource} +${site.amount}` : `SIGNAL: ${site.resource} · ${dist} km`,
      site.x, site.y - site.radius - 8, 12, site.surveyed ? PALETTE.gold : PALETTE.muted, 'center',
    );
  }

  function drawStation(state, time) {
    context.save();
    context.translate(STATION.x, STATION.y);
    context.strokeStyle = '#8fd3ff';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, STATION.radius, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 8;
    context.beginPath();
    context.arc(0, 0, STATION.radius - 8, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = Math.floor(time * 1.5) % 2 === 0 ? '#7ee787' : '#2e7d68';
    context.beginPath();
    context.arc(0, 0, 5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    text('MERIDIAN STATION', STATION.x, STATION.y - STATION.radius - 26, 15, PALETTE.text, 'center', 'bold');
    text('HOME · DOCK TO REFUEL + REPAIR', STATION.x, STATION.y - STATION.radius - 8, 12, PALETTE.muted, 'center');
  }

  function drawAsteroids(state) {
    for (const rock of state.asteroids) {
      context.save();
      context.translate(rock.x, rock.y);
      context.rotate(rock.rot);
      context.fillStyle = '#6b7280';
      context.beginPath();
      const n = rock.verts.length;
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * Math.PI * 2;
        const r = rock.radius * rock.verts[i];
        if (i === 0) context.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(0,0,0,0.3)';
      context.beginPath();
      context.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.25, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawShip(state, time) {
    const ship = state.ship;
    // Exhaust particles.
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life * 2.2);
      context.fillStyle = PALETTE.flame;
      context.beginPath();
      context.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // Nav line to the nearest unsurveyed site: the next decision, drawn.
    const target = state.sites.find((s) => !s.surveyed);
    if (target && state.status === 'playing') {
      context.strokeStyle = 'rgba(143, 211, 255, 0.35)';
      context.lineWidth = 1.5;
      context.setLineDash([4, 7]);
      context.beginPath();
      context.moveTo(ship.x, ship.y);
      context.lineTo(target.x, target.y);
      context.stroke();
      context.setLineDash([]);
    }
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    const blink = ship.invulnerable === 0 || Math.floor(ship.invulnerable * 10) % 2 === 1;
    if (blink) {
      if (ship.thrusting) {
        const flick = 14 + 6 * Math.sin(time * 42);
        context.fillStyle = PALETTE.flame;
        context.beginPath();
        context.moveTo(-11, -5);
        context.lineTo(-11 - flick, 0);
        context.lineTo(-11, 5);
        context.closePath();
        context.fill();
      }
      context.fillStyle = PALETTE.ship;
      context.beginPath();
      context.moveTo(15, 0);
      context.lineTo(-11, -9);
      context.lineTo(-6, 0);
      context.lineTo(-11, 9);
      context.closePath();
      context.fill();
      context.fillStyle = '#4fc3f7';
      context.beginPath();
      context.arc(4, 0, 3.2, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawScan(state) {
    const scan = state.scan;
    if (!scan) return;
    const target = scan.target;
    const pct = Math.floor(scan.progress * 100);
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(target.x, target.y, target.radius + 16, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
    context.stroke();
    context.strokeStyle = 'rgba(242, 201, 76, 0.3)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(target.x, target.y, target.radius + 16, 0, Math.PI * 2);
    context.stroke();
    text(`SCANNING… ${pct}%`, target.x, target.y + target.radius + 34, 16, PALETTE.gold, 'center', 'bold');
  }

  function drawHud(state) {
    context.fillStyle = 'rgba(10, 16, 30, 0.88)';
    context.fillRect(0, 0, FIELD.width, HUD_H);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, HUD_H - 1, FIELD.width, 1);
    bar(24, 12, 190, 18, state.fuel / FUEL_MAX, PALETTE.fuel, `FUEL ${Math.ceil(state.fuel)}`);
    bar(24, 36, 190, 18, state.hull / HULL_MAX, state.hull > 30 ? PALETTE.hull : PALETTE.danger, `HULL ${Math.ceil(state.hull)}`);
    text(surveyedLabel(state.surveyed), FIELD.width / 2 - 40, 34, 22, PALETTE.text, 'center', 'bold');
    text(formatTime(state.elapsed), FIELD.width / 2 - 40, 56, 14, PALETTE.muted, 'center');
    text(creditsLabel(state.credits), FIELD.width - 24, 34, 26, PALETTE.gold, 'right', 'bold');
    const cargoText = Object.entries(state.cargo).map(([k, v]) => `${k} ${v}`).join(' · ') || 'CARGO EMPTY — SCAN A PLANET';
    text(cargoText, FIELD.width - 24, 56, 13, PALETTE.muted, 'right');
    if (state.fuel <= 0) text('⚠ OUT OF FUEL — DRIFT TO MERIDIAN STATION', FIELD.width / 2 + 130, 34, 14, PALETTE.danger, 'center', 'bold');
  }

  function drawLog(state) {
    context.fillStyle = 'rgba(10, 16, 30, 0.88)';
    context.fillRect(LOG.x, LOG.y, LOG.width, LOG.height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(LOG.x + 0.5, LOG.y + 0.5, LOG.width, LOG.height);
    text("SHIP'S LOG — ISV KESTREL", LOG.x + 14, LOG.y + 24, 15, PALETTE.logTitle, 'left', 'bold');
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(LOG.x + 14, LOG.y + 34, LOG.width - 28, 1);
    const entries = state.log.length === 0 ? ['No entries yet — fly to a planet and press E to scan.'] : state.log;
    // Wrap long entries to the panel's width so nothing runs off the edge.
    const wrapped = [];
    for (const entry of entries) {
      const words = entry.split(' ');
      let line = '';
      for (const word of words) {
        const trial = line === '' ? word : `${line} ${word}`;
        context.font = `12px ${FONT}`;
        if (context.measureText(trial).width > LOG.width - 28 && line !== '') {
          wrapped.push(line);
          line = word;
        } else line = trial;
      }
      wrapped.push(line);
    }
    for (let i = 0; i < Math.min(wrapped.length, 9); i += 1) {
      text(wrapped[i], LOG.x + 14, LOG.y + 62 + i * 20, 12, i === 0 ? PALETTE.text : PALETTE.muted, 'left');
    }
    const cargoY = LOG.y + LOG.height - 150;
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(LOG.x + 14, cargoY - 14, LOG.width - 28, 1);
    text('CARGO HOLD', LOG.x + 14, cargoY + 8, 14, PALETTE.logTitle, 'left', 'bold');
    const items = Object.entries(state.cargo);
    if (items.length === 0) text('Empty. Every survey fills it.', LOG.x + 14, cargoY + 34, 13, PALETTE.muted, 'left');
    items.forEach(([name, amount], i) => {
      text(`${name}`, LOG.x + 14, cargoY + 34 + i * 20, 13, PALETTE.text, 'left');
      text(`+${amount} cr`, LOG.x + LOG.width - 14, cargoY + 34 + i * 20, 13, PALETTE.gold, 'right');
    });
    text('WASD / ←↑→↓ thrust · hold mouse to steer · E scan · Space brake · P pause', 24, FIELD.height - 14, 13, PALETTE.muted, 'left');
  }

  function drawPanel(title, lines, prompt) {
    const height = 120 + lines.length * PANEL.line + 64;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(5, 8, 18, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 44, PALETTE.text, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 122 + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.gold, 'center');
  }

  /** Paint one frame: the map, then the HUD and log, or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    const time = state.elapsed;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawStars(state, time);
    drawStation(state, time);
    for (const site of state.sites) drawSite(site, state, time);
    drawAsteroids(state);
    drawShip(state, time);
    drawScan(state);
    drawHud(state);
    drawLog(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('STARFALL SURVEY', [
        'Expedition of the ISV Kestrel — chart six worlds, bring the haul home.',
        'Fly with WASD or arrows, hold the mouse to steer, brake with Space.',
        'Press E near a planet to scan it. Fuel burns when you thrust —',
        'dock at Meridian Station to refuel, and mind the asteroid belt.',
        best > 0 ? `Best haul so far: ${best} cr` : 'First expedition: the map is yours.',
      ], 'Press Space or click to launch');
      return;
    }
    if (screen === SCREEN_PAUSED) drawPanel('Paused', ['The belt will wait for you.'], 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      drawPanel('SIGNAL LOST', [
        state.cause === 'hull' ? 'The Kestrel broke apart in the asteroid belt.' : 'The expedition is over.',
        `Haul banked: ${state.credits} cr · surveyed ${state.surveyed} of 6 sites.`,
        `Best haul: ${Math.max(best, state.credits)} cr`,
      ], 'Press Space or click to fly again');
    } else if (screen === SCREEN_COMPLETE) {
      const cargoItems = Object.entries(state.cargo).map(([k, v]) => `${k} +${v}`);
      const cargoMid = Math.ceil(cargoItems.length / 2);
      drawPanel('MISSION COMPLETE', [
        `All six sites surveyed in ${formatTime(state.elapsed)}.`,
        `Total haul: ${state.credits} cr.`,
        cargoItems.slice(0, cargoMid).join(' · '),
        cargoItems.slice(cargoMid).join(' · '),
        `Best haul: ${Math.max(best, state.credits)} cr`,
      ], 'Press Space or click to fly again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
