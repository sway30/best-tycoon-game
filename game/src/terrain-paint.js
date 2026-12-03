// Paints the static valley once into an offscreen canvas at 2x: meadow greens with tufts and
// flowers, golden crop rows, round-canopy forests, rocky hills, beaches, a river and a sea that
// deepens away from the shore with white foam where water meets land. Repainted only when the
// land changes (track through forest, a new house).
import { MAP_H, MAP_W, T, TILE } from './config.js';
import { fractalNoise } from './noise.js';
import { hash2 } from './random.js';
import { isWater, tileIndex } from './mapgen.js';

export const TERRAIN_SCALE = 2;

function mix(a, b, t) {
  const pa = [1, 3, 5].map((k) => parseInt(a.slice(k, k + 2), 16));
  const pb = [1, 3, 5].map((k) => parseInt(b.slice(k, k + 2), 16));
  return `rgb(${pa.map((v, k) => Math.round(v + (pb[k] - v) * t)).join(',')})`;
}

function seaDepth(terrain) {
  const depth = new Uint8Array(MAP_W * MAP_H).fill(9);
  const queue = [];
  for (let i = 0; i < depth.length; i += 1) {
    if (!isWater(terrain[i])) {
      depth[i] = 0;
      queue.push(i);
    }
  }
  for (let head = 0; head < queue.length; head += 1) {
    const i = queue[head];
    const x = i % MAP_W;
    const y = (i - x) / MAP_W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const ni = tileIndex(nx, ny);
      if (depth[ni] > depth[i] + 1) {
        depth[ni] = depth[i] + 1;
        queue.push(ni);
      }
    }
  }
  return depth;
}

function groundColor(t, n, depth) {
  switch (t) {
    case T.GRASS: return mix('#89b576', '#bbcf87', n);
    case T.FOREST: return mix('#6b9f71', '#8ab37b', n);
    case T.HILL: return mix('#a9b862', '#cfd48a', n);
    case T.SAND: return mix('#e4c893', '#f6dfad', n);
    case T.FIELD: return mix('#d9b740', '#f0d65e', n);
    case T.RIVER: return mix('#409eaa', '#72c4ba', n);
    default: return mix('#69c5be', '#266d90', Math.min(1, (depth - 1) / 5 + n * 0.15));
  }
}

