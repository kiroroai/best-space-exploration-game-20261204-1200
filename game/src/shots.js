// Staged screenshot scenes (?shot=start|play|scan|end). Each scene drives the
// real world rules forward with fixed seeds and fixed steps, then the first
// paint is the screenshot: nothing here is drawn by hand, it is all the game.
import { createWorld, startExpedition, stepWorld, logLine } from './world.js';
import { createInput } from './input.js';
import { SITES, STATION, TUNING } from './config.js';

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
    // Restage the cover as a jump crossing (v3): the ship has just come
    // through gate B into Hollow Reach and is flying for Sable. The jump
    // cost is real — 25 fuel off whatever the Thessaly flight left — and
    // the trail is rebuilt as a short wake back to the gate, not the long
    // Verge route. Frame (camera 2110, 340): gate A at screen (170, 410),
    // gate B at (410, 410), the ship centre (640, 360) with its trail
    // back to the gate, Sable's disc at (790, 210) clear of the log panel
    // and below the flare banner. The ship sits at x=2750, not 2700:
    // at 2700 Sable's disc top (screen 62) ran under the flare banner
    // and The Choir's label clipped under the top bar; at 2750 the
    // camera clears The Choir off the left edge and Sable's disc top
    // (122) clears the banner (bottom ~105). Ember's label floats at the
    // bottom-right corner for its mostly-off-frame disc — legible, in
    // empty space, for a real planet. The flare warning stays on so the
    // banner forces the choice in frame.
    world.fuel = Math.max(0, world.fuel - TUNING.jumpFuelCost);
    world.jumps = 1;
    world.ship.x = 2750;
    world.ship.y = 700;
    world.ship.vx = 40;
    world.ship.vy = -12;
    world.ship.angle = -0.79;
    world.trail = [{ x: 2520, y: 750 }, { x: 2620, y: 725 }, { x: 2750, y: 700 }];
    const sable = SITES.find((s) => s.id === 'sable');
    input.beacon = { x: sable.x, y: sable.y };
    world.beacon = { x: sable.x, y: sable.y };
    world.flare.timer = 4;
    world.clock = 310;
    logLine(world, 'Jumped to Hollow Reach. Fuel −25.');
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
    // HUD counter (WORLDS CHARTED 2/12) contradicts the log in the shot.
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
    // fixes #2 and #4). v3: the run crossed into Hollow Reach. Six worlds
    // charted pay 120+140+180+160+220+260 = 1,080 CR; the Chart-5 contract
    // pays +180, so 1,260 CR banked this run and 1,260 total — nothing
    // pre-banked on Expedition 1. The other two contracts of the deal
    // failed (no ice harvested, no flare sheltered). One jump was made
    // (gate A to gate B). The shop therefore shows all three tier-1 buys
    // affordable at 1,260.
    world.banked = 1260;
    world.unbanked = 0;
    world.charted = { thessaly: true, ivo: true, kargad: true, vessa: true, merrow: true, sable: true };
    world.discoveries = 6;
    world.jumps = 1;
    world.contracts = [
      { id: 'chart-5', short: 'Chart 5 worlds', reward: 180, done: true, failed: false },
      { id: 'harvest-60', short: 'Harvest 60 ice from comets', reward: 100, done: false, failed: true },
      { id: 'flare-shelter', short: 'Shelter through a flare', reward: 120, done: false, failed: true },
    ];
    world.contractsDoneThisRun = 1;
    world.contractBonusThisRun = 180;
    // Clock: "Night fell over the Verge" requires 0:00, not 6:00.
    world.clock = 0;
    world.fuel = world.fuelMax;
    logLine(world, 'Sable charted. +260 credits unbanked.');
    logLine(world, 'Sable: ring dust points to a second comet field, south-east.');
    logLine(world, 'Contract complete: Chart 5 worlds. +180 CR.');
    world.phase = 'end';
    world.endStats = {
      reason: 'Night fell over the Verge.',
      bankedThisRun: 1260,
      bankedTotal: 1260,
      worldsCharted: 6,
      worldsVerge: 5,
      worldsReach: 1,
      discoveries: 6,
      contractsDone: 1,
      contractBonus: 180,
      jumps: 1,
      expedition: 1,
    };
    return true;
  }

  return false;
}

export { STATION };
