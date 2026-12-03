// Juice: chimney smoke and train steam puffs, construction dust, floating "+$420" profit
// popups anchored to the map, and gold coins that fly from a delivery to the money counter.
import { keepOnScreen, worldToScreen } from './camera.js';

const MAX_PUFFS = 420;

export function createFx() {
  return { puffs: [], popups: [], coins: [], coinTarget: { x: 120, y: 24 }, bump: 0 };
}

export function puff(fx, x, y, opts = {}) {
  if (fx.puffs.length >= MAX_PUFFS) fx.puffs.shift();
  fx.puffs.push({
    x, y, vx: (opts.vx ?? 4) + (Math.random() - 0.5) * 4, vy: opts.vy ?? -12 - Math.random() * 6,
    r: opts.r ?? 3, grow: opts.grow ?? 5, life: 0, max: opts.life ?? 2.2,
    color: opts.color ?? (opts.dark ? [96, 92, 100] : [250, 250, 250]),
  });
}

export function popup(fx, x, y, text, color = '#ffd23f', size = 18) {
  fx.popups.push({ x, y, text, color, size, life: 0, max: 1.9 });
  if (fx.popups.length > 40) fx.popups.shift();
}

export function coinBurst(fx, sx, sy, count) {
  for (let k = 0; k < count; k += 1) {
    fx.coins.push({ x: sx, y: sy, vx: (Math.random() - 0.5) * 220, vy: -120 - Math.random() * 120, life: -k * 0.05, max: 1 });
  }
  if (fx.coins.length > 80) fx.coins.splice(0, fx.coins.length - 80);
}

export function dust(fx, x, y) {
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * Math.PI * 2;
    puff(fx, x, y, { vx: Math.cos(a) * 24, vy: Math.sin(a) * 16 - 6, r: 3, grow: 6, life: 0.9, color: [222, 196, 150] });
  }
}

export function updateFx(fx, dt) {
  for (const p of fx.puffs) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += p.grow * dt;
  }
  fx.puffs = fx.puffs.filter((p) => p.life < p.max);
  for (const p of fx.popups) {
    p.life += dt;
  }
  fx.popups = fx.popups.filter((p) => p.life < p.max);
  for (const c of fx.coins) {
    c.life += dt;
    if (c.life < 0) continue;
    const k = Math.min(1, c.life / c.max);
    c.vx *= 0.9;
    c.vy *= 0.9;
    c.x += c.vx * dt + (fx.coinTarget.x - c.x) * k * k * 0.25;
    c.y += c.vy * dt + (fx.coinTarget.y - c.y) * k * k * 0.25;
  }
  const arrived = fx.coins.filter((c) => c.life >= c.max).length;
  if (arrived) fx.bump = 1;
  fx.coins = fx.coins.filter((c) => c.life < c.max);
  fx.bump = Math.max(0, fx.bump - dt * 3);
}

export function drawPuffs(ctx, fx) {
  for (const p of fx.puffs) {
    const a = Math.max(0, 1 - p.life / p.max) * 0.75;
    ctx.fillStyle = `rgba(${p.color[0]},${p.color[1]},${p.color[2]},${a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Coins, then popups on top so the amount stays legible, in screen pixels at every zoom. */
export function drawScreenFx(ctx, fx, cam) {
  for (const c of fx.coins) {
    if (c.life < 0) continue;
    ctx.fillStyle = '#b8860b';
    ctx.beginPath();
    ctx.arc(c.x, c.y + 1, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3a8';
    ctx.fillRect(c.x - 2.5, c.y - 4, 2, 6);
  }
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  for (const p of fx.popups) {
    const k = p.life / p.max;
    const s = worldToScreen(cam, p.x, p.y);
    const rise = 34 * Math.sqrt(k);
    const scale = k < 0.12 ? 0.6 + k * 3.4 : 1;
    ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
    const compact = cam.w < 700 ? 0.7 : 1;
    ctx.font = `900 ${Math.round(p.size * scale * compact)}px "Trebuchet MS", system-ui, sans-serif`;
    // A popup whose anchor is on screen is nudged so its text never runs off the edge.
    const half = ctx.measureText(p.text).width / 2 + 6;
    const x = keepOnScreen(cam, s.x, half);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#1d2433';
    ctx.strokeText(p.text, x, s.y - rise);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, x, s.y - rise);
  }
  ctx.globalAlpha = 1;
}
