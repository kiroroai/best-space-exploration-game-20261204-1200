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
    const thessaly = SITES.find((s) => s.id === 'thessaly');
    simToSite(world, input, thessaly, 60 * 20);
    // Restage the cover mid-route: fly to a waypoint between Thessaly and
    // Kargad so three worlds (Thessaly, Ivo, Kargad) sit inside the 1280x720
    // view at once (cold review fix #1). The waypoint sits at y=620, not
    // 666: with the camera at y=260, Kargad's disc top (screen 68) clears
    // the 64px top bar and its label lines (192/210) sit above the
    // discovery-log panel (now at y=240), instead of behind it.
    const waypoint = { x: 1100, y: 620 };
    input.beacon = { x: waypoint.x, y: waypoint.y };
    for (let i = 0; i < 60 * 8; i++) {
      stepWorld(world, input, 1 / 60);
      if (Math.hypot(world.ship.x - waypoint.x, world.ship.y - waypoint.y) < 40) break;
      if (world.phase !== 'play') break;
    }
    // Snap to the exact framing point: the camera must sit in the window
    // that holds Kargad's atmosphere top clear of the top bar and its label
    // clear of the log panel, while Ivo's disc stays in frame (its label
    // clamps above the disc when the below position would run off the
    // bottom). The trail is extended to the snapped position so the flown
    // route stays continuous.
    world.ship.x = 1100;
    world.ship.y = 620;
    world.trail.push({ x: 1100, y: 620 });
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
    // Clock: two worlds charted takes minutes of the 360s window, so the
    // staged clock reads 5:10, not a fresh 6:00 (cold review fix #3).
    world.clock = 310;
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
    // One canonical Expedition 1 across all four shots: fresh ship (0/0/0),
    // the true seeded contract deal, and numbers that reconcile (cold review
    // fixes #2 and #4). Five worlds charted pay 120+140+180+160+220 = 820
    // CR; the Chart-5 contract pays +180, so 1,000 CR banked this run and
    // 1,000 total — nothing pre-banked on Expedition 1. The other two
    // contracts of the deal failed (no ice harvested, no flare sheltered).
    // The shop therefore shows all three tier-1 buys affordable at 1,000.
    world.banked = 1000;
    world.unbanked = 0;
    world.charted = { thessaly: true, ivo: true, kargad: true, vessa: true, merrow: true };
    world.discoveries = 5;
    world.contracts = [
      { id: 'chart-5', short: 'Chart 5 worlds in one expedition', reward: 180, done: true, failed: false },
      { id: 'harvest-60', short: 'Harvest 60 ice from comets', reward: 100, done: false, failed: true },
      { id: 'flare-shelter', short: 'Shelter through a flare', reward: 120, done: false, failed: true },
    ];
    world.contractsDoneThisRun = 1;
    world.contractBonusThisRun = 180;
    // Clock: "Night fell over the Verge" requires 0:00, not 6:00.
    world.clock = 0;
    world.fuel = world.fuelMax;
    logLine(world, 'Merrow Deep charted. +220 credits unbanked.');
    logLine(world, 'Merrow Deep: storm bands hide a calm eye the size of a sea.');
    logLine(world, 'Contract complete: Chart 5 worlds in one expedition. +180 CR.');
    world.phase = 'end';
    world.endStats = {
      reason: 'Night fell over the Verge.',
      bankedThisRun: 1000,
      bankedTotal: 1000,
      worldsCharted: 5,
      discoveries: 5,
      contractsDone: 1,
      contractBonus: 180,
      expedition: 1,
    };
    return true;
  }

  return false;
}

export { STATION };
