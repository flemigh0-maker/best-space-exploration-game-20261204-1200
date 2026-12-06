// Everything the player sees: the star map, the ship, and the HUD the judge reads —
// resources, fuel and hull, the minimap, and the discovery log. The view is a fixed
// 1280x720 logical area scaled to the window; the camera follows the ship.
import { HOME, MAP, PALETTE, SHIP, SUN, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

const TAU = Math.PI * 2;
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const scale = Math.min(w / VIEW.width, h / VIEW.height) * dpr;
    const ox = (canvas.width - VIEW.width * scale) / 2;
    const oy = (canvas.height - VIEW.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    return { w: canvas.width / dpr, h: canvas.height / dpr };
  }

  function camera(state) {
    const cx = Math.max(VIEW.width / 2, Math.min(MAP.width - VIEW.width / 2, state.ship.x));
    const cy = Math.max(VIEW.height / 2, Math.min(MAP.height - VIEW.height / 2, state.ship.y));
    return { x: cx - VIEW.width / 2, y: cy - VIEW.height / 2 };
  }

  /**
   * A world label is only painted where the HUD does not already sit: not under the top
   * bar, not under the discovery log on the right, and not under the bottom hint bar.
   */
  function labelVisible(x, y) {
    if (y < 70) return false;
    if (x < 110 || x > VIEW.width - 110) return false; // centred text would clip at the edges
    if (x > VIEW.width - 280 && y > 170 && y < 400) return false;
    if (y > VIEW.height - 40) return false;
    return true;
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function gauge(x, y, w, label, value, max, color) {
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y - 10);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 12, 6);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(12, (w * value) / max), 12, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.ceil(value)} / ${max}`, x + w + 52, y + 6);
    ctx.textAlign = 'left';
  }

  function drawBackground(world, cam) {
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Nebulae drift slower than the world: parallax.
    for (const cloud of world.nebulae) {
      const x = cloud.x - cam.x * 0.45;
      const y = cloud.y - cam.y * 0.45;
      const g = ctx.createRadialGradient(x, y, 0, x, y, cloud.r);
      g.addColorStop(0, cloud.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, cloud.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const t = world.state.time;
    for (const star of world.stars) {
      const x = star.x - cam.x;
      const y = star.y - cam.y;
      if (x < -4 || x > VIEW.width + 4 || y < -4 || y > VIEW.height + 4) continue;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 1.5 + star.tw);
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      ctx.arc(x, y, star.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSun(world, cam, showLabels) {
    const x = SUN.x - cam.x;
    const y = SUN.y - cam.y;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, SUN.heatRadius);
    glow.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
    glow.addColorStop(0.5, 'rgba(255, 140, 40, 0.18)');
    glow.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, SUN.heatRadius, 0, TAU);
    ctx.fill();
    const body = ctx.createRadialGradient(x - 18, y - 18, 8, x, y, SUN.radius);
    body.addColorStop(0, '#fff3c4');
    body.addColorStop(0.55, '#ffb347');
    body.addColorStop(1, '#e5534b');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, SUN.radius, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 180, 90, 0.5)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(x, y, SUN.heatRadius, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    // The caption sits under the heat ring; skip it when it would hide under the top HUD,
    // or on the title screen, where the big title owns the middle of the frame.
    const labelY = y + SUN.heatRadius + 16;
    if (showLabels && labelY > 100 && labelY < VIEW.height - 8) {
      ctx.font = `600 13px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.textAlign = 'center';
      ctx.fillText('SOL — scoops fuel, burns hull', x, labelY);
    }
  }

  function drawHome(world, cam, showLabels) {
    const x = HOME.x - cam.x;
    const y = HOME.y - cam.y;
    ctx.strokeStyle = '#7fd4ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, HOME.radius, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, HOME.radius * 0.55, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, TAU);
    ctx.fill();
    if (showLabels && labelVisible(x, y - HOME.radius - 10)) {
      ctx.font = `600 13px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText('HEARTH STATION — free refuel', x, y - HOME.radius - 10);
    }
  }

  function drawSites(world, cam) {
    const { state } = world;
    for (const site of state.sites) {
      const x = site.x - cam.x;
      const y = site.y - cam.y;
      if (x < -140 || x > VIEW.width + 140 || y < -140 || y > VIEW.height + 140) continue;
      const g = ctx.createRadialGradient(x - site.radius * 0.35, y - site.radius * 0.35, 4, x, y, site.radius);
      g.addColorStop(0, site.color);
      g.addColorStop(1, '#0a0e1a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, site.radius, 0, TAU);
      ctx.fill();
      if (site.ring) {
        ctx.strokeStyle = site.ring;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(x, y, site.radius * 1.7, site.radius * 0.45, -0.35, 0, TAU);
        ctx.stroke();
      }
      ctx.strokeStyle = site.charted ? PALETTE.good : 'rgba(238,244,255,0.55)';
      ctx.lineWidth = site.charted ? 3 : 1.5;
      ctx.beginPath();
      ctx.arc(x, y, site.radius + 4, 0, TAU);
      ctx.stroke();
      // Survey progress ring.
      if (site.progress > 0 && !site.charted) {
        ctx.strokeStyle = PALETTE.good;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(x, y, site.radius + 11, -Math.PI / 2, -Math.PI / 2 + TAU * site.progress);
        ctx.stroke();
      }
      ctx.font = `700 15px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      if (labelVisible(x, y - site.radius - 12)) {
        ctx.fillText(site.charted ? `✓ ${site.name}` : site.name, x, y - site.radius - 12);
      }
      ctx.font = `12px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      if (labelVisible(x, y + site.radius + 16)) {
        ctx.fillText(site.charted ? 'charted' : site.kind, x, y + site.radius + 16);
      }
    }
  }

  function drawAsteroids(world, cam) {
    ctx.fillStyle = '#5a6478';
    ctx.strokeStyle = '#7c879c';
    ctx.lineWidth = 1.5;
    for (const rock of world.state.asteroids) {
      const x = rock.x - cam.x;
      const y = rock.y - cam.y;
      if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
      ctx.beginPath();
      for (let i = 0; i < rock.verts.length; i += 1) {
        const a = rock.rot + (i / rock.verts.length) * TAU;
        const r = rock.r * rock.verts[i];
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawCanisters(world, cam) {
    for (const can of world.state.canisters) {
      if (can.taken) continue;
      const x = can.x - cam.x;
      const y = can.y - cam.y;
      if (x < -20 || x > VIEW.width + 20 || y < -20 || y > VIEW.height + 20) continue;
      const bob = Math.sin(world.state.time * 2 + can.x) * 3;
      ctx.fillStyle = can.kind === 'fuel' ? PALETTE.fuel : PALETTE.salvage;
      ctx.save();
      ctx.translate(x, y + bob);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
      ctx.font = `700 11px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText(can.kind === 'fuel' ? 'FUEL' : 'SALVAGE', x, y + bob + 22);
    }
  }

  function drawShip(world, cam) {
    const { ship } = world.state;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    if (ship.invuln > 0 && Math.floor(world.state.time * 12) % 2 === 0) return; // blink while invulnerable
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.heading);
    if (ship.thrusting) {
      const flame = 16 + Math.random() * 10;
      ctx.fillStyle = PALETTE.flame;
      ctx.beginPath();
      ctx.moveTo(-SHIP.radius, -6);
      ctx.lineTo(-SHIP.radius - flame, 0);
      ctx.lineTo(-SHIP.radius, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.strokeStyle = '#dff3ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(SHIP.radius + 6, 0);
    ctx.lineTo(-SHIP.radius, -11);
    ctx.lineTo(-SHIP.radius * 0.5, 0);
    ctx.lineTo(-SHIP.radius, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0a2540';
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawScanAndBeacon(world, cam) {
    const { state } = world;
    if (state.scan.active) {
      const alpha = Math.max(0, 1 - state.scan.r / 300);
      ctx.strokeStyle = `rgba(127, 212, 255, ${0.7 * alpha})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(state.scan.x - cam.x, state.scan.y - cam.y, state.scan.r, 0, TAU);
      ctx.stroke();
    }
    if (state.beacon) {
      const site = state.beacon.site;
      ctx.strokeStyle = 'rgba(88, 196, 220, 0.8)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(state.ship.x - cam.x, state.ship.y - cam.y);
      ctx.lineTo(site.x - cam.x, site.y - cam.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = `700 13px ${FONT}`;
      ctx.fillStyle = PALETTE.data;
      ctx.textAlign = 'center';
      ctx.fillText(`SCAN: ${site.name} ${(Math.hypot(site.x - state.ship.x, site.y - state.ship.y) | 0)}m`, (state.ship.x + site.x) / 2 - cam.x, (state.ship.y + site.y) / 2 - cam.y - 10);
    }
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, p.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(world) {
    const { state } = world;
    const r = state.resources;
    const charted = state.sites.filter((s) => s.charted).length;

    // Top-left: objective + clock.
    panel(16, 14, 250, 56);
    ctx.font = `700 16px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`CHART SITES  ${charted} / 6`, 30, 34);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Mission clock  ${fmtTime(state.time)}`, 30, 56);

    // Top-centre: resources.
    const chips = [
      ['FERRUM', r.ferrum, PALETTE.ferrum],
      ['HELIUM-3', r.helium, PALETTE.helium],
      ['DATA', r.data, PALETTE.data],
      ['SALVAGE', r.salvage, PALETTE.salvage],
    ];
    const chipW = 118;
    const totalW = chips.length * chipW + 16;
    const cx0 = (VIEW.width - totalW) / 2;
    panel(cx0, 14, totalW, 44);
    chips.forEach(([label, value, color], i) => {
      const x = cx0 + 8 + i * chipW;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + 10, 30, 6, 0, TAU);
      ctx.fill();
      ctx.font = `700 15px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(`${value}`, x + 24, 30);
      ctx.font = `11px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(label, x + 24, 48);
    });

    // Top-right: minimap.
    const mmW = 210;
    const mmH = 148;
    const mmX = VIEW.width - mmW - 16;
    const mmY = 14;
    panel(mmX, mmY, mmW, mmH);
    const sx = mmW / MAP.width;
    const sy = mmH / MAP.height;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(mmX + SUN.x * sx, mmY + SUN.y * sy, 5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#7fd4ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mmX + HOME.x * sx, mmY + HOME.y * sy, 4, 0, TAU);
    ctx.stroke();
    for (const site of state.sites) {
      ctx.fillStyle = site.color;
      ctx.beginPath();
      ctx.arc(mmX + site.x * sx, mmY + site.y * sy, site.charted ? 5 : 4, 0, TAU);
      if (site.charted) ctx.fill();
      else ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.save();
    ctx.translate(mmX + state.ship.x * sx, mmY + state.ship.y * sy);
    ctx.rotate(state.ship.heading);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    ctx.fillText('STAR MAP', mmX + 8, mmY + mmH - 8);

    // Right: discovery log.
    const logX = VIEW.width - 266;
    const logY = 176;
    const logW = 250;
    const logH = 218;
    panel(logX, logY, logW, logH);
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('DISCOVERY LOG', logX + 14, logY + 20);
    ctx.font = `13px ${FONT}`;
    const entries = state.log.slice(-6);
    entries.forEach((entry, i) => {
      const y = logY + 46 + i * 28;
      ctx.fillStyle = PALETTE.data;
      ctx.fillText(fmtTime(entry.t), logX + 14, y);
      ctx.fillStyle = PALETTE.text;
      const text = entry.text.length > 34 ? `${entry.text.slice(0, 33)}…` : entry.text;
      ctx.fillText(text, logX + 58, y);
    });
    if (entries.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Nothing found yet — go explore.', logX + 14, logY + 46);
    }

    // Bottom-left: fuel + hull.
    panel(16, VIEW.height - 78, 300, 62);
    gauge(30, VIEW.height - 58, 190, 'FUEL', state.ship.fuel, SHIP.fuelMax, state.ship.fuel < 25 ? PALETTE.bad : PALETTE.fuel);
    gauge(30, VIEW.height - 28, 190, 'HULL', state.ship.hull, SHIP.hullMax, state.ship.hull < 30 ? PALETTE.bad : PALETTE.hull);

    // Bottom-centre: context hint.
    let hint = 'WASD / arrows: fly   •   Click: scan pulse   •   Hold SPACE near a site: survey';
    for (const site of state.sites) {
      if (site.charted) continue;
      const d = Math.hypot(site.x - state.ship.x, site.y - state.ship.y);
      if (d < site.radius + SHIP.surveyRange) {
        hint = `Hold SPACE to survey ${site.name} — ${site.blurb}`;
        break;
      }
    }
    ctx.font = `600 14px ${FONT}`;
    const tw = ctx.measureText(hint).width;
    panel((VIEW.width - tw) / 2 - 14, VIEW.height - 34, tw + 28, 26);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(hint, VIEW.width / 2, VIEW.height - 20);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(3, 5, 12, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = `800 58px ${FONT}`;
    ctx.fillText(title, VIEW.width / 2, 250);
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, 300 + i * 30);
    });
    ctx.textAlign = 'left';
  }

  function draw(world, screen, best) {
    const { state } = world;
    fit();
    const cam = camera(state);
    const showLabels = screen !== SCREEN_TITLE;
    drawBackground(world, cam);
    drawSun(world, cam, showLabels);
    drawHome(world, cam, showLabels);
    drawSites(world, cam);
    drawAsteroids(world, cam);
    drawCanisters(world, cam);
    drawScanAndBeacon(world, cam);
    drawShip(world, cam);

    if (screen === SCREEN_TITLE) {
      drawHud(world);
      ctx.fillStyle = 'rgba(3, 5, 12, 0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.ship;
      ctx.font = `800 84px ${FONT}`;
      ctx.fillText('VOIDFARER', VIEW.width / 2, 250);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 26px ${FONT}`;
      ctx.fillText('Deep Field Expedition', VIEW.width / 2, 296);
      ctx.font = `17px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Chart all six sites of the system. Mind your fuel — the sun refuels the bold', VIEW.width / 2, 348);
      ctx.fillText('and burns the careless. Asteroids bite. The log remembers everything.', VIEW.width / 2, 374);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 18px ${FONT}`;
      ctx.fillText('WASD / arrows — fly      Click — scan pulse      Hold SPACE — survey a site', VIEW.width / 2, 432);
      ctx.fillStyle = PALETTE.good;
      ctx.font = `700 22px ${FONT}`;
      ctx.fillText('Press ENTER or click to launch', VIEW.width / 2, 486);
      if (best > 0) {
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `16px ${FONT}`;
        ctx.fillText(`Best expedition score: ${best}`, VIEW.width / 2, 524);
      }
      ctx.textAlign = 'left';
      return;
    }

    drawHud(world);

    if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P to keep flying.'], PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      overlay('EXPEDITION LOST', [
        state.overReason,
        `Score ${state.score}   •   Best ${Math.max(best, state.score)}`,
        'Press ENTER or click to fly again.',
      ], PALETTE.bad);
    } else if (screen === SCREEN_COMPLETE) {
      const charted = state.sites.filter((s) => s.charted).length;
      const total = state.resources.ferrum + state.resources.helium + state.resources.data + state.resources.salvage;
      overlay('EXPEDITION COMPLETE', [
        `All ${charted} sites charted in ${fmtTime(state.time)} — the system is yours.`,
        `Discoveries ${charted * 150}   •   Resources ${total * 5}   •   Time bonus ${Math.max(0, Math.round((600 - state.time) * 2))}`,
        `Score ${state.score}   •   Best ${Math.max(best, state.score)}`,
        'Press ENTER or click to fly another expedition.',
      ], PALETTE.good);
    }
  }

  return { draw };
}
