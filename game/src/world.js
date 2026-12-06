// The expedition itself: one ship, six sites to chart, drifting asteroids, floating canisters,
// a sun that both refuels and burns, and a discovery log that remembers everything found.
// The world advances in fixed steps; the renderer only paints what is here.
import {
  ASTEROID, ASTEROID_CLUSTERS, CANISTER, CANISTERS, HOME, MAP, SCAN, SHIP, SITES, SUN,
} from './config.js';
import { range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_CHARTED = 1;
export const EVENT_PICKUP = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_COMPLETE = 16;

const TAU = Math.PI * 2;

function makeAsteroids(rand) {
  const rocks = [];
  for (const cluster of ASTEROID_CLUSTERS) {
    for (let i = 0; i < cluster.count; i += 1) {
      const angle = rand() * TAU;
      const dist = rand() * cluster.radius;
      const drift = range(rand, 4, ASTEROID.maxDrift);
      const driftAngle = rand() * TAU;
      const verts = [];
      const n = 7 + Math.floor(rand() * 3);
      for (let v = 0; v < n; v += 1) verts.push(range(rand, 0.75, 1.15));
      rocks.push({
        x: cluster.x + Math.cos(angle) * dist,
        y: cluster.y + Math.sin(angle) * dist,
        vx: Math.cos(driftAngle) * drift,
        vy: Math.sin(driftAngle) * drift,
        r: range(rand, ASTEROID.minRadius, ASTEROID.maxRadius),
        rot: rand() * TAU,
        vr: range(rand, -0.4, 0.4),
        verts,
        cx: cluster.x,
        cy: cluster.y,
        cr: cluster.radius,
      });
    }
  }
  return rocks;
}

function makeStars(rand, count, width, height) {
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({ x: rand() * width, y: rand() * height, r: range(rand, 0.6, 2.2), tw: rand() * TAU });
  }
  return stars;
}

function makeNebulae(rand) {
  const clouds = [];
  const colors = ['#1b2a5e', '#3d1b5e', '#123f4d', '#4d1b2e'];
  for (let i = 0; i < 9; i += 1) {
    clouds.push({
      x: rand() * MAP.width, y: rand() * MAP.height,
      r: range(rand, 180, 380), color: colors[i % colors.length],
    });
  }
  return clouds;
}

