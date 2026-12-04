// FARLIGHT SURVEY world state and stepping. Pure logic, no DOM, so node can
// import it for play-tests. All randomness comes from the seeded RNG.
import { TUNING, SITES, STATION, COMET_FIELD, ASTEROID_BELT, WORLD_W, WORLD_H, SECTOR_BOUNDARY, REACH_BELT, REACH_COMET_FIELD } from './config.js';
import { makeRng, range } from './random.js';
import { dealContracts, checkContracts, failOpenContracts } from './contracts.js';
import { applyUpgrades } from './upgrades.js';
import { tryJump } from './gates.js';

export function createWorld(seed) {
  const rng = makeRng(seed);
  // Stars: 260 in the Verge (x 0–2400, the exact v2 draws) then 260 in
  // Hollow Reach, so the Verge sky is unchanged and the Reach is as dense.
  const stars = [];
  for (let i = 0; i < 260; i++) {
    stars.push({ x: rng() * SECTOR_BOUNDARY, y: rng() * WORLD_H, r: range(rng, 0.6, 2.2), tw: range(rng, 0, Math.PI * 2) });
  }
  for (let i = 0; i < 260; i++) {
    stars.push({ x: SECTOR_BOUNDARY + rng() * SECTOR_BOUNDARY, y: rng() * WORLD_H, r: range(rng, 0.6, 2.2), tw: range(rng, 0, Math.PI * 2) });
  }
  const wisps = [];
  for (let i = 0; i < 9; i++) {
    wisps.push({ x: rng() * SECTOR_BOUNDARY, y: rng() * WORLD_H, r: range(rng, 180, 420), teal: rng() > 0.4 });
  }
  for (let i = 0; i < 9; i++) {
    wisps.push({ x: SECTOR_BOUNDARY + rng() * SECTOR_BOUNDARY, y: rng() * WORLD_H, r: range(rng, 180, 420), teal: rng() > 0.4 });
  }
  // Asteroids: 13 in the Verge belt (the v2 first-13 draws) then 13 in the
  // Reach belt, same annulus shape around the Reach star.
  const asteroids = [];
  for (let i = 0; i < 13; i++) {
    const a = rng() * Math.PI * 2;
    const rr = ASTEROID_BELT.radius + range(rng, -ASTEROID_BELT.width, ASTEROID_BELT.width);
    asteroids.push({
      x: ASTEROID_BELT.x + Math.cos(a) * rr,
      y: ASTEROID_BELT.y + Math.sin(a) * rr,
      r: range(rng, 7, 18),
      vx: range(rng, -9, 9), vy: range(rng, -9, 9),
      rot: rng() * Math.PI * 2, vr: range(rng, -0.4, 0.4),
    });
  }
  for (let i = 0; i < 13; i++) {
    const a = rng() * Math.PI * 2;
    const rr = REACH_BELT.radius + range(rng, -REACH_BELT.width, REACH_BELT.width);
    asteroids.push({
      x: REACH_BELT.x + Math.cos(a) * rr,
      y: REACH_BELT.y + Math.sin(a) * rr,
      r: range(rng, 7, 18),
      vx: range(rng, -9, 9), vy: range(rng, -9, 9),
      rot: rng() * Math.PI * 2, vr: range(rng, -0.4, 0.4),
    });
  }
  // Comets: 7 in the Verge field (the v2 draws) then 5 in the Reach field.
  // Each comet carries its home field (cx, cy, cr) so it bounces inside it.
  const comets = [];
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2;
    const rr = range(rng, 40, COMET_FIELD.radius);
    comets.push({
      x: COMET_FIELD.x + Math.cos(a) * rr,
      y: COMET_FIELD.y + Math.sin(a) * rr,
      cx: COMET_FIELD.x, cy: COMET_FIELD.y, cr: COMET_FIELD.radius,
      r: range(rng, 6, 10),
      vx: range(rng, -14, 14), vy: range(rng, -14, 14),
      alive: true,
    });
  }
  for (let i = 0; i < 5; i++) {
    const a = rng() * Math.PI * 2;
    const rr = range(rng, 40, REACH_COMET_FIELD.radius);
    comets.push({
      x: REACH_COMET_FIELD.x + Math.cos(a) * rr,
      y: REACH_COMET_FIELD.y + Math.sin(a) * rr,
      cx: REACH_COMET_FIELD.x, cy: REACH_COMET_FIELD.y, cr: REACH_COMET_FIELD.radius,
      r: range(rng, 6, 10),
      vx: range(rng, -14, 14), vy: range(rng, -14, 14),
      alive: true,
    });
  }
  const world = {
    seed,
    time: 0,
    expedition: 1,
    clock: TUNING.lightWindow,
    phase: 'title', // title | play | end
    ship: { x: STATION.x + 40, y: STATION.y + 60, vx: 0, vy: 0, angle: -0.6, thrusting: false },
    fuel: TUNING.fuelMax,
    hull: TUNING.hullMax,
    banked: 0,
    unbanked: 0,
    charted: {}, // site id -> true
    discoveries: 0,
    log: [],
    scanTarget: null,
    scanProgress: 0,
    docked: false,
    flare: { timer: TUNING.flarePeriod, state: 'calm', t: 0 }, // calm | warn | flare
    flareWarned: false,
    cometFieldRevealed: false,
    reachCometFieldRevealed: false,
    currentLane: false,
    flareIncoming: false,
    invuln: 0,
    // v3: jump-gate state. jumps counts sector crossings this expedition;
    // mawLane halves the cost of the jump home once The Maw is charted.
    jumps: 0,
    mawLane: false,
    jumpCooldown: 0,
    jumpDeniedShown: false,
    trail: [],
    stars, wisps, asteroids, comets,
    events: [], // {kind} consumed by main.js for sound
    endStats: null,
    // v2: mission contracts (re-dealt per expedition) and ship upgrades
    // (persist across expeditions, bought with banked credits).
    upgrades: { engine: 0, scanner: 0, tank: 0 },
    contracts: [],
    contractsDoneThisRun: 0,
    contractBonusThisRun: 0,
    dockedBanked: 0, // credits banked by docking this expedition
    iceHarvested: 0,
    firstChartId: null,
    flareSheltered: false,
  };
  // Effective stats come from the owned upgrade tiers; at tier 0 they equal
  // TUNING exactly, so v1 play is unchanged.
  applyUpgrades(world);
  world.fuel = world.fuelMax;
  world.hull = world.hullMax;
  return world;
}

