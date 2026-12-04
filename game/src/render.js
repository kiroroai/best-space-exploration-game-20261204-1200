// Canvas rendering of the Verge: star map, sites, ship, trail, hazards.
// Flat readable discs (R-31): planets read as places at contact-sheet size.
import { PALETTE, VIEW_W, VIEW_H, WORLD_W, WORLD_H, SITES, STATION, COMET_FIELD, ASTEROID_BELT, TUNING } from './config.js';

export function cameraFor(world) {
  const ship = world.ship;
  const x = Math.max(0, Math.min(WORLD_W - VIEW_W, ship.x - VIEW_W / 2));
  const y = Math.max(0, Math.min(WORLD_H - VIEW_H, ship.y - VIEW_H / 2));
  return { x, y };
}

function drawDisc(ctx, x, y, r, color, dark) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = dark;
  ctx.globalAlpha = 0.45;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(232, 236, 244, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Atmosphere ring in the site's own colour: one more cue that each disc is
  // a distinct place, not an identical flat circle (cold review fix #7).
  ctx.beginPath();
  ctx.arc(x, y, r + 6, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawShip(ctx, world) {
  const s = world.ship;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  if (s.thrusting) {
    const flicker = 34 + 8 * Math.sin(world.time * 31);
    ctx.beginPath();
    ctx.moveTo(-19, 6);
    ctx.lineTo(-19 - flicker, 0);
    ctx.lineTo(-19, -6);
    ctx.closePath();
    ctx.fillStyle = PALETTE.trail;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.lineTo(-16, 14);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-16, -14);
  ctx.closePath();
  ctx.fillStyle = PALETTE.ship;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(6, 0, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.star;
  ctx.fill();
  ctx.restore();
}

export function drawWorld(ctx, world) {
  const cam = cameraFor(world);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Deep space.
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(cam.x, cam.y, VIEW_W, VIEW_H);

  // Nebula wisps: soft teal and violet washes, the only gradients, because they
  // give the map depth without touching the readable discs.
  for (const w of world.wisps) {
    const g = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, w.r);
    g.addColorStop(0, w.teal ? PALETTE.nebulaTeal : PALETTE.nebulaViolet);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stars.
  for (const st of world.stars) {
    const a = 0.45 + 0.4 * Math.sin(world.time * 1.4 + st.tw);
    ctx.globalAlpha = Math.max(0.15, Math.min(1, a));
    ctx.fillStyle = '#dfe6f2';
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The star: one warm amber glow, the single accent light of the sector.
  ctx.save();
  ctx.translate(1200, 750);
  const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, 220);
  sg.addColorStop(0, PALETTE.starGlow);
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(0, 0, 220, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Asteroid belt ring.
  ctx.beginPath();
  ctx.arc(ASTEROID_BELT.x, ASTEROID_BELT.y, ASTEROID_BELT.radius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(154, 165, 189, 0.10)';
  ctx.lineWidth = ASTEROID_BELT.width * 2;
  ctx.stroke();

  // Comet field, only once Vessa reveals it (a discovery that changes the map).
  if (world.cometFieldRevealed) {
    ctx.beginPath();
    ctx.arc(COMET_FIELD.x, COMET_FIELD.y, COMET_FIELD.radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(127, 212, 192, 0.35)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#7fd4c0';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('COMET FIELD', COMET_FIELD.x, COMET_FIELD.y - COMET_FIELD.radius - 10);
  }

  // Current lane from The Choir to Hollow Star.
  if (world.currentLane) {
    const a = SITES.find((s) => s.id === 'choir');
    const b = SITES.find((s) => s.id === 'hollow');
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = 'rgba(127, 212, 192, 0.5)';
    ctx.setLineDash([14, 10]);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Lantern Station.
  ctx.save();
  ctx.translate(STATION.x, STATION.y);
  ctx.strokeStyle = PALETTE.star;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-26, -26, 52, 52);
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.star;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 236, 244, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.lineTo(34, 0);
  ctx.moveTo(0, -34);
  ctx.lineTo(0, 34);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LANTERN STATION', STATION.x, STATION.y + 48);

  // Sites.
  for (const s of SITES) {
    const charted = !!world.charted[s.id];
    drawDisc(ctx, s.x, s.y, s.radius, s.color, s.dark);
    if (s.kind === 'gas giant') {
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.radius * 1.25, s.radius * 0.28, -0.3, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(232, 236, 244, 0.5)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    if (s.kind === 'signal anomaly') {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius + 12 + 4 * Math.sin(world.time * 2), 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(127, 212, 192, 0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Site labels: name + reward (or CHARTED) under the disc. Two clamps
    // keep them readable: if the lines would run off the bottom of the
    // frame they go above the disc instead (Ivo in the cover), and the text
    // x is clamped into the viewport so a site at the frame edge keeps a
    // readable label instead of a clipped sliver. A site gets no label
    // unless its disc centre is horizontally in frame: clamping an
    // off-frame site's label into the frame lands it on top of another
    // planet (The Choir's label on Kargad's disc in the cover) or ghosting
    // through the semi-transparent log panel (The Choir's "+260 CR" in the
    // scan shot). The label is drawn at world coords, so the clamp is
    // computed in screen space and shifted back by the camera.
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    const overlaps = sx >= 0 && sx <= VIEW_W && sy + s.radius > 0 && sy - s.radius < VIEW_H;
    if (!overlaps) continue;
    const labelX = Math.max(140, Math.min(VIEW_W - 140, sx)) + cam.x;
    const belowFits = sy + s.radius + 38 <= VIEW_H - 6;
    const nameY = belowFits ? s.y + s.radius + 20 : s.y - s.radius - 38;
    const subY = belowFits ? s.y + s.radius + 38 : s.y - s.radius - 20;
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.name.toUpperCase(), labelX, nameY);
    if (charted) {
      ctx.fillStyle = PALETTE.ok;
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText('CHARTED', labelX, subY);
    } else {
      ctx.fillStyle = PALETTE.star;
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText('+' + s.reward + ' CR', labelX, subY);
    }
  }

  // Asteroids.
  ctx.fillStyle = '#8b93a8';
  for (const a of world.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.beginPath();
    ctx.moveTo(-a.r, -a.r * 0.4);
    ctx.lineTo(-a.r * 0.3, -a.r);
    ctx.lineTo(a.r, -a.r * 0.5);
    ctx.lineTo(a.r * 0.8, a.r * 0.6);
    ctx.lineTo(-a.r * 0.6, a.r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Comets.
  for (const c of world.comets) {
    if (!c.alive) continue;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fillStyle = '#bfe8ff';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x - c.vx * 3, c.y - c.vy * 3);
    ctx.strokeStyle = 'rgba(191, 232, 255, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Amber trail behind the ship.
  if (world.trail.length > 1) {
    ctx.beginPath();
    ctx.moveTo(world.trail[0].x, world.trail[0].y);
    for (const p of world.trail) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = 'rgba(245, 185, 66, 0.45)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Nav beacon.
  if (world.beacon) {
    ctx.beginPath();
    ctx.arc(world.beacon.x, world.beacon.y, 12, 0, Math.PI * 2);
    ctx.strokeStyle = PALETTE.star;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(world.beacon.x - 18, world.beacon.y);
    ctx.lineTo(world.beacon.x + 18, world.beacon.y);
    ctx.moveTo(world.beacon.x, world.beacon.y - 18);
    ctx.lineTo(world.beacon.x, world.beacon.y + 18);
    ctx.stroke();
  }

  // Scan ring.
  if (world.scanTarget) {
    const s = SITES.find((x) => x.id === world.scanTarget);
    if (s) {
      const r = s.radius + 26;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * world.scanProgress);
      ctx.strokeStyle = PALETTE.star;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(232, 236, 244, 0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = PALETTE.star;
      ctx.font = '700 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SCANNING ' + Math.round(world.scanProgress * 100) + '%', s.x, s.y - r - 12);
    }
  }

  // Flare warning wash.
  if (world.flare.state === 'flare') {
    ctx.fillStyle = 'rgba(229, 83, 61, 0.10)';
    ctx.fillRect(cam.x, cam.y, VIEW_W, VIEW_H);
  }

  drawShip(ctx, world);
  ctx.restore();
}
