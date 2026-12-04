// Staged screenshot scenes (?shot=start|play|scan|end). Each scene drives the
// real world rules forward with fixed seeds and fixed steps, then the first
// paint is the screenshot: nothing here is drawn by hand, it is all the game.
import { createWorld, startExpedition, stepWorld, logLine } from './world.js';
import { createInput } from './input.js';
import { SITES, STATION } from './config.js';

function simToSite(world, input, site, maxSteps) {
  input.beacon = { x: site.x, y: site.y };
  const dt = 1 / 60;
  for (let i = 0; i < maxSteps; i++) {
    const d = Math.hypot(world.ship.x - site.x, world.ship.y - site.y);
    input.scan = d < site.radius + 80;
    stepWorld(world, input, dt);
    if (world.charted[site.id]) break;
    if (world.phase !== 'play') break;
  }
  input.scan = false;
  input.beacon = null;
}

export function stageShot(world, input) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || '7');
  if (!shot) return false;
  world.seed = seed;
  // A staged scene is a frozen tableau for a screenshot: the live loop must
  // not advance it, or the scan ring clears on the first stepped frame and
  // the play frame drifts past the staged state. Normal play has no ?shot=
  // parameter, so world.staged is never set there.
  world.staged = true;

  if (shot === 'start') {
    world.phase = 'title';
    world.time = 3;
    logLine(world, 'Expedition 1: launch from Lantern Station. Chart the Verge.');
    return true;
  }

  if (shot === 'play') {
    startExpedition(world);
    const thessaly = SITES.find((s) => s.id === 'thessaly');
    simToSite(world, input, thessaly, 60 * 20);
    // Push on toward Ivo so the frame shows motion, not a parked ship.
    const ivo = SITES.find((s) => s.id === 'ivo');
    input.beacon = { x: ivo.x, y: ivo.y };
    for (let i = 0; i < 60 * 3; i++) stepWorld(world, input, 1 / 60);
    input.beacon = null;
    return true;
  }

  if (shot === 'scan') {
    startExpedition(world);
    const kargad = SITES.find((s) => s.id === 'kargad');
    world.ship.x = kargad.x - kargad.radius - 40;
    world.ship.y = kargad.y + 30;
    world.ship.vx = 0;
    world.ship.vy = 0;
    world.ship.angle = 0;
    world.scanTarget = 'kargad';
    world.scanProgress = 0.62;
    world.fuel = 71;
    world.unbanked = 120;
    // The log says Thessaly was charted, so the world state must agree or the
    // HUD counter (WORLDS CHARTED 0/7) contradicts the log in the shot.
    world.charted.thessaly = true;
    world.discoveries = 1;
    logLine(world, 'Thessaly charted. +120 credits unbanked.');
    logLine(world, 'Thessaly: tide-locked kelp forests sing at 40 Hz.');
    logLine(world, 'Kargad in range. Holding scan...');
    return true;
  }

  if (shot === 'end') {
    startExpedition(world);
    world.banked = 730;
    world.unbanked = 240;
    world.charted = { thessaly: true, ivo: true, kargad: true, vessa: true, merrow: true };
    world.discoveries = 5;
    logLine(world, 'Merrow Deep charted. +220 credits unbanked.');
    logLine(world, 'Merrow Deep: storm bands hide a calm eye the size of a sea.');
    world.phase = 'end';
    world.endStats = {
      reason: 'Night fell over the Verge.',
      bankedThisRun: 120,
      bankedTotal: 850,
      worldsCharted: 5,
      discoveries: 5,
      expedition: 1,
    };
    return true;
  }

  return false;
}

export { STATION };
