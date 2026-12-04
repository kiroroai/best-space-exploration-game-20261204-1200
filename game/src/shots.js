// Staged screenshot scenes (?shot=start|play|scan|end). Each scene drives the
// real world rules forward with fixed seeds and fixed steps, then the first
// paint is the screenshot: nothing here is drawn by hand, it is all the game.
import { createWorld, startExpedition, stepWorld, logLine } from './world.js';
import { createInput } from './input.js';
import { applyUpgrades } from './upgrades.js';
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
    // Park the ship just above Lantern Station so the camera (0, 340) holds
    // Thessaly fully in frame behind the title instead of slicing it off
    // the top edge (cold review fix #8); the ship stays left of the title
    // text at screen (340, 360).
    world.ship.x = 340;
    world.ship.y = 700;
    logLine(world, 'Expedition 1: launch from Lantern Station. Chart the Verge.');
    return true;
  }

  if (shot === 'play') {
    startExpedition(world);
    // Mid-campaign loadout: one expedition's earnings already bought engine
    // and scanner tier 1, so the cover shows the persistent upgrade layer
    // (SHIP line) and the contracts panel together with the route.
    world.upgrades = { engine: 1, scanner: 1, tank: 0 };
    applyUpgrades(world);
    const thessaly = SITES.find((s) => s.id === 'thessaly');
    simToSite(world, input, thessaly, 60 * 20);
    // Restage the cover mid-route: fly to a waypoint between Thessaly and
    // Kargad so three worlds (Thessaly, Ivo, Kargad) sit inside the 1280x720
    // view at once (cold review fix #1). The ship arrives with velocity
    // toward Kargad, so the trail still reads as a flown route.
    const waypoint = { x: 1100, y: 666 };
    input.beacon = { x: waypoint.x, y: waypoint.y };
    for (let i = 0; i < 60 * 8; i++) {
      stepWorld(world, input, 1 / 60);
      if (Math.hypot(world.ship.x - waypoint.x, world.ship.y - waypoint.y) < 40) break;
      if (world.phase !== 'play') break;
    }
    // Snap to the exact framing point: the camera must sit in the narrow
    // window that holds Kargad's atmosphere top and Ivo's reward line both
    // inside the frame. The trail is extended to the snapped position so
    // the flown route stays continuous.
    world.ship.x = 1100;
    world.ship.y = 666;
    world.trail.push({ x: 1100, y: 666 });
    // Point the beacon at Kargad (the next destination) and raise the flare
    // warning so the banner forces the choice in the cover frame.
    const kargad = SITES.find((s) => s.id === 'kargad');
    input.beacon = { x: kargad.x, y: kargad.y };
    world.beacon = { x: kargad.x, y: kargad.y };
    world.flare.timer = 4;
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
    world.unbanked = 280;
    // The log says Thessaly was charted, so the world state must agree or the
    // HUD counter (WORLDS CHARTED 0/7) contradicts the log in the shot.
    world.charted.thessaly = true;
    world.discoveries = 2;
    // Vessa was charted too: its discovery reveals the comet field, so the
    // scan frame's log shows a discovery that changes the next move (cold
    // review fix #5). The comet-field ring itself sits just below this
    // frame, so the evidence is the log chain, not the ring.
    world.charted.vessa = true;
    world.cometFieldRevealed = true;
    logLine(world, 'Thessaly charted. +120 credits unbanked.');
    logLine(world, 'Thessaly: tide-locked kelp forests sing at 40 Hz.');
    logLine(world, 'Vessa charted. +160 credits unbanked.');
    logLine(world, 'Vessa: dune glass points to a rich comet field north-east.');
    logLine(world, 'Comet field marked on the chart. Harvest ice for fuel.');
    logLine(world, 'Kargad in range. Holding scan...');
    return true;
  }

  if (shot === 'end') {
    startExpedition(world);
    // Mid-campaign loadout for the summary shop: engine Mk I and tank Mk I
    // owned, 850 banked, so the shop shows affordable next tiers (engine
    // Mk II 400, scanner Mk I 200, tank Mk II 300) instead of greyed rows.
    world.upgrades = { engine: 1, scanner: 0, tank: 1 };
    applyUpgrades(world);
    // HUD and summary must agree (cold review fix #2): banked total 850,
    // nothing unbanked, matching endStats below (270 banked this run: 120
    // charting + 150 contract bonus). One contract completed this run
    // (Chart Kargad + Vessa — both are charted), two failed.
    world.banked = 850;
    world.unbanked = 0;
    world.charted = { thessaly: true, ivo: true, kargad: true, vessa: true, merrow: true };
    world.discoveries = 5;
    world.contracts = [
      { id: 'pair-kargad-vessa', short: 'Chart Kargad + Vessa', reward: 150, done: true, failed: false },
      { id: 'bank-500', short: 'Bank 500 CR this expedition', reward: 120, done: false, failed: true },
      { id: 'choir-first', short: 'Scan The Choir first', reward: 200, done: false, failed: true },
    ];
    world.contractsDoneThisRun = 1;
    world.contractBonusThisRun = 150;
    logLine(world, 'Merrow Deep charted. +220 credits unbanked.');
    logLine(world, 'Merrow Deep: storm bands hide a calm eye the size of a sea.');
    logLine(world, 'Contract complete: Chart Kargad + Vessa. +150 CR.');
    world.phase = 'end';
    world.endStats = {
      reason: 'Night fell over the Verge.',
      bankedThisRun: 270,
      bankedTotal: 850,
      worldsCharted: 5,
      discoveries: 5,
      contractsDone: 1,
      contractBonus: 150,
      expedition: 1,
    };
    return true;
  }

  return false;
}

export { STATION };
