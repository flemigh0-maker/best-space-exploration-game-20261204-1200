// The screenshot scenes behind ?shot=start|play|survey|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot, so
// the frame is what a real game looks like and the same seed always gives the same frame.
import { HOME, STEP, SUN } from './config.js';
import { EVENT_COMPLETE, EVENT_OVER } from './world.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 18;
const SURVEY_SECONDS = 17;
const END_LIMIT_SECONDS = 600;

/** Steer the ship toward `target` with braking, dodging asteroids and the sun's heat. */
function steer(state, target) {
  const ship = state.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 30) return null;
  const desiredSpeed = Math.min(260, dist * 0.9);
  let tx = (dx / dist) * desiredSpeed - ship.vx;
  let ty = (dy / dist) * desiredSpeed - ship.vy;
  // Asteroids: push sideways away from any rock dead ahead.
  for (const rock of state.asteroids) {
    const rx = rock.x - ship.x;
    const ry = rock.y - ship.y;
    const rd = Math.hypot(rx, ry);
    if (rd < 110 && rd > 1) {
      const push = ((110 - rd) / 110) * 320;
      tx += (-ry / rd) * push;
      ty += (rx / rd) * push;
    }
  }
  // The sun: keep out of the heat ring unless the target is inside it (it never is).
  const sx = SUN.x - ship.x;
  const sy = SUN.y - ship.y;
  const sd = Math.hypot(sx, sy);
  if (sd < 330 && sd > 1) {
    const push = (330 - sd) * 1.6;
    tx -= (sx / sd) * push;
    ty -= (sy / sd) * push;
  }
  const len = Math.hypot(tx, ty);
  if (len < 20) return null;
  return { x: tx / len, y: ty / len };
}

function nearestUncharted(state) {
  let best = null;
  let bestD = Infinity;
  for (const site of state.sites) {
    if (site.charted) continue;
    const d = Math.hypot(site.x - state.ship.x, site.y - state.ship.y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return best;
}

function inSurveyRange(state, site) {
  if (!site) return false;
  return Math.hypot(site.x - state.ship.x, site.y - state.ship.y) < site.radius + 90;
}

/**
 * Set `world` to the named scene (start, play, survey or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const { state } = world;

  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, null, false, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'play') {
    let scanned = false;
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      const target = nearestUncharted(state);
      if (!target) break;
      const scan = !scanned && state.time > 10;
      if (scan) scanned = true;
      const events = world.step(STEP, steer(state, target), inSurveyRange(state, target), scan, false);
      if (events & (EVENT_OVER | EVENT_COMPLETE)) break;
    }
    return { screen: state.complete ? SCREEN_COMPLETE : SCREEN_PLAY, best: state.score };
  }

  if (name === 'survey') {
    // Fly to Ferrum Prime, chart it, then head for Verdant Reach with a scan on the way.
    // Refuel at home if the tank runs low, like a careful pilot would.
    let scanned = false;
    for (let i = 0; i < SURVEY_SECONDS / STEP; i += 1) {
      const ship = state.ship;
      const homeD = Math.hypot(HOME.x - ship.x, HOME.y - ship.y);
      let thrust = null;
      let survey = false;
      if (ship.fuel < 55 && homeD > HOME.radius + 60) {
        thrust = steer(state, HOME);
      } else if (ship.fuel < 55 && homeD <= HOME.radius + 60) {
        thrust = null;
      } else {
        const ferrum = state.sites.find((s) => s.id === 'ferrum');
        const target = ferrum.charted ? nearestUncharted(state) : ferrum;
        if (!target) break;
        thrust = steer(state, target);
        survey = inSurveyRange(state, target);
      }
      const scan = !scanned && state.sites.find((s) => s.id === 'ferrum').charted && state.time > 4;
      if (scan) scanned = true;
      const events = world.step(STEP, thrust, survey, scan, false);
      if (events & (EVENT_OVER | EVENT_COMPLETE)) break;
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }

  // end: the full expedition — chart everything, refuelling at home when the tank runs low.
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    const ship = state.ship;
    const homeD = Math.hypot(HOME.x - ship.x, HOME.y - ship.y);
    let thrust = null;
    let survey = false;
    if (ship.fuel < 55 && homeD > HOME.radius + 60) {
      thrust = steer(state, HOME);
    } else if (ship.fuel < 55 && homeD <= HOME.radius + 60) {
      thrust = null; // hover at the station while it refuels
    } else {
      const target = nearestUncharted(state);
      if (!target) break;
      thrust = steer(state, target);
      survey = inSurveyRange(state, target);
    }
    const events = world.step(STEP, thrust, survey, false, false);
    if (events & (EVENT_OVER | EVENT_COMPLETE)) break;
  }
  const over = state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_COMPLETE, best: state.score };
}
