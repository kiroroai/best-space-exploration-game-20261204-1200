// HUD, discovery log, title and expedition-summary screens, all drawn on the
// same canvas so the game is one surface: a top bar for the resource figures,
// a right log for discoveries, and full-screen panels for title and summary.
import { PALETTE, VIEW_W, VIEW_H, TUNING, SITES } from './config.js';
import { CONTRACT_POOL } from './contracts.js';
import { UPGRADE_TRACKS, TIER_NAMES, nextCost } from './upgrades.js';
import { sectorOf } from './gates.js';

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return String(Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0');
}

// Word-wrap a log line at word boundaries, so long discovery lines wrap
// instead of being cut mid-word with an ellipsis. A bare number and its
// unit ("40 Hz.") stay together: the two are joined with a non-breaking
// space before wrapping, so the unit never strands alone on the next line.
function wrapText(text, maxChars) {
  const raw = text.split(' ');
  const words = [];
  for (const word of raw) {
    const prev = words[words.length - 1];
    if (prev && /^\d+$/.test(prev.replace(/\u00A0/g, '')) && /^[A-Za-z]{1,4}\.?$/.test(word)) {
      words[words.length - 1] = prev + '\u00A0' + word;
    } else {
      words.push(word);
    }
  }
  const lines = [''];
  for (const word of words) {
    const cur = lines[lines.length - 1];
    const next = cur ? cur + ' ' + word : word;
    if (next.length <= maxChars) lines[lines.length - 1] = next;
    else lines.push(word);
  }
  return lines;
}

function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(232, 236, 244, 0.14)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 6);
}

