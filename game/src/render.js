// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the sky
// colour. Everything is vector art drawn on the canvas: an autumn dusk sky, parallax
// hills and a barn, the farm scrolling past, and the turkey itself — no images, no
// network. Text that holds a number is rebuilt only when the number changes, so a
// frame allocates nothing.

import { FIELD, FONT, LIVES, PALETTE, PLAYER } from './config.js';
import {
  KIND_CORN, KIND_FARMER, KIND_FEATHER, KIND_FENCE, KIND_FOX, KIND_HAY,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 36, bottom: 76 };

/** A deterministic hash of an integer, for placing scenery without stored state. */
function hash(index) {
  let value = (index * 2654435761) >>> 0;
  value ^= value >>> 13;
  value = Math.imul(value, 0x5bd1e995);
  value ^= value >>> 15;
  return (value >>> 0) / 4294967296;
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const distanceLabel = cachedLabel('');
  const levelLabel = cachedLabel('Level ');
  const finalLabel = cachedLabel('Score ');
  const finalBestLabel = cachedLabel('Best ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  // ---------- scenery ----------

  function drawSky(scroll) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Low autumn sun, fixed in the sky.
    context.fillStyle = PALETTE.sunGlow;
    context.beginPath();
    context.arc(1050, 150, 110, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(1050, 150, 58, 0, Math.PI * 2);
    context.fill();

    // Drifting clouds, slow parallax.
    context.fillStyle = PALETTE.cloud;
    for (let i = 0; i < 6; i += 1) {
      const span = FIELD.width + 320;
      const cx = (((hash(i) * span - scroll * 0.2) % span) + span) % span - 160;
      const cy = 60 + hash(i + 20) * 160;
      const s = 0.7 + hash(i + 40) * 0.7;
      context.beginPath();
      context.ellipse(cx, cy, 70 * s, 20 * s, 0, 0, Math.PI * 2);
      context.ellipse(cx + 44 * s, cy + 6 * s, 48 * s, 16 * s, 0, 0, Math.PI * 2);
      context.ellipse(cx - 46 * s, cy + 8 * s, 42 * s, 14 * s, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHills(scroll) {
    // Two rolling hill layers, each a row of sine bumps.
    for (const layer of [
      { color: PALETTE.hillFar, base: 560, amp: 46, factor: 0.18, period: 420 },
      { color: PALETTE.hillNear, base: 600, amp: 34, factor: 0.38, period: 300 },
    ]) {
      context.fillStyle = layer.color;
      context.beginPath();
      context.moveTo(0, FIELD.groundY);
      for (let x = 0; x <= FIELD.width; x += 16) {
        const y = layer.base - Math.abs(Math.sin((x + scroll * layer.factor) / layer.period * Math.PI)) * layer.amp;
        context.lineTo(x, y);
      }
      context.lineTo(FIELD.width, FIELD.groundY);
      context.closePath();
      context.fill();
    }

    // The red barn, far parallax, with a white-trimmed door and roof.
    const barnX = (((900 - scroll * 0.18) % 2200) + 2200) % 2200 - 400;
    context.fillStyle = PALETTE.barn;
    context.fillRect(barnX, 470, 180, 130);
    context.fillStyle = PALETTE.barnRoof;
    context.beginPath();
    context.moveTo(barnX - 12, 472);
    context.lineTo(barnX + 90, 410);
    context.lineTo(barnX + 192, 472);
    context.closePath();
    context.fill();
    context.fillStyle = '#f5e6cc';
    context.fillRect(barnX + 68, 520, 44, 80);
    context.strokeStyle = '#f5e6cc';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(barnX + 68, 520);
    context.lineTo(barnX + 112, 600);
    context.moveTo(barnX + 112, 520);
    context.lineTo(barnX + 68, 600);
    context.stroke();

    // Round trees on the near hill line.
    for (let i = 0; i < 8; i += 1) {
      const span = FIELD.width + 240;
      const tx = (((hash(i + 60) * span - scroll * 0.55) % span) + span) % span - 120;
      const ty = 596 - hash(i + 80) * 18;
      const s = 0.8 + hash(i + 100) * 0.5;
      context.fillStyle = PALETTE.treeTrunk;
      context.fillRect(tx - 4 * s, ty, 8 * s, 26 * s);
      context.fillStyle = PALETTE.tree;
      context.beginPath();
      context.arc(tx, ty - 12 * s, 30 * s, 0, Math.PI * 2);
      context.arc(tx - 20 * s, ty + 2 * s, 20 * s, 0, Math.PI * 2);
      context.arc(tx + 20 * s, ty + 2 * s, 20 * s, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawGround(scroll) {
    context.fillStyle = PALETTE.dirt;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.dirtDark;
    context.fillRect(0, FIELD.groundY, FIELD.width, 6);
    // Grass strip along the top of the dirt.
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    // Grass tufts and pebbles scrolling with the ground.
    const span = FIELD.width + 80;
    for (let i = 0; i < 40; i += 1) {
      const gx = (((hash(i + 200) * span - scroll) % span) + span) % span - 40;
      const gy = FIELD.groundY + 16 + hash(i + 220) * 56;
      context.strokeStyle = hash(i + 240) > 0.5 ? PALETTE.grass : PALETTE.dirtDark;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(gx, gy);
      context.lineTo(gx - 4, gy - 8);
      context.moveTo(gx + 3, gy);
      context.lineTo(gx + 7, gy - 9);
      context.stroke();
    }
    // A fence line far behind the track, slow parallax.
    context.fillStyle = PALETTE.fence;
    const fenceSpan = 180;
    const fenceOff = (scroll * 0.55) % fenceSpan;
    for (let x = -fenceOff; x < FIELD.width; x += fenceSpan) {
      context.fillRect(x, FIELD.groundY - 34, 8, 34);
      context.fillRect(x + 8, FIELD.groundY - 30, fenceSpan - 8, 5);
      context.fillRect(x + 8, FIELD.groundY - 16, fenceSpan - 8, 5);
    }
  }

  // ---------- actors ----------

  function drawTurkey(player, shield) {
    const cx = player.x + player.w / 2;
    const base = player.y + player.h;
    const running = player.onGround;
    const bob = running ? Math.sin(player.runPhase * 2) * 3 : 0;
    const legSwing = running ? Math.sin(player.runPhase * 2) * 14 : 0;

    // Tail fan: five feathers fanning out behind.
    for (let i = 0; i < 5; i += 1) {
      const angle = -Math.PI / 2 + (i - 2) * 0.42;
      const len = 46 - Math.abs(i - 2) * 5;
      context.strokeStyle = PALETTE.turkeyTail[i];
      context.lineWidth = 11;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(cx - 14, base - 26 + bob);
      context.lineTo(cx - 14 + Math.cos(angle) * len, base - 26 + bob + Math.sin(angle) * len);
      context.stroke();
    }
    context.lineCap = 'butt';

    // Legs: two, alternating while running; tucked while airborne.
    context.strokeStyle = PALETTE.turkeyLeg;
    context.lineWidth = 5;
    if (running) {
      context.beginPath();
      context.moveTo(cx - 8, base - 14 + bob);
      context.lineTo(cx - 8 + legSwing, base);
      context.moveTo(cx + 8, base - 14 + bob);
      context.lineTo(cx + 8 - legSwing, base);
      context.stroke();
    } else {
      context.beginPath();
      context.moveTo(cx - 8, base - 14);
      context.lineTo(cx - 12, base - 2);
      context.moveTo(cx + 8, base - 14);
      context.lineTo(cx + 12, base - 2);
      context.stroke();
    }

    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx, base - 24 + bob, 30, 24, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(cx - 4, base - 16 + bob, 18, 12, 0, 0, Math.PI * 2);
    context.fill();

    // Wing: tucked while running, spread while flapping.
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    if (running) {
      context.ellipse(cx - 2, base - 26 + bob, 16, 10, -0.3, 0, Math.PI * 2);
    } else {
      context.ellipse(cx - 10, base - 38 + bob, 20, 8, -0.7, 0, Math.PI * 2);
    }
    context.fill();

    // Head, beak, wattle, eye.
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(cx + 20, base - 52 + bob, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(cx + 30, base - 54 + bob);
    context.lineTo(cx + 44, base - 49 + bob);
    context.lineTo(cx + 30, base - 46 + bob);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.turkeyWattle;
    context.beginPath();
    context.ellipse(cx + 26, base - 40 + bob, 4, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#22201c';
    context.beginPath();
    context.arc(cx + 24, base - 55 + bob, 2.4, 0, Math.PI * 2);
    context.fill();

    // Golden shield ring while a feather's protection lasts.
    if (shield) {
      context.strokeStyle = PALETTE.shield;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(cx, base - 28 + bob, 46, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = 'rgba(120, 200, 255, 0.25)';
      context.lineWidth = 8;
      context.beginPath();
      context.arc(cx, base - 28 + bob, 52, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawFence(o) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(o.x, o.y, 8, o.h);
    context.fillRect(o.x + o.w - 8, o.y, 8, o.h);
    context.fillRect(o.x, o.y + 8, o.w, 7);
    context.fillRect(o.x, o.y + o.h - 18, o.w, 7);
    context.fillStyle = '#8a5a2b';
    context.fillRect(o.x, o.y, 8, 6);
    context.fillRect(o.x + o.w - 8, o.y, 8, 6);
  }

  function drawHay(o) {
    context.fillStyle = PALETTE.hay;
    roundRect(o.x, o.y, o.w, o.h, 12);
    context.fill();
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(o.x + o.w / 2, o.y + o.h / 2, 16, 0, Math.PI * 2);
    context.arc(o.x + o.w / 2, o.y + o.h / 2, 26, 0.4, Math.PI * 1.4);
    context.stroke();
    context.beginPath();
    context.moveTo(o.x + 8, o.y + 12);
    context.lineTo(o.x + o.w - 8, o.y + 12);
    context.moveTo(o.x + 8, o.y + o.h - 12);
    context.lineTo(o.x + o.w - 8, o.y + o.h - 12);
    context.stroke();
  }

  function drawFox(o) {
    const cx = o.x + o.w / 2;
    const base = o.y + o.h;
    const run = Math.sin(o.phase * 2) * 6;
    // Bushy tail.
    context.strokeStyle = PALETTE.fox;
    context.lineWidth = 14;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(cx - 26, base - 22);
    context.quadraticCurveTo(cx - 52, base - 34, cx - 44, base - 12);
    context.stroke();
    context.lineCap = 'butt';
    context.fillStyle = PALETTE.foxCream;
    context.beginPath();
    context.arc(cx - 44, base - 12, 7, 0, Math.PI * 2);
    context.fill();
    // Legs.
    context.strokeStyle = PALETTE.foxDark;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(cx - 14, base - 14);
    context.lineTo(cx - 14 + run, base);
    context.moveTo(cx + 10, base - 14);
    context.lineTo(cx + 10 - run, base);
    context.stroke();
    // Body and chest.
    context.fillStyle = PALETTE.fox;
    context.beginPath();
    context.ellipse(cx, base - 24, 30, 16, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.foxCream;
    context.beginPath();
    context.ellipse(cx + 6, base - 16, 16, 8, 0, 0, Math.PI * 2);
    context.fill();
    // Head, ears, snout.
    context.fillStyle = PALETTE.fox;
    context.beginPath();
    context.arc(cx + 30, base - 38, 12, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(cx + 22, base - 46);
    context.lineTo(cx + 26, base - 58);
    context.lineTo(cx + 30, base - 46);
    context.moveTo(cx + 32, base - 48);
    context.lineTo(cx + 38, base - 58);
    context.lineTo(cx + 40, base - 46);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.foxCream;
    context.beginPath();
    context.moveTo(cx + 40, base - 38);
    context.lineTo(cx + 52, base - 34);
    context.lineTo(cx + 40, base - 30);
    context.closePath();
    context.fill();
    context.fillStyle = '#22201c';
    context.beginPath();
    context.arc(cx + 34, base - 42, 2.2, 0, Math.PI * 2);
    context.fill();
  }

  function drawFarmer(o) {
    const cx = o.x + o.w / 2;
    const base = o.y + o.h;
    const swing = Math.sin(o.phase) * 10;
    // Legs in blue overalls.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(cx - 6, base - 52);
    context.lineTo(cx - 6 + swing, base);
    context.moveTo(cx + 6, base - 52);
    context.lineTo(cx + 6 - swing, base);
    context.stroke();
    // Red shirt torso.
    context.fillStyle = PALETTE.farmerShirt;
    roundRect(cx - 18, base - 88, 36, 40, 8);
    context.fill();
    // Arms reaching forward, trying to grab the turkey.
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 8;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(cx - 14, base - 78);
    context.lineTo(cx - 30 - swing * 0.4, base - 58);
    context.moveTo(cx - 14, base - 70);
    context.lineTo(cx - 28 + swing * 0.4, base - 48);
    context.stroke();
    context.lineCap = 'butt';
    // Head and straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(cx, base - 96, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(cx, base - 104, 24, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(cx - 12, base - 116, 24, 12);
    context.fillStyle = '#22201c';
    context.beginPath();
    context.arc(cx - 4, base - 98, 2, 0, Math.PI * 2);
    context.fill();
  }

  function drawCorn(p) {
    const bob = Math.sin(p.phase) * 4;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2 + bob;
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(cx - 12, cy + 8);
    context.lineTo(cx - 20, cy + 18);
    context.lineTo(cx - 6, cy + 12);
    context.closePath();
    context.moveTo(cx + 12, cy + 8);
    context.lineTo(cx + 20, cy + 18);
    context.lineTo(cx + 6, cy + 12);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(cx, cy, 11, 15, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#d9a92e';
    for (let row = -1; row <= 1; row += 1) {
      for (let col = -1; col <= 1; col += 1) {
        context.beginPath();
        context.arc(cx + col * 5, cy + row * 7, 1.6, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawFeather(p) {
    const bob = Math.sin(p.phase) * 6;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2 + bob;
    context.fillStyle = PALETTE.featherGlow;
    context.beginPath();
    context.arc(cx, cy, 30, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.featherGold;
    context.beginPath();
    context.ellipse(cx, cy - 4, 9, 15, 0.35, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b97f22';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(cx - 6, cy + 12);
    context.lineTo(cx + 6, cy - 16);
    context.stroke();
  }

  function drawField(state) {
    drawSky(state.scroll);
    drawHills(state.scroll);
    drawGround(state.scroll);

    for (let i = 0; i < state.pickups.length; i += 1) {
      const p = state.pickups[i];
      if (!p.active) continue;
      if (p.kind === KIND_CORN) drawCorn(p);
      else if (p.kind === KIND_FEATHER) drawFeather(p);
    }
    for (let i = 0; i < state.obstacles.length; i += 1) {
      const o = state.obstacles[i];
      if (!o.active) continue;
      if (o.kind === KIND_FENCE) drawFence(o);
      else if (o.kind === KIND_HAY) drawHay(o);
      else if (o.kind === KIND_FOX) drawFox(o);
      else if (o.kind === KIND_FARMER) drawFarmer(o);
    }

    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      drawTurkey(player, state.shield);
    }

    for (let i = 0; i < state.particles.length; i += 1) {
      const p = state.particles[i];
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  // ---------- HUD and panels ----------

  function drawHeart(x, y, size, filled) {
    context.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
    context.beginPath();
    context.moveTo(x, y + size * 0.3);
    context.bezierCurveTo(x, y, x - size * 0.5, y - size * 0.1, x - size * 0.5, y + size * 0.25);
    context.bezierCurveTo(x - size * 0.5, y + size * 0.55, x, y + size * 0.8, x, y + size);
    context.bezierCurveTo(x, y + size * 0.8, x + size * 0.5, y + size * 0.55, x + size * 0.5, y + size * 0.25);
    context.bezierCurveTo(x + size * 0.5, y - size * 0.1, x, y, x, y + size * 0.3);
    context.fill();
  }

  function drawHud(state, best, muted) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 30, PALETTE.text, 'left');
    text(bestLabel(best), 24, 52, 18, PALETTE.muted, 'left');
    text(distanceLabel(`${Math.floor(state.distance)} m`), FIELD.width / 2, 18, 30, PALETTE.text, 'center');
    text(levelLabel(state.level), FIELD.width / 2, 52, 18, PALETTE.muted, 'center');

    const heartSize = 24;
    const gap = 10;
    let hx = FIELD.width - 24 - LIVES * (heartSize + gap) + gap;
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(hx + life * (heartSize + gap) + heartSize / 2, 20, heartSize, life < state.lives);
    }
    if (state.shield) {
      text('SHIELD', FIELD.width - 24, 56, 18, '#9fd8ff', 'right');
    } else if (state.feathers > 0) {
      text(`Feathers ${state.feathers}`, FIELD.width - 24, 56, 18, PALETTE.featherGold, 'right');
    }
    if (muted) text('MUTED (M)', FIELD.width - 24, 82, 16, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 18);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    roundRect(x, y, PANEL.width, height, 18);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 52, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.corn, 'center');
  }

  function draw(screen, state, best, muted) {
    resize();
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      drawHud(state, best, muted);
      drawPanel('TURKEY RUN', [
        'Thanksgiving is coming — and you are the main course.',
        'Outrun the farmer, dodge the foxes, leap the fences,',
        'grab the corn and the golden feathers. Three lives.',
        '',
        'Space / ↑ / W — jump, again in the air to flap',
        '↓ / S — dive down fast · P — pause · M — mute',
      ], best > 0 ? `Best ${best} m — press Space or tap to run` : 'Press Space or tap to run');
    } else if (screen === SCREEN_PLAY) {
      drawHud(state, best, muted);
    } else if (screen === SCREEN_PAUSED) {
      drawHud(state, best, muted);
      drawPanel('PAUSED', [
        'The farm waits. The farmer does not —',
        'well, right now he does.',
        '',
        `Score ${state.score} · ${Math.floor(state.distance)} m · Level ${state.level}`,
      ], 'Press P or Space to keep running');
    } else if (screen === SCREEN_OVER) {
      drawHud(state, best, muted);
      drawPanel('CAUGHT!', [
        'The farmer finally got his Thanksgiving turkey.',
        '',
        finalLabel(state.score),
        finalBestLabel(best),
        `Distance ${Math.floor(state.distance)} m · Level ${state.level} · Feathers ${state.feathers}`,
      ], 'Press Space or tap to run again');
    }
  }

  return { draw, resize };
}
