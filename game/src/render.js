// Draws one frame of the world: cached terrain and network layers, twinkling water, drifting
// cloud shadows, glowing route lines, buildings, stations with their waiting cargo, vehicles,
// smoke, the build-tool previews, then crisp screen-space labels, cargo badges and popups.
import { MAP_H, MAP_W, TILE, STATION_RADIUS, T } from './config.js';
import { keepOnScreen, screenToWorld, worldToScreen } from './camera.js';
import { drawWalkers } from './ambient.js';
import { drawPuffs, drawScreenFx } from './fx.js';
import { isWater, tileIndex } from './mapgen.js';
import { findPath } from './network.js';
import { paintNetwork } from './network-paint.js';
import { hash2 } from './random.js';
import { drawCargoGlyph, drawDepot, drawHouse, drawIndustry, drawLighthouse, drawPlot, drawStation, drawVehicle, drawWaiting, vehiclePose } from './sprites.js';
import { paintTerrain } from './terrain-paint.js';

export function createWorldRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const terrain = document.createElement('canvas');
  const network = document.createElement('canvas');
  const state = { game: null, netVersion: -1, routeCache: new Map(), dpr: 1 };

  function resize(cam) {
    state.dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.w = window.innerWidth;
    cam.h = window.innerHeight;
    canvas.width = Math.round(cam.w * state.dpr);
    canvas.height = Math.round(cam.h * state.dpr);
  }

  function refreshCaches(game) {
    if (state.game !== game) {
      state.game = game;
      state.netVersion = -1;
      game.terrainDirty = true;
    }
    if (game.terrainDirty) {
      paintTerrain(terrain, game);
      game.terrainDirty = false;
    }
    if (state.netVersion !== game.net.version) {
      paintNetwork(network, game);
      state.netVersion = game.net.version;
      state.routeCache.clear();
    }
  }

  function routePoints(game, route) {
    const key = `${route.id}:${route.stops.join(',')}`;
    if (state.routeCache.has(key)) return state.routeCache.get(key);
    const pts = [];
    for (let s = 0; s < route.stops.length; s += 1) {
      const a = game.net.stations[route.stops[s]];
      const b = game.net.stations[route.stops[(s + 1) % route.stops.length]];
      const path = findPath(game, route.kind, tileIndex(a.x, a.y), tileIndex(b.x, b.y)) ?? [];
      for (const i of path) pts.push({ x: (i % MAP_W) * TILE + TILE / 2, y: Math.floor(i / MAP_W) * TILE + TILE / 2 });
    }
    state.routeCache.set(key, pts);
    return pts;
  }

  function visibleTiles(cam) {
    const a = screenToWorld(cam, 0, 0);
    const b = screenToWorld(cam, cam.w, cam.h);
    return {
      x0: Math.max(0, Math.floor(a.x / TILE) - 1), y0: Math.max(0, Math.floor(a.y / TILE) - 1),
      x1: Math.min(MAP_W - 1, Math.ceil(b.x / TILE) + 1), y1: Math.min(MAP_H - 1, Math.ceil(b.y / TILE) + 1),
    };
  }

  function drawWater(game, cam, t) {
    const v = visibleTiles(cam);
    for (let y = v.y0; y <= v.y1; y += 1) {
      for (let x = v.x0; x <= v.x1; x += 1) {
        const tt = game.map.terrain[tileIndex(x, y)];
        if (!isWater(tt)) continue;
        const h = hash2(x, y, 77);
        const phase = Math.sin(t * (1.2 + h) + h * 40);
        if (phase > 0.55) {
          ctx.fillStyle = `rgba(255,255,255,${(phase - 0.55) * 1.6})`;
          ctx.fillRect(x * TILE + h * 22 + 3, y * TILE + hash2(y, x, 5) * 24 + 4, 7, 1.6);
        }
        if (tt === T.SEA && h > 0.5) {
          const wx = x * TILE + ((t * 6 + h * 32) % 32);
          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(wx, y * TILE + 18, 6, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
      }
    }
  }

  function drawClouds(t) {
    ctx.fillStyle = 'rgba(30,60,90,0.07)';
    for (let k = 0; k < 4; k += 1) {
      const x = ((t * 9 + k * 470) % (MAP_W * TILE + 400)) - 200;
      const y = 120 + k * 210;
      ctx.beginPath();
      ctx.ellipse(x, y, 90, 34, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 60, y + 12, 60, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRoutes(game, view, t) {
    for (const route of game.routes) {
      if (route.removed) continue;
      const pts = routePoints(game, route);
      if (pts.length < 2) continue;
      const selected = view.selectedRoute === route.id;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (const p of pts) ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = route.color;
      ctx.globalAlpha = selected ? 0.45 : 0.22;
      ctx.lineWidth = selected ? 14 : 10;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.globalAlpha = selected ? 1 : 0.8;
      ctx.lineWidth = selected ? 3.5 : 2.4;
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -t * 22;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }

  function tileBox(x, y, fill, stroke) {
    ctx.fillStyle = fill;
    ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.strokeRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
    }
  }

  function drawToolOverlay(game, view, t) {
    const tool = view.tool;
    if (view.preview) {
      const blocked = new Set();
      for (const { x, y } of view.preview.tiles) {
        const i = tileIndex(x, y);
        const ok = view.preview.build.includes(i) || game.net[view.preview.layer][i];
        if (!ok) blocked.add(i);
        tileBox(x, y, ok ? 'rgba(80,255,140,0.32)' : 'rgba(255,60,60,0.4)', ok ? 'rgba(255,255,255,0.8)' : '#ff3b3b');
      }
    }
    if (tool === 'factory' || view.plotMenu !== null) {
      for (const plot of game.map.plots) {
        if (plot.built !== null) continue;
        ctx.strokeStyle = `rgba(255,255,255,${0.6 + Math.sin(t * 5) * 0.4})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(plot.x * TILE - 2, plot.y * TILE - 2, plot.w * TILE + 4, plot.h * TILE + 4);
      }
    }
    if (tool === 'route') {
      for (const st of game.net.stations) {
        if (st.removed) continue;
        const inDraft = view.draft.includes(st.id);
        ctx.strokeStyle = inDraft ? '#ffd23f' : 'rgba(255,255,255,0.85)';
        ctx.lineWidth = inDraft ? 4 : 2;
        ctx.beginPath();
        ctx.arc(st.x * TILE + 16, st.y * TILE + 16, 20 + Math.sin(t * 4) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (view.draft.length > 1) {
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        view.draft.forEach((id, k) => {
          const st = game.net.stations[id];
          if (k === 0) ctx.moveTo(st.x * TILE + 16, st.y * TILE + 16);
          else ctx.lineTo(st.x * TILE + 16, st.y * TILE + 16);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    if (view.anchor) {
      const grow = 3 + Math.sin(t * 6) * 2;
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(view.anchor.x * TILE - grow, view.anchor.y * TILE - grow, TILE + grow * 2, TILE + grow * 2);
    }
    const h = view.hover;
    if (!h || view.preview) return;
    if (['station', 'stop', 'dock'].includes(tool)) {
      ctx.fillStyle = 'rgba(255,230,90,0.12)';
      ctx.fillRect((h.x - STATION_RADIUS) * TILE, (h.y - STATION_RADIUS) * TILE, (STATION_RADIUS * 2 + 1) * TILE, (STATION_RADIUS * 2 + 1) * TILE);
      ctx.strokeStyle = 'rgba(255,230,90,0.8)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.strokeRect((h.x - STATION_RADIUS) * TILE, (h.y - STATION_RADIUS) * TILE, (STATION_RADIUS * 2 + 1) * TILE, (STATION_RADIUS * 2 + 1) * TILE);
      ctx.setLineDash([]);
    }
    if (tool !== 'select' && tool !== 'route' && tool !== 'factory') tileBox(h.x, h.y, view.hoverOk ? 'rgba(80,255,140,0.3)' : 'rgba(255,60,60,0.35)', view.hoverOk ? '#ffffff' : '#ff3b3b');
  }

  function label(text, sx, sy, bg, fg, size = 12) {
    ctx.font = `800 ${size}px "Trebuchet MS", system-ui, sans-serif`;
    const w = ctx.measureText(text).width + 12;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.roundRect(sx - w / 2 + 1, sy - size + 1, w, size + 7, 7);
    ctx.fill();
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(sx - w / 2, sy - size, w, size + 6, 7);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.fillText(text, sx, sy + 1);
    return w;
  }

  function drawLabels(game, cam, view) {
    const ui = Math.max(0.85, Math.min(1.15, cam.zoom));
    for (const ind of game.map.industries) {
      const s = worldToScreen(cam, (ind.x + ind.w / 2) * TILE, ind.y * TILE - 4);
      ctx.font = `800 ${Math.round(12 * ui)}px "Trebuchet MS", system-ui, sans-serif`;
      const half = ctx.measureText(ind.name).width / 2 + 20;
      s.x = keepOnScreen(cam, s.x, half, false);
      const w = label(ind.name, s.x, s.y - 4, 'rgba(255,255,255,0.94)', '#1d2433', Math.round(12 * ui));
      const produced = { lumber: 'wood', mine: 'ore', farm: 'grain', sawmill: 'planks', foundry: 'steel', city: 'pax', port: 'pax' }[ind.kind];
      if (produced) drawCargoGlyph(ctx, produced, s.x - w / 2 - 2, s.y - 2, 7 * ui);
    }
    if (cam.zoom < 0.62) return;
    for (const st of game.net.stations) {
      if (st.removed) continue;
      const s = worldToScreen(cam, st.x * TILE + 16, st.y * TILE - 2);
      const waiting = Math.round(Object.values(st.waiting).reduce((a, b) => a + b, 0));
      const showName = cam.zoom >= 1.25 || view.selected?.type === 'station' && view.selected.id === st.id;
      const text = showName ? `${st.name}${waiting ? ` · ${waiting}` : ''}` : waiting ? `${waiting}` : '';
      if (!text) continue;
      ctx.font = `800 ${Math.round(10 * ui)}px "Trebuchet MS", system-ui, sans-serif`;
      s.x = keepOnScreen(cam, s.x, ctx.measureText(text).width / 2 + 8, false);
      label(text, s.x, s.y - 8, waiting > 120 ? '#ff6b3d' : '#1d2433', '#ffffff', Math.round(10 * ui));
    }
    for (const v of game.vehicles) {
      if (!v.cargo) continue;
      const p = vehiclePose(v);
      const s = worldToScreen(cam, p.x, p.y);
      drawCargoGlyph(ctx, v.cargo.type, s.x, s.y - 14 * ui, 6.5 * ui);
    }
  }

  function drawRain(cam, t) {
    ctx.strokeStyle = 'rgba(220,235,255,0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let k = 0; k < 120; k += 1) {
      const x = (hash2(k, 1, 3) * cam.w + t * 60) % cam.w;
      const y = (hash2(k, 2, 3) * cam.h + t * 700) % cam.h;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 12);
    }
    ctx.stroke();
  }

  function draw(game, cam, view, fx, t) {
    refreshCaches(game);
    const d = state.dpr;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = '#1b7fc4';
    ctx.fillRect(0, 0, cam.w, cam.h);
    ctx.setTransform(d * cam.zoom, 0, 0, d * cam.zoom, d * (cam.w / 2 - cam.x * cam.zoom), d * (cam.h / 2 - cam.y * cam.zoom));
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(terrain, 0, 0, MAP_W * TILE, MAP_H * TILE);
    drawWater(game, cam, t);
    ctx.drawImage(network, 0, 0, MAP_W * TILE, MAP_H * TILE);
    drawRoutes(game, view, t);
    for (const depot of game.net.depots) drawDepot(ctx, depot);
    const things = [];
    for (const plot of game.map.plots) if (plot.built === null) things.push({ y: plot.y + 2, draw: () => drawPlot(ctx, plot, t, view.plotMenu === plot.id) });
    for (const ind of game.map.industries) things.push({ y: ind.y + ind.h, draw: () => drawIndustry(ctx, ind, t) });
    for (const house of game.map.houses) things.push({ y: house.y + 1, draw: () => drawHouse(ctx, house) });
    if (game.map.lighthouse) things.push({ y: game.map.lighthouse.y + 1, draw: () => drawLighthouse(ctx, game.map.lighthouse, t) });
    for (const st of game.net.stations) {
      if (st.removed) continue;
      things.push({ y: st.y + 0.6, draw: () => { drawStation(ctx, st, game); drawWaiting(ctx, st); } });
    }
    for (const v of game.vehicles) {
      const route = game.routes[v.routeId];
      things.push({ y: v.y / TILE + 0.5, draw: () => drawVehicle(ctx, v, route.color, t) });
    }
    things.sort((a, b) => a.y - b.y);
    for (const thing of things) thing.draw();
    drawWalkers(ctx, game, t);
    if (view.selected) {
      const sel = view.selected;
      let box = null;
      if (sel.type === 'station') {
        const st = game.net.stations[sel.id];
        box = [st.x * TILE, st.y * TILE, TILE, TILE];
      } else if (sel.type === 'industry') {
        const ind = game.map.industries[sel.id];
        box = [ind.x * TILE, ind.y * TILE, ind.w * TILE, ind.h * TILE];
      } else if (sel.type === 'vehicle') {
        const v = game.vehicles.find((o) => o.id === sel.id);
        if (v) box = [v.x - 18, v.y - 18, 36, 36];
      }
      if (box) {
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 5]);
        ctx.lineDashOffset = -t * 20;
        ctx.strokeRect(...box);
        ctx.setLineDash([]);
      }
    }
    drawPuffs(ctx, fx);
    drawClouds(t);
    drawToolOverlay(game, view, t);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    drawLabels(game, cam, view);
    if (game.market.storm > 0) drawRain(cam, t);
    if (view.preview && view.previewScreen) {
      const p = view.preview;
      const afford = p.cost <= game.money || game.mode === 'sandbox';
      label(p.build.length ? `$${p.cost.toLocaleString('en-US')} · ${p.build.length} tiles` : p.blocked ? 'Blocked' : 'Already built', view.previewScreen.x, view.previewScreen.y - 22, afford && p.build.length ? '#22b566' : '#e23b2e', '#ffffff', 13);
    }
    drawScreenFx(ctx, fx, cam);
  }

  return { draw, resize };
}