/** Build a fresh expedition from the seeded generator. */
export function createWorld(rand) {
  const state = {
    time: 0,
    score: 0,
    ship: {
      x: HOME.x, y: HOME.y + 90, vx: 0, vy: 0, heading: -Math.PI / 2,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax, invuln: 0, thrusting: false,
    },
    sites: SITES.map((s) => ({ ...s, charted: false, progress: 0 })),
    asteroids: makeAsteroids(rand),
    canisters: CANISTERS.map((c) => ({ ...c, taken: false })),
    resources: { ferrum: 0, helium: 0, data: 0, salvage: 0 },
    log: [],
    particles: [],
    scan: { x: 0, y: 0, r: 0, active: false },
    scanCooldown: 0,
    beacon: null, // { site, until } — the last scan's pointer to the nearest uncharted site
    heatWarned: false,
    over: false,
    overReason: '',
    complete: false,
  };

  function addLog(text) {
    state.log.push({ t: state.time, text });
    if (state.log.length > 40) state.log.shift();
  }

  function totalResources() {
    const r = state.resources;
    return r.ferrum + r.helium + r.data + r.salvage;
  }

  function liveScore() {
    const charted = state.sites.filter((s) => s.charted).length;
    return charted * 150 + totalResources() * 5;
  }

  function nearestUncharted() {
    let best = null;
    let bestD = Infinity;
    for (const site of state.sites) {
      if (site.charted) continue;
      const dx = site.x - state.ship.x;
      const dy = site.y - state.ship.y;
      const d = Math.hypot(dx, dy);
      if (d < bestD) { bestD = d; best = site; }
    }
    return best;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * TAU;
      const s = speed * (0.4 + Math.random() * 0.6);
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.4, max: 0.9, color, r: 2 + Math.random() * 2 });
    }
    if (state.particles.length > 240) state.particles.splice(0, state.particles.length - 240);
  }

  /** Advance the world one fixed step. `thrust` is {x, y} (unit-ish) or null; `calm` only drifts the map. */
  function step(dt, thrust, surveyHeld, scanRequested, calm) {
    if (state.over || state.complete) return EVENT_NONE;
    let events = EVENT_NONE;
    state.time += dt;
    const ship = state.ship;

    // Asteroids always drift, even on the title screen.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.vr * dt;
      const dx = rock.x - rock.cx;
      const dy = rock.y - rock.cy;
      const d = Math.hypot(dx, dy);
      if (d > rock.cr) { rock.vx -= (dx / d) * 8 * dt; rock.vy -= (dy / d) * 8 * dt; }
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    if (state.scan.active) {
      state.scan.r += SCAN.ringSpeed * dt;
      if (state.scan.r > SCAN.radius) state.scan.active = false;
    }
    state.scanCooldown = Math.max(0, state.scanCooldown - dt);
    if (state.beacon && state.time > state.beacon.until) state.beacon = null;

    if (calm) return EVENT_NONE;

    ship.invuln = Math.max(0, ship.invuln - dt);
    ship.thrusting = Boolean(thrust) && ship.fuel > 0;

    if (ship.thrusting) {
      const len = Math.hypot(thrust.x, thrust.y) || 1;
      const ax = (thrust.x / len) * SHIP.thrust;
      const ay = (thrust.y / len) * SHIP.thrust;
      ship.vx += ax * dt;
      ship.vy += ay * dt;
      const want = Math.atan2(thrust.y, thrust.x);
      let diff = want - ship.heading;
      while (diff > Math.PI) diff -= TAU;
      while (diff < -Math.PI) diff += TAU;
      ship.heading += Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelThrustDrain * dt);
      // Exhaust: two particles a step, from the tail.
      const bx = ship.x - Math.cos(ship.heading) * SHIP.radius;
      const by = ship.y - Math.sin(ship.heading) * SHIP.radius;
      state.particles.push({
        x: bx, y: by,
        vx: -Math.cos(ship.heading) * 90 + (Math.random() - 0.5) * 30,
        vy: -Math.sin(ship.heading) * 90 + (Math.random() - 0.5) * 30,
        life: 0.35, max: 0.35, color: '#ffb347', r: 2.5,
      });
    } else {
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelIdleDrain * dt);
    }

    const damp = Math.exp(-SHIP.damping * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > MAP.width - 20) { ship.x = MAP.width - 20; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > MAP.height - 20) { ship.y = MAP.height - 20; ship.vy = -Math.abs(ship.vy) * 0.4; }

    // The sun refuels a bold pilot and burns one who lingers.
    const sunD = Math.hypot(ship.x - SUN.x, ship.y - SUN.y);
    if (sunD < SUN.heatRadius && sunD > SUN.radius + 8) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SUN.refuelRate * dt);
      ship.hull = Math.max(0, ship.hull - SUN.heatDamage * dt);
      if (!state.heatWarned) {
        state.heatWarned = true;
        addLog('Warning: solar corona — hull taking heat, fuel scooping.');
      }
    } else if (sunD >= SUN.heatRadius) {
      state.heatWarned = false;
    }
    if (sunD < SUN.radius + 4) {
      ship.hull = Math.max(0, ship.hull - SUN.heatDamage * 4 * dt);
    }

    // Home station refuels for free, no risk.
    const homeD = Math.hypot(ship.x - HOME.x, ship.y - HOME.y);
    if (homeD < HOME.radius + 70) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + HOME.refuelRate * dt);
    }

    // Scan pulse: points at the nearest uncharted site for a few seconds.
    if (scanRequested && state.scanCooldown <= 0) {
      state.scan = { x: ship.x, y: ship.y, r: 10, active: true };
      state.scanCooldown = SCAN.cooldown;
      const target = nearestUncharted();
      if (target) state.beacon = { site: target, until: state.time + 5 };
    }

    // Survey: hold SPACE (or click) near an uncharted site to chart it.
    let inRange = null;
    for (const site of state.sites) {
      if (site.charted) continue;
      const d = Math.hypot(site.x - ship.x, site.y - ship.y);
      if (d < site.radius + SHIP.surveyRange) { inRange = site; break; }
    }
    for (const site of state.sites) {
      if (site.charted || site === inRange) continue;
      site.progress = Math.max(0, site.progress - dt / SHIP.surveySeconds);
    }
    // Letting go of the survey lets it slip: the reading fades unless you hold it.
    if (inRange && !surveyHeld) inRange.progress = Math.max(0, inRange.progress - dt / SHIP.surveySeconds);
    if (inRange && surveyHeld) {
      inRange.progress += dt / SHIP.surveySeconds;
      if (inRange.progress >= 1) {
        inRange.progress = 0;
        inRange.charted = true;
        for (const [key, value] of Object.entries(inRange.yield)) {
          state.resources[key] = (state.resources[key] || 0) + value;
        }
        const gains = Object.entries(inRange.yield).map(([k, v]) => `+${v} ${k}`).join(', ');
        addLog(`Charted ${inRange.name} — ${gains}.`);
        burst(inRange.x, inRange.y, '#7fd4ff', 26, 160);
        events |= EVENT_CHARTED;
        state.score = liveScore();
        if (state.sites.every((s) => s.charted)) {
          state.complete = true;
          state.score += Math.max(0, Math.round((600 - state.time) * 2));
          addLog(`Expedition complete — all six sites charted in ${Math.round(state.time)}s.`);
          events |= EVENT_COMPLETE;
          return events;
        }
      }
    }

    // Canisters: fly through one to take it.
    for (const can of state.canisters) {
      if (can.taken) continue;
      const d = Math.hypot(can.x - ship.x, can.y - ship.y);
      if (d < CANISTER.radius + SHIP.radius + 8) {
        can.taken = true;
        if (can.kind === 'fuel') {
          ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + CANISTER.fuelGain);
          addLog(`Fuel canister +${CANISTER.fuelGain} fuel.`);
        } else {
          ship.hull = Math.min(SHIP.hullMax, ship.hull + CANISTER.salvageGain);
          addLog(`Salvage +${CANISTER.salvageGain} hull.`);
        }
        burst(can.x, can.y, can.kind === 'fuel' ? '#58d68d' : '#b8a7e6', 14, 120);
        events |= EVENT_PICKUP;
      }
    }

    // Asteroids: a hit costs hull and throws the ship off course.
    if (ship.invuln <= 0) {
      for (const rock of state.asteroids) {
        const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
        if (d < rock.r + SHIP.radius - 2) {
          ship.hull = Math.max(0, ship.hull - SHIP.asteroidDamage);
          ship.invuln = SHIP.invulnerable;
          const nx = (ship.x - rock.x) / (d || 1);
          const ny = (ship.y - rock.y) / (d || 1);
          ship.vx = nx * 260;
          ship.vy = ny * 260;
          burst(ship.x, ship.y, '#e5534b', 20, 200);
          addLog('Hull hit — asteroid impact, -12 hull.');
          events |= EVENT_HIT;
          break;
        }
      }
    }

    // Losing: out of fuel, or hull gone.
    if (ship.hull <= 0) {
      state.over = true;
      state.overReason = 'Hull breached — the Voidfarer is lost.';
      events |= EVENT_OVER;
    } else if (ship.fuel <= 0 && homeD >= HOME.radius + 70 && sunD >= SUN.heatRadius) {
      state.over = true;
      state.overReason = 'Out of fuel — adrift in the dark.';
      events |= EVENT_OVER;
    }
    state.score = liveScore();
    return events;
  }

  function reset() {
    // Rebuild the expedition in place (same object identity, same star map): fresh.state's
    // own log already holds the two launch lines, so nothing is added here.
    const fresh = createWorld(rand).state;
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, fresh);
  }

  const stars = makeStars(rand, 340, MAP.width, MAP.height);
  const nebulae = makeNebulae(rand);

  state.log.push({ t: 0, text: 'Expedition launched from Hearth Station.' });
  state.log.push({ t: 0, text: 'Objective: chart all six sites. Mind your fuel.' });

  return {
    state,
    step,
    reset,
    stars,
    nebulae,
    addLog,
    chartedCount: () => state.sites.filter((s) => s.charted).length,
  };
}
