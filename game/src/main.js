// FARLIGHT SURVEY boot and loop: input wiring, screens, sound events, the
// requestAnimationFrame loop. The game itself lives in world.js, render.js
// and screens.js; this file only connects them to the browser.
import { VIEW_W, VIEW_H } from './config.js';
import { createWorld, startExpedition, stepWorld, nextExpedition } from './world.js';
import { createInput, handleKeyDown, handleKeyUp, clearEdgeFlags } from './input.js';
import { drawWorld, cameraFor } from './render.js';
import { drawHud, drawTitle, drawEnd } from './screens.js';
import { stageShot } from './shots.js';
import { buyUpgrade } from './upgrades.js';
import {
  createAudio, setMuted, playScanPing, playChartChime, playContractChime, playDockChime,
  playFlareAlarm, playHitThud, playHarvest, playJump, playClick, startThrustHum, stopThrustHum,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7');
const world = createWorld(seed);
const input = createInput();
const audio = createAudio();
window.__farlight = { world, input };

const staged = stageShot(world, input);

function consumeEvents() {
  for (const e of world.events) {
    if (e.kind === 'scanStart') playScanPing(audio);
    else if (e.kind === 'charted') playChartChime(audio);
    else if (e.kind === 'contract') playContractChime(audio);
    else if (e.kind === 'buy') playDockChime(audio);
    else if (e.kind === 'dock') playDockChime(audio);
    else if (e.kind === 'flareWarn' || e.kind === 'flareStart') playFlareAlarm(audio);
    else if (e.kind === 'hit') playHitThud(audio);
    else if (e.kind === 'harvest') playHarvest(audio);
    else if (e.kind === 'jump') playJump(audio);
  }
  world.events.length = 0;
}

function screenToWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const sx = ((clientX - rect.left) / rect.width) * VIEW_W;
  const sy = ((clientY - rect.top) / rect.height) * VIEW_H;
  const cam = cameraFor(world);
  return { x: sx + cam.x, y: sy + cam.y };
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') e.preventDefault();
  const action = handleKeyDown(input, e.code);
  if (action === 'mute') setMuted(audio, input.muted);
  if (action === 'restart' && world.phase === 'play') startExpedition(world);
  // Upgrade shop on the expedition summary: keys 1/2/3 buy a tier with
  // banked credits. Only in the end phase, so the keys never fire in play.
  if (action === 'buy' && world.phase === 'end') {
    const tracks = ['engine', 'scanner', 'tank'];
    buyUpgrade(world, tracks[input.buyPressed - 1]);
  }
});

window.addEventListener('keyup', (e) => handleKeyUp(input, e.code));

canvas.addEventListener('pointerdown', (e) => {
  playClick(audio);
  if (world.phase === 'title') { startExpedition(world); return; }
  if (world.phase === 'end') { nextExpedition(world); return; }
  const p = screenToWorld(e.clientX, e.clientY);
  input.beacon = p;
  input.beaconJustSet = true;
});

let last = performance.now();
let firstPaint = true;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // A staged ?shot= scene is frozen: stepping would clear the scan ring on
  // the first frame and drift the play frame past its staged state. Normal
  // play never sets world.staged, so this changes nothing there.
  if (!world.staged) {
    if (world.phase === 'title') {
      world.time += dt;
      if (input.enterPressed) startExpedition(world);
    } else if (world.phase === 'play') {
      if (!input.paused) {
        stepWorld(world, input, dt);
        if (world.ship.thrusting) startThrustHum(audio);
        else stopThrustHum(audio);
        consumeEvents();
      }
    } else if (world.phase === 'end') {
      world.time += dt;
      if (input.enterPressed || input.scan) nextExpedition(world);
    }
  }

  drawWorld(ctx, world);
  if (world.phase === 'play') drawHud(ctx, world);
  else if (world.phase === 'title') drawTitle(ctx, world);
  // End phase: the summary screen alone, no HUD behind it — drawing the
  // HUD under drawEnd's 0.72-alpha overlay washes it out and lets ghost
  // text (site labels, the top bar) bleed through the summary.
  else if (world.phase === 'end') { drawEnd(ctx, world); }

  clearEdgeFlags(input);
  if (firstPaint) {
    firstPaint = false;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

if (!staged) {
  world.phase = 'title';
}
requestAnimationFrame(frame);
