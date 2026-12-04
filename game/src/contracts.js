// Mission contracts: a second decision layer on top of the route.
// Lantern Station posts three contracts per expedition; completing one pays
// a bonus on top of the charting credits. Contracts are per-expedition:
// whatever is still open when the expedition ends is failed, so a contract
// is a bet on what this run can do, not a grind across runs. The deal is
// seeded (seed + expedition), so a staged scene always shows the same three.
// v3: the pool grew from 6 to 10 with cross-sector bets — charting Hollow
// Reach, banking big, jumping twice, or making a Reach world the first
// chart of the run.
import { makeRng } from './random.js';
import { SITES } from './config.js';

const siteById = (id) => SITES.find((s) => s.id === id);
const reachCharted = (w) =>
  Object.keys(w.charted).filter((id) => siteById(id)?.sector === 'reach').length;

export const CONTRACT_POOL = [
  {
    id: 'pair-kargad-vessa',
    short: 'Chart Kargad + Vessa',
    reward: 150,
    done: (w) => !!w.charted.kargad && !!w.charted.vessa,
    failed: () => false,
    progress: (w) => ((w.charted.kargad ? 1 : 0) + (w.charted.vessa ? 1 : 0)) + '/2',
  },
  {
    id: 'bank-500',
    short: 'Bank 500 CR this expedition',
    reward: 120,
    done: (w) => w.dockedBanked >= 500,
    failed: () => false,
    progress: (w) => Math.min(w.dockedBanked, 500) + '/500',
  },
  {
    id: 'choir-first',
    short: 'Scan The Choir first',
    reward: 200,
    done: (w) => w.firstChartId === 'choir',
    failed: (w) => !!w.firstChartId && w.firstChartId !== 'choir',
    progress: (w) => (w.firstChartId === 'choir' ? '1/1' : '0/1'),
  },
  {
    id: 'harvest-60',
    short: 'Harvest 60 ice from comets',
    reward: 100,
    done: (w) => w.iceHarvested >= 60,
    failed: () => false,
    progress: (w) => Math.min(w.iceHarvested, 60) + '/60',
  },
  {
    id: 'flare-shelter',
    short: 'Shelter through a flare',
    reward: 120,
    done: (w) => w.flareSheltered,
    failed: () => false,
    progress: (w) => (w.flareSheltered ? '1/1' : '0/1'),
  },
  {
    id: 'chart-5',
    short: 'Chart 5 worlds',
    reward: 180,
    done: (w) => Object.keys(w.charted).length >= 5,
    failed: () => false,
    progress: (w) => Math.min(Object.keys(w.charted).length, 5) + '/5',
  },
  // --- Hollow Reach bets (v3) ---
  {
    id: 'reach-2',
    short: 'Chart 2 Reach worlds',
    reward: 220,
    done: (w) => reachCharted(w) >= 2,
    failed: () => false,
    progress: (w) => Math.min(reachCharted(w), 2) + '/2',
  },
  {
    id: 'bank-800',
    short: 'Bank 800 CR this expedition',
    reward: 200,
    done: (w) => w.dockedBanked >= 800,
    failed: () => false,
    progress: (w) => Math.min(w.dockedBanked, 800) + '/800',
  },
  {
    id: 'jump-twice',
    short: 'Jump between sectors twice',
    reward: 150,
    done: (w) => (w.jumps || 0) >= 2,
    failed: () => false,
    progress: (w) => Math.min(w.jumps || 0, 2) + '/2',
  },
  {
    id: 'reach-first',
    short: 'Chart a Reach world first',
    reward: 220,
    done: (w) => siteById(w.firstChartId)?.sector === 'reach',
    failed: (w) => !!w.firstChartId && siteById(w.firstChartId)?.sector !== 'reach',
    progress: (w) => (siteById(w.firstChartId)?.sector === 'reach' ? '1/1' : '0/1'),
  },
];

// Deal three distinct contracts for this expedition. The pool entry's
// predicates stay on the pool; the dealt copy only carries status.
export function dealContracts(world) {
  const rng = makeRng(world.seed + world.expedition * 7919);
  const pool = [...CONTRACT_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, 3).map((c) => ({ id: c.id, short: c.short, reward: c.reward, done: false, failed: false }));
}

// Evaluate every open contract. Call after charting, docking, harvest, and
// whenever the flare shelter state changes; the predicates are cheap and
// idempotent, so calling it often is safe. A completed contract pays its
// bonus into unbanked immediately, like a chart reward.
export function checkContracts(world) {
  for (const c of world.contracts) {
    if (c.done || c.failed) continue;
    const def = CONTRACT_POOL.find((p) => p.id === c.id);
    if (!def) continue;
    if (def.done(world)) {
      c.done = true;
      world.unbanked += c.reward;
      world.contractsDoneThisRun += 1;
      world.contractBonusThisRun += c.reward;
      world.log.push({ text: 'Contract complete: ' + c.short + '. +' + c.reward + ' CR.', t: world.time });
      if (world.log.length > 40) world.log.shift();
      world.events.push({ kind: 'contract' });
    } else if (def.failed(world)) {
      c.failed = true;
      world.log.push({ text: 'Contract failed: ' + c.short + '.', t: world.time });
      if (world.log.length > 40) world.log.shift();
    }
  }
}

// At the end of an expedition, whatever is still open is failed.
export function failOpenContracts(world) {
  for (const c of world.contracts) {
    if (!c.done && !c.failed) c.failed = true;
  }
}
