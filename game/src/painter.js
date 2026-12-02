// Drawing only: the arena's state and the current screen in, pixels out. The
// 1280x720 field is scaled to fit the window and centred, the margin filled
// with the backdrop colour. The moth, wisps, sparks and embers are drawn as
// glowing canvas shapes over a two-layer starfield; the HUD keeps the score
// at the top centre, the lives as hearts in the top-left corner and the wave
// at the top right. Text that holds a number is rebuilt only when it changes,
// so a frame allocates nothing.

import { ARENA, FONT, LIVES, PALETTE } from './tuning.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines. */
const PANEL = { width: 620, top: 150, line: 34, bottom: 76 };
const STAR_COUNT = 90;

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

export function createPainter(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const comboLabel = cachedLabel('COMBO x');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');

  // The starfield is fixed at boot so it never twinkles differently per frame.
  const stars = [];
  let starSeed = 1234567;
  for (let i = 0; i < STAR_COUNT; i += 1) {
    starSeed = (starSeed * 1103515245 + 12345) & 0x7fffffff;
    stars.push({
      x: (starSeed / 0x7fffffff) * ARENA.width,
      y: ((starSeed * 7919) % 0x7fffffff) / 0x7fffffff * ARENA.height,
      size: 1 + (starSeed % 3) * 0.7,
      layer: starSeed % 2 === 0 ? 0.35 : 0.8,
    });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / ARENA.width, height / ARENA.height);
    view.x = (width - ARENA.width * view.scale) / 2;
    view.y = (height - ARENA.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function glowCircle(x, y, radius, inner, outer) {
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, inner);
    gradient.addColorStop(1, outer);
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function drawStars(time) {
    for (const star of stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.4 + star.x * 0.05);
      context.globalAlpha = star.layer * twinkle;
      context.fillStyle = '#cfd8ff';
      context.fillRect(star.x, star.y, star.size, star.size);
    }
    context.globalAlpha = 1;
  }

  function drawMoth(moth, time) {
    if (moth.invulnerable > 0 && Math.floor(moth.invulnerable * 10) % 2 === 0) return;
    context.save();
    context.translate(moth.x, moth.y);
    context.rotate(moth.angle);
    const flap = Math.sin(time * 18) * 0.35;
    // Wings.
    context.fillStyle = PALETTE.mothWing;
    context.beginPath();
    context.moveTo(0, 0);
    context.quadraticCurveTo(-14, -22 - flap * 10, -30, -14 - flap * 12);
    context.quadraticCurveTo(-18, 0, 0, 0);
    context.fill();
    context.beginPath();
    context.moveTo(0, 0);
    context.quadraticCurveTo(-14, 22 + flap * 10, -30, 14 + flap * 12);
    context.quadraticCurveTo(-18, 0, 0, 0);
    context.fill();
    // Body.
    context.fillStyle = PALETTE.moth;
    context.beginPath();
    context.ellipse(0, 0, 20, 9, 0, 0, Math.PI * 2);
    context.fill();
    // Glow.
    glowCircle(0, 0, 34, 'rgba(255, 179, 71, 0.25)', 'rgba(255, 179, 71, 0)');
    context.restore();
  }

  function drawWisp(wisp, time) {
    const wobble = Math.sin(time * 3 + wisp.phase) * 2;
    glowCircle(wisp.x, wisp.y, wisp.radius + 14, 'rgba(127, 231, 255, 0.35)', 'rgba(127, 231, 255, 0)');
    context.fillStyle = PALETTE.frost;
    context.beginPath();
    context.arc(wisp.x, wisp.y + wobble, wisp.radius * 0.72, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.frostDark;
    context.beginPath();
    context.arc(wisp.x - 6, wisp.y + wobble - 4, 4, 0, Math.PI * 2);
    context.arc(wisp.x + 6, wisp.y + wobble - 4, 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#0b0714';
    context.beginPath();
    context.arc(wisp.x - 6, wisp.y + wobble - 4, 1.8, 0, Math.PI * 2);
    context.arc(wisp.x + 6, wisp.y + wobble - 4, 1.8, 0, Math.PI * 2);
    context.fill();
  }

  function drawEmber(ember) {
    const pulse = 1 + Math.sin(ember.pulse) * 0.18;
    glowCircle(ember.x, ember.y, ember.radius * 2.4 * pulse, 'rgba(255, 154, 60, 0.5)', 'rgba(255, 154, 60, 0)');
    context.fillStyle = PALETTE.emberCore;
    context.beginPath();
    context.arc(ember.x, ember.y, ember.radius * 0.7 * pulse, 0, Math.PI * 2);
    context.fill();
  }

  function drawSpark(spark) {
    glowCircle(spark.x, spark.y, spark.radius * 2, 'rgba(255, 243, 176, 0.9)', 'rgba(255, 243, 176, 0)');
  }

  function drawField(state, time) {
    const sky = context.createLinearGradient(0, 0, 0, ARENA.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = sky;
    context.fillRect(0, 0, ARENA.width, ARENA.height);
    drawStars(time);
    for (const ember of state.embers) if (ember.active) drawEmber(ember);
    for (const spark of state.sparks) if (spark.active) drawSpark(spark);
    for (const wisp of state.wisps) if (wisp.active) drawWisp(wisp, time);
    drawMoth(state.moth, time);
  }

  function drawHeart(x, y, size, filled) {
    context.save();
    context.translate(x, y);
    context.scale(size / 20, size / 20);
    context.beginPath();
    context.moveTo(0, 6);
    context.bezierCurveTo(-11, -4, -6, -12, 0, -5);
    context.bezierCurveTo(6, -12, 11, -4, 0, 6);
    context.closePath();
    context.fillStyle = filled ? PALETTE.moth : 'rgba(168, 158, 196, 0.25)';
    context.fill();
    context.restore();
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Lives, top-left corner, as hearts.
    text('LIVES', 24, 16, 20, PALETTE.muted, 'left');
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(52 + life * 34, 52, 22, life < state.lives);
    }
    // Score, top centre.
    text(scoreLabel(state.score), ARENA.width / 2, 14, 34, PALETTE.text, 'center');
    if (state.combo > 1) {
      text(comboLabel(state.combo), ARENA.width / 2, 54, 20, PALETTE.emberGlow, 'center');
    }
    // Wave, top right.
    text(waveLabel(state.wave), ARENA.width - 24, 16, 26, PALETTE.text, 'right');
    // A thin wave-progress hint under the wave label while a wave is spawning.
    if (state.toSpawn > 0) {
      const total = state.toSpawn + state.wisps.filter((w) => w.active).length;
      const done = total - state.toSpawn;
      context.fillStyle = 'rgba(168, 158, 196, 0.3)';
      context.fillRect(ARENA.width - 184, 52, 160, 6);
      context.fillStyle = PALETTE.frost;
      context.fillRect(ARENA.width - 184, 52, 160 * (total === 0 ? 0 : done / total), 6);
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (ARENA.width - PANEL.width) / 2;
    const y = (ARENA.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, ARENA.width / 2, y + 78, 48, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], ARENA.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, ARENA.width / 2, y + height - 40, 24, PALETTE.emberGlow, 'center');
  }

  const TITLE_LINES = [
    'Shoot the frost wisps. Gather the embers they drop.',
    'Chain pickups to raise your combo — grab embers close',
    'to a live wisp for a danger bonus. One touch ends a life.',
    'Steer with WASD or arrows, or hold the mouse to chase it.',
    'Space or click fires. P pauses. M mutes.',
    '',
  ];
  const PAUSED_LINES = ['The wisps will wait for you.'];
  const OVER_LINES = ['', '', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen. */
  function draw(state, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 24 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 24 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawField(state, time);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('EMBER DRIFT', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = `Wisps popped ${state.wispsPopped} · Danger grabs ${state.dangerGrabs}`;
      OVER_LINES[3] = `Reached wave ${state.wave}`;
      drawPanel('Game over', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);

  /** Window (CSS pixel) coordinates into field coordinates, for the pointer. */
  function toField(clientX, clientY) {
    const scale = Math.min(window.innerWidth / ARENA.width, window.innerHeight / ARENA.height);
    const offsetX = (window.innerWidth - ARENA.width * scale) / 2;
    const offsetY = (window.innerHeight - ARENA.height * scale) / 2;
    return { x: (clientX - offsetX) / scale, y: (clientY - offsetY) / scale };
  }

  return { draw, toField };
}
