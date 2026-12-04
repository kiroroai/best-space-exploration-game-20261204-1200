// FARLIGHT SURVEY — jump gates (v3).
// One-line reason: a second star system is only worth charting if getting
// there is a decision, so the gate charges fuel and the Maw lane halves the
// trip home. The gap stays traversable by thrust (about 55 fuel, 10 s), so
// the gate is a shortcut, not a wall.

import { GATE_A, GATE_B, SECTOR_BOUNDARY, TUNING } from './config.js';
import { checkContracts } from './contracts.js';

// Which star system a world position belongs to.
export function sectorOf(world) {
  return world.ship.x < SECTOR_BOUNDARY ? 'verge' : 'reach';
}

// Distance from the ship to the nearest gate (Infinity when out of range).
function nearestGate(world) {
  const dA = Math.hypot(world.ship.x - GATE_A.x, world.ship.y - GATE_A.y);
  const dB = Math.hypot(world.ship.x - GATE_B.x, world.ship.y - GATE_B.y);
  if (dA <= dB) return { from: GATE_A, to: GATE_B, dir: 1, dist: dA };
  return { from: GATE_B, to: GATE_A, dir: -1, dist: dB };
}

// Try a jump this frame. Returns true when a jump fired.
// Rules: within jumpRadius of a gate, off cooldown, fuel >= cost. The ship
// lands jumpPlacePast units past the other gate with an outward push so it
// cannot ping-pong. A beacon aimed at the gate itself is consumed (the
// player wanted the gate, not a destination beyond it); a beacon beyond the
// gate survives, so the ship keeps flying to its destination after the jump.
export function tryJump(world, input) {
  if (world.jumpCooldown > 0) return false;
  const gate = nearestGate(world);
  if (gate.dist > TUNING.jumpRadius) {
    world.jumpDeniedShown = false;
    return false;
  }
  const homeward = gate.from === GATE_B && world.mawLane;
  const cost = homeward ? TUNING.jumpFuelCostHome : TUNING.jumpFuelCost;
  if (world.fuel < cost) {
    if (!world.jumpDeniedShown) {
      world.jumpDeniedShown = true;
      // Log entries are {text, t} objects (see logLine in world.js).
      world.log.push({ text: `Jump gate needs ${cost} fuel. Tanks too low.`, t: world.time });
    }
    return false;
  }
  world.fuel -= cost;
  world.jumps = (world.jumps || 0) + 1;
  world.ship.x = gate.to.x + gate.dir * TUNING.jumpPlacePast;
  world.ship.y = gate.to.y;
  world.ship.vx += gate.dir * 60;
  world.jumpCooldown = TUNING.jumpCooldownSeconds;
  world.jumpDeniedShown = false;
  if (input.beacon && Math.hypot(input.beacon.x - gate.from.x, input.beacon.y - gate.from.y) < 150) {
    input.beacon = null;
    world.beacon = null;
  }
  const dest = sectorOf(world) === 'reach' ? 'Hollow Reach' : 'The Verge';
  world.log.push({ text: `Jumped to ${dest}. Fuel −${cost}.`, t: world.time });
  if (world.log.length > 40) world.log.shift();
  world.events.push({ kind: 'jump' });
  // A jump can complete the jump-twice contract; evaluate it now, not at
  // the next chart or dock, so the bonus lands the moment it is earned.
  checkContracts(world);
  return true;
}
