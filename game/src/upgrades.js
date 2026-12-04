// Persistent ship upgrades: banked credits buy permanent improvements
// between expeditions. Upgrades live on the world and are never reset by
// startExpedition; their effects are folded into the world's effective
// stats by applyUpgrades, which runs at world creation and at the start of
// every expedition (after any purchase on the summary screen).
import { TUNING } from './config.js';

export const UPGRADE_TRACKS = [
  { key: 'engine', name: 'ENGINE', desc: '+15% thrust, −10% fuel burn', costs: [200, 400, 700] },
  { key: 'scanner', name: 'SCANNER', desc: '−20% scan time, +40 scan range', costs: [200, 400, 700] },
  { key: 'tank', name: 'TANK', desc: '+40 fuel capacity', costs: [150, 300, 500] },
];

export const TIER_NAMES = ['Stock', 'Mk I', 'Mk II', 'Mk III'];

// Cost of the next tier, or null when the track is maxed out.
export function nextCost(world, key) {
  const track = UPGRADE_TRACKS.find((t) => t.key === key);
  const tier = world.upgrades[key];
  if (tier >= track.costs.length) return null;
  return track.costs[tier];
}

// Buy the next tier with banked credits. Returns false when maxed or when
// the bank cannot cover it; the caller renders affordability in the shop.
export function buyUpgrade(world, key) {
  const cost = nextCost(world, key);
  if (cost === null || world.banked < cost) return false;
  world.banked -= cost;
  world.upgrades[key] += 1;
  const track = UPGRADE_TRACKS.find((t) => t.key === key);
  world.log.push({ text: 'Upgrade bought: ' + track.name + ' ' + TIER_NAMES[world.upgrades[key]] + ' for ' + cost + ' CR.', t: world.time });
  if (world.log.length > 40) world.log.shift();
  world.events.push({ kind: 'buy' });
  applyUpgrades(world);
  return true;
}

// Fold the owned tiers into the world's effective stats. Every consumer in
// world.js reads the world.* fields, never TUNING, for these five.
export function applyUpgrades(world) {
  const u = world.upgrades;
  world.fuelMax = TUNING.fuelMax + 40 * u.tank;
  world.hullMax = TUNING.hullMax;
  world.thrustAccel = TUNING.thrustAccel * (1 + 0.15 * u.engine);
  world.fuelBurnThrust = TUNING.fuelBurnThrust * (1 - 0.10 * u.engine);
  world.scanSeconds = TUNING.scanSeconds * (1 - 0.20 * u.scanner);
  world.scanRangeExtra = TUNING.scanRangeExtra + 40 * u.scanner;
}