function drawTree(ctx, x, y, r, seed) {
  ctx.fillStyle = 'rgba(20,60,20,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.35, y + r * 0.45, r * 1.05, r * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  if (seed > 0.72) {
    ctx.fillStyle = '#1f6b34';
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.5);
    ctx.lineTo(x + r, y + r * 0.6);
    ctx.lineTo(x - r, y + r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2e8a44';
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.5);
    ctx.lineTo(x - r * 0.2, y + r * 0.5);
    ctx.lineTo(x - r, y + r * 0.6);
    ctx.closePath();
    ctx.fill();
    return;
  }
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(x - r * 0.12, y, r * 0.24, r * 0.6);
  ctx.fillStyle = seed > 0.4 ? '#3e825f' : '#43906a';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = seed > 0.4 ? '#67a173' : '#75ae7a';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(60,60,40,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.3, y + r * 0.4, r, r * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9a9a92';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfcfc6';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.3, y - r * 0.25, r * 0.45, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

function paintTile(ctx, map, x, y, depth, seed) {
  const t = map.terrain[tileIndex(x, y)];
  const s = TILE;
  const sub = 4;
  for (let sy = 0; sy < sub; sy += 1) {
    for (let sx = 0; sx < sub; sx += 1) {
      const n = fractalNoise((x + sx / sub) * 0.45, (y + sy / sub) * 0.45, seed + 5, 2);
      ctx.fillStyle = groundColor(t, n, depth[tileIndex(x, y)]);
      ctx.fillRect(x * s + (sx * s) / sub, y * s + (sy * s) / sub, s / sub + 0.5, s / sub + 0.5);
    }
  }
  const h = (k) => hash2(x * 7 + k, y * 13 - k, seed);
  if (t === T.GRASS || t === T.FOREST) {
    ctx.strokeStyle = 'rgba(40,120,30,0.45)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 4; k += 1) {
      const gx = x * s + h(k) * s;
      const gy = y * s + h(k + 9) * s;
      ctx.beginPath();
      ctx.moveTo(gx - 2, gy - 3);
      ctx.lineTo(gx, gy);
      ctx.lineTo(gx + 2, gy - 3);
      ctx.stroke();
    }
    if (t === T.GRASS && h(30) > 0.82) {
      const colors = ['#ffffff', '#ffe95c', '#ff8fb8', '#b8a2ff'];
      for (let k = 0; k < 3; k += 1) {
        ctx.fillStyle = colors[Math.floor(h(40 + k) * colors.length)];
        ctx.beginPath();
        ctx.arc(x * s + h(50 + k) * s, y * s + h(60 + k) * s, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (t === T.FIELD) {
    ctx.fillStyle = 'rgba(150,110,30,0.35)';
    for (let r = 0; r < 4; r += 1) ctx.fillRect(x * s, y * s + r * 8 + 6, s, 2);
    ctx.fillStyle = 'rgba(255,240,150,0.55)';
    for (let r = 0; r < 4; r += 1) ctx.fillRect(x * s, y * s + r * 8 + 2, s, 2);
  } else if (t === T.SAND) {
    ctx.fillStyle = 'rgba(200,160,90,0.5)';
    for (let k = 0; k < 5; k += 1) ctx.fillRect(x * s + h(k) * s, y * s + h(k + 5) * s, 1.5, 1.5);
  } else if (t === T.HILL) {
    ctx.strokeStyle = 'rgba(120,130,60,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x * s + s / 2, y * s + s * 0.9, s * 0.45, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
}

function paintShore(ctx, map, x, y) {
  const s = TILE;
  const i = tileIndex(x, y);
  if (!isWater(map.terrain[i])) return;
  // Orient each little beach so positive local Y points out into the water.
  const edges = [[0,-1,0,0,0], [1,0,s,0,Math.PI/2], [0,1,s,s,Math.PI], [-1,0,0,s,-Math.PI/2]];
  for (const [dx, dy, ox, oy, angle] of edges) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H || isWater(map.terrain[tileIndex(nx, ny)])) continue;
    ctx.save();
    ctx.translate(x * s + ox, y * s + oy);
    ctx.rotate(angle);
    const swell = 3 + 4 * hash2(x, y, 18);
    for (const [width, color] of [[8, '#92d0c0'], [4, '#e7f1d6'], [1.5, '#e7cf99']]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, width);
      ctx.bezierCurveTo(s * .28, width + swell, s * .7, width - 1, s, width);
      ctx.lineTo(s, 0);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.restore();
  }
}

export function paintTerrain(canvas, game) {
  const map = game.map;
  canvas.width = MAP_W * TILE * TERRAIN_SCALE;
  canvas.height = MAP_H * TILE * TERRAIN_SCALE;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(TERRAIN_SCALE, 0, 0, TERRAIN_SCALE, 0, 0);
  const depth = seaDepth(map.terrain);
  for (let y = 0; y < MAP_H; y += 1) for (let x = 0; x < MAP_W; x += 1) paintTile(ctx, map, x, y, depth, game.seed);
  for (let y = 0; y < MAP_H; y += 1) for (let x = 0; x < MAP_W; x += 1) paintShore(ctx, map, x, y);
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      const i = tileIndex(x, y);
      const t = map.terrain[i];
      if (map.occ[i] || game.net.rail[i] || game.net.road[i]) continue;
      const h = (k) => hash2(x * 3 + k, y * 5 + k * 7, game.seed + 99);
      if (t === T.FOREST) {
        for (let k = 0; k < 3; k += 1) drawTree(ctx, x * TILE + 6 + h(k) * 20, y * TILE + 6 + h(k + 3) * 20, 6 + h(k + 6) * 3, h(k + 9));
      } else if (t === T.GRASS && h(1) > 0.93) {
        drawTree(ctx, x * TILE + 16, y * TILE + 14, 6.5, h(2));
      } else if (t === T.HILL && h(4) > 0.55) {
        drawRock(ctx, x * TILE + 8 + h(5) * 16, y * TILE + 8 + h(6) * 16, 3 + h(7) * 4);
        if (h(8) > 0.6) drawTree(ctx, x * TILE + 10 + h(9) * 12, y * TILE + 10, 5, 0.9);
      }
    }
  }
}