export function logLine(world, text) {
  world.log.push({ text, t: world.time });
  if (world.log.length > 40) world.log.shift();
}

export function startExpedition(world) {
  world.phase = 'play';
  world.clock = TUNING.lightWindow;
  world.ship.x = STATION.x + 40;
  world.ship.y = STATION.y + 60;
  world.ship.vx = 0;
  world.ship.vy = 0;
  world.ship.angle = -0.6;
  // Upgrades persist across expeditions; re-fold them in case a purchase
  // was made on the summary screen since the last expedition.
  applyUpgrades(world);
  world.fuel = world.fuelMax;
  world.hull = TUNING.hullMax;
  world.unbanked = 0;
  world.charted = {};
  world.scanTarget = null;
  world.scanProgress = 0;
  world.docked = false;
  world.flare = { timer: TUNING.flarePeriod, state: 'calm', t: 0 };
  world.flareWarned = false;
  world.cometFieldRevealed = false;
  world.reachCometFieldRevealed = false;
  world.currentLane = false;
  world.flareIncoming = false;
  world.jumps = 0;
  world.mawLane = false;
  world.jumpCooldown = 0;
  world.jumpDeniedShown = false;
  world.log = [];
  // Fresh contracts for this expedition; the per-run trackers reset with them.
  world.contracts = dealContracts(world);
  world.contractsDoneThisRun = 0;
  world.contractBonusThisRun = 0;
  world.dockedBanked = 0;
  world.iceHarvested = 0;
  world.firstChartId = null;
  world.flareSheltered = false;
  logLine(world, 'Expedition ' + world.expedition + ': launch from Lantern Station. Chart the Verge and Hollow Reach.');
  logLine(world, 'Lantern Station posted 3 contracts.');
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearestSite(world, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of SITES) {
    const d = dist(world.ship.x, world.ship.y, s.x, s.y) - s.radius;
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

function applyDiscovery(world, site) {
  world.discoveries++;
  logLine(world, site.discovery);
  if (site.id === 'vessa') {
    world.cometFieldRevealed = true;
    logLine(world, 'Comet field marked on the chart. Harvest ice for fuel.');
  }
  if (site.id === 'choir') {
    world.currentLane = true;
    logLine(world, 'Current lane open: fast route to Hollow Star.');
  }
  if (site.id === 'kargad') {
    world.flareIncoming = true;
    world.flare.timer = Math.min(world.flare.timer, 12);
    logLine(world, 'Kargad warns: a flare is coming. Shelter in a planet shadow.');
  }
  // v3: Reach discoveries. Sable reveals the second comet field; the
  // Halcyon wreck still holds fuel; The Maw opens a cheap lane home.
  if (site.id === 'sable') {
    world.reachCometFieldRevealed = true;
    logLine(world, 'Second comet field marked on the chart. Harvest ice for fuel.');
  }
  if (site.id === 'halcyon') {
    world.fuel = Math.min(world.fuelMax, world.fuel + 25);
    logLine(world, 'Salvaged 25 fuel from the Halcyon.');
  }
  if (site.id === 'maw') {
    world.mawLane = true;
    logLine(world, 'Maw lane open: the jump home now costs 12 fuel.');
  }
}

function sheltered(world) {
  for (const s of SITES) {
    if (dist(world.ship.x, world.ship.y, s.x, s.y) < s.radius + 60) return true;
  }
  return dist(world.ship.x, world.ship.y, STATION.x, STATION.y) < 160;
}

function endExpedition(world, reason) {
  world.phase = 'end';
  // Whatever contracts are still open when the expedition ends are failed;
  // a contract is a bet on this run, not a grind across runs.
  failOpenContracts(world);
  let kept = world.unbanked;
  if (TUNING.nightHalve && !world.docked) kept = Math.floor(world.unbanked / 2);
  world.banked += kept;
  const chartedCount = Object.keys(world.charted).length;
  // Per-sector counts (cold review fix #8): the summary splits the chart
  // total by system so the second system is proven used, not just counted.
  const sectorCount = (sector) =>
    Object.keys(world.charted).filter((id) => SITES.find((s) => s.id === id)?.sector === sector).length;
  world.endStats = {
    reason,
    bankedThisRun: kept,
    bankedTotal: world.banked,
    worldsCharted: chartedCount,
    worldsVerge: sectorCount('verge'),
    worldsReach: sectorCount('reach'),
    discoveries: world.discoveries,
    contractsDone: world.contractsDoneThisRun,
    contractBonus: world.contractBonusThisRun,
    jumps: world.jumps,
    expedition: world.expedition,
  };
  world.unbanked = 0;
  world.events.push({ kind: 'end' });
}

export function nextExpedition(world) {
  world.expedition++;
  startExpedition(world);
}

// Steer the ship toward a world point. Used by the click autopilot and by shots.
export function autopilotSteer(world, tx, ty, dt) {
  const ship = world.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 26) { ship.vx *= 0.94; ship.vy *= 0.94; return false; }
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  ship.angle += Math.max(-TUNING.turnRate * dt, Math.min(TUNING.turnRate * dt, diff));
  if (Math.abs(diff) < 0.5 && world.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * world.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * world.thrustAccel * dt;
    ship.thrusting = true;
    world.fuel = Math.max(0, world.fuel - world.fuelBurnThrust * dt);
  }
  return true;
}

export function stepWorld(world, input, dt) {
  world.time += dt;
  const ship = world.ship;
  ship.thrusting = false;
  if (world.invuln > 0) world.invuln -= dt;
  if (world.jumpCooldown > 0) world.jumpCooldown -= dt;

  // Flare cycle.
  const fl = world.flare;
  if (fl.state === 'calm') {
    fl.timer -= dt;
    if (fl.timer <= TUNING.flareWarnSeconds && !world.flareWarned) {
      world.flareWarned = true;
      world.events.push({ kind: 'flareWarn' });
      logLine(world, 'Solar flare in 5 seconds. Find a planet shadow.');
    }
    if (fl.timer <= 0) { fl.state = 'flare'; fl.t = TUNING.flareSeconds; world.events.push({ kind: 'flareStart' }); }
  } else if (fl.state === 'flare') {
    fl.t -= dt;
    // Riding the flare out in a planet shadow completes the shelter contract;
    // open space drains fuel instead.
    if (sheltered(world)) {
      world.flareSheltered = true;
      checkContracts(world);
    } else if (world.fuel > 0) {
      world.fuel = Math.max(0, world.fuel - TUNING.flareFuelDrain * dt);
    }
    if (fl.t <= 0) {
      fl.state = 'calm';
      fl.timer = TUNING.flarePeriod;
      world.flareWarned = false;
      logLine(world, 'Flare passed. The light holds a little longer.');
    }
  }

  // Steering: manual keys, else autopilot toward the click beacon.
  let manual = false;
  if (input.up || input.down || input.left || input.right) manual = true;
  if (manual) {
    input.beacon = null;
    if (input.left) ship.angle -= TUNING.turnRate * dt;
    if (input.right) ship.angle += TUNING.turnRate * dt;
    if (input.up && world.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * world.thrustAccel * dt;
      ship.vy += Math.sin(ship.angle) * world.thrustAccel * dt;
      ship.thrusting = true;
      world.fuel = Math.max(0, world.fuel - world.fuelBurnThrust * dt);
    }
    if (input.down && world.fuel > 0) {
      ship.vx -= Math.cos(ship.angle) * world.thrustAccel * dt * 0.6;
      ship.vy -= Math.sin(ship.angle) * world.thrustAccel * dt * 0.6;
      ship.thrusting = true;
      world.fuel = Math.max(0, world.fuel - world.fuelBurnThrust * dt * 0.6);
    }
  } else if (input.beacon) {
    autopilotSteer(world, input.beacon.x, input.beacon.y, dt);
  }

  // Drift and drag.
  ship.vx *= (1 - TUNING.drag * dt);
  ship.vy *= (1 - TUNING.drag * dt);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > TUNING.maxSpeed) {
    ship.vx = (ship.vx / speed) * TUNING.maxSpeed;
    ship.vy = (ship.vy / speed) * TUNING.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(20, Math.min(WORLD_W - 20, ship.x));
  ship.y = Math.max(20, Math.min(WORLD_H - 20, ship.y));

  // Trail for the amber wake.
  world.trail.push({ x: ship.x, y: ship.y });
  if (world.trail.length > 42) world.trail.shift();

  // Jump gate (v3): proximity to a gate, off cooldown, fuel >= cost.
  // A jump re-places the ship past the other gate; the autopilot beacon
  // survives unless it aimed at the gate itself (see gates.js).
  tryJump(world, input);

  // Asteroids drift and hit.
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vr * dt;
    if (a.x < 0) a.x += WORLD_W;
    if (a.x > WORLD_W) a.x -= WORLD_W;
    if (a.y < 0) a.y += WORLD_H;
    if (a.y > WORLD_H) a.y -= WORLD_H;
    if (world.invuln <= 0 && dist(ship.x, ship.y, a.x, a.y) < a.r + 10) {
      world.hull = Math.max(0, world.hull - TUNING.asteroidDamage);
      world.invuln = 1.2;
      ship.vx = -ship.vx * 0.5 + (ship.x - a.x) * 0.4;
      ship.vy = -ship.vy * 0.5 + (ship.y - a.y) * 0.4;
      world.events.push({ kind: 'hit' });
      logLine(world, 'Hull hit in the belt. Hull ' + Math.round(world.hull) + '.');
    }
  }

  // Comets: harvest ice for fuel. Each comet bounces inside its home field.
  for (const c of world.comets) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (c.x < c.cx - c.cr - 40) c.vx = Math.abs(c.vx);
    if (c.x > c.cx + c.cr + 40) c.vx = -Math.abs(c.vx);
    if (c.y < c.cy - c.cr - 40) c.vy = Math.abs(c.vy);
    if (c.y > c.cy + c.cr + 40) c.vy = -Math.abs(c.vy);
    if (c.alive && dist(ship.x, ship.y, c.x, c.y) < c.r + 14) {
      c.alive = false;
      world.fuel = Math.min(world.fuelMax, world.fuel + TUNING.cometFuel);
      world.iceHarvested += TUNING.cometFuel;
      world.events.push({ kind: 'harvest' });
      logLine(world, 'Comet ice harvested. Fuel +' + TUNING.cometFuel + '.');
      checkContracts(world);
    }
  }

  // Scanning.
  const target = nearestSite(world, world.scanRangeExtra + 120);
  if (input.scan && target && !world.charted[target.id]) {
    if (world.scanTarget !== target.id) {
      world.scanTarget = target.id;
      world.scanProgress = 0;
      world.events.push({ kind: 'scanStart' });
    }
    world.scanProgress += dt / world.scanSeconds;
    world.fuel = Math.max(0, world.fuel - TUNING.fuelBurnScan * dt);
    if (world.scanProgress >= 1) {
      world.charted[target.id] = true;
      world.unbanked += target.reward;
      if (!world.firstChartId) world.firstChartId = target.id;
      world.scanTarget = null;
      world.scanProgress = 0;
      world.events.push({ kind: 'charted', site: target });
      logLine(world, target.name + ' charted. +' + target.reward + ' credits unbanked.');
      applyDiscovery(world, target);
      checkContracts(world);
    }
  } else {
    world.scanTarget = null;
    world.scanProgress = 0;
  }

  // Docking at Lantern Station banks credits and refuels.
  const dStation = dist(ship.x, ship.y, STATION.x, STATION.y);
  const spd = Math.hypot(ship.vx, ship.vy);
  if (dStation < TUNING.dockRange && spd < TUNING.dockSpeed) {
    if (!world.docked) {
      world.docked = true;
      if (world.unbanked > 0) {
        world.banked += world.unbanked;
        world.dockedBanked += world.unbanked;
        logLine(world, 'Docked at Lantern Station. Banked ' + world.unbanked + ' credits.');
        world.unbanked = 0;
        checkContracts(world);
      } else {
        logLine(world, 'Docked at Lantern Station. Tanks refilled.');
      }
      world.fuel = world.fuelMax;
      world.hull = Math.min(TUNING.hullMax, world.hull + 20);
      world.events.push({ kind: 'dock' });
    }
  } else if (dStation > TUNING.dockRange + 40) {
    world.docked = false;
  }

  // Light window.
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    endExpedition(world, 'Night fell over the Verge.');
    return;
  }
  if (world.hull <= 0) {
    endExpedition(world, 'Hull breached. The Kestrel limped home.');
  }
}