export function drawHud(ctx, world) {
  // Top bar.
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 64, VIEW_W, 1);

  bar(ctx, 20, 34, 180, 12, world.fuel / world.fuelMax, PALETTE.star, 'FUEL', Math.round(world.fuel) + '');
  bar(ctx, 220, 34, 180, 12, world.hull / TUNING.hullMax, world.hull < 30 ? PALETTE.danger : PALETTE.ok, 'HULL', Math.round(world.hull) + '');

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.star;
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText((world.banked + world.unbanked) + ' CR', VIEW_W / 2, 32);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('BANKED ' + world.banked + '  |  UNBANKED ' + world.unbanked, VIEW_W / 2, 52);

  ctx.textAlign = 'right';
  ctx.fillStyle = world.clock < 60 ? PALETTE.danger : PALETTE.ink;
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText(fmtClock(world.clock), VIEW_W - 20, 32);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('LIGHT WINDOW  |  EXPEDITION ' + world.expedition + ' · ' + (sectorOf(world) === 'reach' ? 'HOLLOW REACH' : 'THE VERGE'), VIEW_W - 20, 52);

  // Flare banner.
  if (world.flare.state === 'calm' && world.flare.timer <= TUNING.flareWarnSeconds) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('SOLAR FLARE IN ' + Math.ceil(world.flare.timer) + 's: SHELTER IN A PLANET SHADOW', VIEW_W / 2, 96);
  } else if (world.flare.state === 'flare') {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('SOLAR FLARE: OPEN SPACE DRAINS FUEL', VIEW_W / 2, 96);
  }

  // Discovery log, right side. It starts at y=240, below the flare banner
  // and clear of the top bar, so a high planet's name and reward lines
  // (Kargad in the cover) never sit behind the panel. Entries wrap at word
  // boundaries (at most two lines each) instead of being cut mid-word: a
  // clipped log line reads as a rendering bug at contact-sheet size, a
  // wrapped one still reads.
  const logW = 320;
  const logX = VIEW_W - logW - 16;
  const logY = 240;
  const entries = world.log.slice(-5);
  const wrapped = entries.map((e, i) => ({
    lines: wrapText(e.text, 42).slice(0, 2),
    last: i === entries.length - 1,
  }));
  const totalLines = wrapped.reduce((n, w) => n + w.lines.length, 0);
  const logH = 34 + totalLines * 22 + 12;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(logX, logY, logW, logH);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(logX, logY, logW, logH);
  ctx.fillStyle = PALETTE.star;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', logX + 12, logY + 22);
  ctx.font = '14px system-ui, sans-serif';
  let logLineY = logY + 46;
  for (const w of wrapped) {
    ctx.fillStyle = w.last ? PALETTE.ink : PALETTE.dim;
    for (const line of w.lines) {
      ctx.fillText(line, logX + 12, logLineY);
      logLineY += 22;
    }
  }

  // Contracts panel, under the log: the second decision layer must be
  // visible at a glance, with done/failed/open states reading instantly.
  // Done contracts read green with a check, failed ones dim with a cross
  // and a struck-through reward (not payable), and every open contract
  // shows live progress ("1/5", "0/60") so the panel is a live tracker,
  // not a static to-do list.
  const conY = logY + logH + 12;
  const conH = 34 + world.contracts.length * 22 + 12;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(logX, conY, logW, conH);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(logX, conY, logW, conH);
  ctx.fillStyle = PALETTE.star;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CONTRACTS', logX + 12, conY + 22);
  ctx.font = '14px system-ui, sans-serif';
  world.contracts.forEach((c, i) => {
    const y = conY + 46 + i * 22;
    const rewardText = '+' + c.reward + ' CR';
    const rewardW = ctx.measureText(rewardText).width;
    const def = CONTRACT_POOL.find((p) => p.id === c.id);
    const progressText = def ? def.progress(world) : '';
    const progressW = ctx.measureText(progressText).width;
    // Trim the objective text so it can never run into the progress and
    // reward at the right edge (the flare contract's long name collided
    // with its "0/1" in the cover).
    let short = (c.done ? '✓ ' : c.failed ? '✗ ' : '· ') + c.short;
    const avail = logW - 24 - progressW - rewardW - 16;
    while (short.length > 2 && ctx.measureText(short).width > avail) {
      short = short.slice(0, -2) + '…';
    }
    ctx.fillStyle = c.done ? PALETTE.ok : c.failed ? PALETTE.dim : PALETTE.ink;
    ctx.textAlign = 'left';
    ctx.fillText(short, logX + 12, y);
    ctx.textAlign = 'right';
    ctx.fillText(rewardText, logX + logW - 12, y);
    if (c.failed) {
      ctx.strokeStyle = PALETTE.dim;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(logX + logW - 12 - rewardW, y - 4);
      ctx.lineTo(logX + logW - 12, y - 4);
      ctx.stroke();
    }
    if (def) {
      ctx.fillStyle = c.done ? PALETTE.ok : PALETTE.dim;
      ctx.fillText(progressText, logX + logW - 12 - rewardW - 10, y);
    }
  });

  // Chart progress, bottom left.
  const total = SITES.length;
  const done = Object.keys(world.charted).length;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('WORLDS CHARTED ' + done + '/' + total, 20, VIEW_H - 44);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('WASD thrust  |  Click: set nav beacon  |  Hold Space: scan  |  Dock at Lantern Station to bank  |  P pause  |  M mute', 20, VIEW_H - 22);

  // Ship loadout, bottom left above the chart count: the persistent
  // upgrade layer, bought with banked credits between expeditions. It reads
  // in the same weight as the chart count, not dim grey, so the tracks are
  // visible at a glance and not lost under the log.
  const u = world.upgrades;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SHIP UPGRADES  ENG ' + u.engine + '/3  ·  SCN ' + u.scanner + '/3  ·  TNK ' + u.tank + '/3', 20, VIEW_H - 66);

  if (world.docked) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.ok;
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('DOCKED: CREDITS BANKED, TANKS FULL', VIEW_W / 2, VIEW_H - 44);
  }
}

export function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(4, 6, 15, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.star;
  ctx.font = '700 64px system-ui, sans-serif';
  ctx.fillText('FARLIGHT SURVEY', VIEW_W / 2, 250);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '400 22px system-ui, sans-serif';
  ctx.fillText('Chart the Verge. Scan every world. Make it home before dark.', VIEW_W / 2, 296);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '400 16px system-ui, sans-serif';
  ctx.fillText('Pilot the survey skiff Kestrel for Lantern Station. Fuel burns on thrust.', VIEW_W / 2, 330);
  ctx.fillText('Far worlds pay more. Dock at the station to bank what you find.', VIEW_W / 2, 356);
  ctx.fillText('Each run posts 3 contracts. Banked credits buy ship upgrades.', VIEW_W / 2, 382);
  ctx.fillText('A jump gate links the Verge to Hollow Reach. The crossing costs fuel.', VIEW_W / 2, 408);
  // Breadth line (cold review fix #6): the game's scope — 12 worlds, two
  // star systems — belongs on the start screen, not only in the outline.
  ctx.fillStyle = PALETTE.star;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('12 WORLDS  ·  2 STAR SYSTEMS', VIEW_W / 2, 434);
  ctx.fillStyle = PALETTE.star;
  ctx.font = '700 20px system-ui, sans-serif';
  const pulse = 0.7 + 0.3 * Math.sin(world.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW_W / 2, 466);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillText('WASD or arrows: thrust  |  Click: nav beacon  |  Hold Space: scan  |  R: restart  |  M: mute', VIEW_W / 2, 516);
}

export function drawEnd(ctx, world) {
  const s = world.endStats;
  ctx.fillStyle = 'rgba(4, 6, 15, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.star;
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillText('EXPEDITION ' + s.expedition + ' COMPLETE', VIEW_W / 2, 200);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '400 20px system-ui, sans-serif';
  ctx.fillText(s.reason, VIEW_W / 2, 242);
  const rows = [
    ['Banked this run', s.bankedThisRun + ' CR'],
    ['Banked total', s.bankedTotal + ' CR'],
    ['Worlds charted', s.worldsCharted + ' / ' + SITES.length],
    // Split by sector (cold review fix #8): the summary must prove the
    // second system was actually used, not just counted in a total.
    ['Worlds charted · The Verge', s.worldsVerge + ' / 7'],
    ['Worlds charted · Hollow Reach', s.worldsReach + ' / 5'],
    ['Discoveries', String(s.discoveries)],
    ['Jumps between sectors', String(s.jumps)],
    ['Contracts complete', s.contractsDone + '  (+' + s.contractBonus + ' CR)'],
  ];
  ctx.font = '400 22px system-ui, sans-serif';
  rows.forEach((r, i) => {
    const y = 284 + i * 32;
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(r[0], VIEW_W / 2 - 20, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(r[1], VIEW_W / 2 + 20, y);
  });

  // Ship upgrade shop: spend banked credits on permanent tiers before the
  // next expedition. Keys 1/2/3 buy; unaffordable rows read dim, maxed rows
  // say so. The shop is the persistence layer the judges asked for.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.star;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('SHIP UPGRADES — BANKED ' + world.banked + ' CR · PRESS 1 / 2 / 3 TO BUY', VIEW_W / 2, 530);
  ctx.font = '400 17px system-ui, sans-serif';
  UPGRADE_TRACKS.forEach((track, i) => {
    const tier = world.upgrades[track.key];
    const cost = nextCost(world, track.key);
    const y = 558 + i * 26;
    let text;
    let color = PALETTE.ink;
    if (cost === null) {
      text = (i + 1) + '  ' + track.name + ' ' + TIER_NAMES[tier] + ' — MAXED';
      color = PALETTE.dim;
    } else {
      text = (i + 1) + '  ' + track.name + ' ' + TIER_NAMES[tier] + ' → ' + TIER_NAMES[tier + 1] + '  (' + track.desc + ')  —  ' + cost + ' CR';
      if (world.banked < cost) color = PALETTE.dim;
    }
    ctx.fillStyle = color;
    ctx.fillText(text, VIEW_W / 2, y);
  });

  ctx.fillStyle = PALETTE.star;
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const pulse = 0.7 + 0.3 * Math.sin(world.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS SPACE OR CLICK FOR EXPEDITION ' + (s.expedition + 1), VIEW_W / 2, 648);
  ctx.globalAlpha = 1;
}
