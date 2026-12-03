// A scripted company built with the same construction and fleet calls a player uses: the
// attract-mode network behind the title screen, the screenshot scenes and the headless balance
// check. It finds cheap track paths, puts stations beside industries and buys a mixed fleet.
import { MAP_H, MAP_W } from './config.js';
import { buildLine, buildOnPlot, placeDepot, placeStation, trackTileCost } from './construction.js';
import { borrow } from './finance.js';
import { acceptContract } from './contracts.js';
import { hire } from './staff.js';
import { isWater, tileIndex } from './mapgen.js';
import { buyVehicle, createRoute, spawnTileFor } from './vehicles.js';
import { findPath } from './network.js';
import { runFor } from './sim.js';
import { DIRS } from './network.js';

/** Cheapest buildable path of tiles between two tiles for a layer (Dijkstra on construction cost). */
export function planTrackPath(game, layer, from, to) {
  const size = MAP_W * MAP_H;
  const dist = new Float64Array(size).fill(Infinity);
  const prev = new Int32Array(size).fill(-1);
  const a = tileIndex(from.x, from.y);
  const b = tileIndex(to.x, to.y);
  dist[a] = 0;
  const open = [a];
  while (open.length) {
    let bi = 0;
    for (let k = 1; k < open.length; k += 1) if (dist[open[k]] < dist[open[bi]]) bi = k;
    const cur = open[bi];
    open[bi] = open[open.length - 1];
    open.pop();
    if (cur === b) break;
    const cx = cur % MAP_W;
    const cy = (cur - cx) / MAP_W;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const ni = tileIndex(nx, ny);
      const c = trackTileCost(game, layer, ni);
      if (c === null) continue;
      const nd = dist[cur] + (c === 0 ? 20 : c) + 30;
      if (nd < dist[ni]) {
        if (dist[ni] === Infinity) open.push(ni);
        dist[ni] = nd;
        prev[ni] = cur;
      }
    }
  }
  if (prev[b] === -1 && a !== b) return null;
  const path = [b];
  for (let cur = b; cur !== a; cur = prev[cur]) path.push(prev[cur]);
  return path.reverse();
}

function layPath(game, layer, path) {
  const build = path.filter((i) => (trackTileCost(game, layer, i) ?? 0) > 0);
  const cost = build.reduce((sum, i) => sum + trackTileCost(game, layer, i), 0);
  return buildLine(game, { layer, build, cost, blocked: 0 });
}

/** A buildable land tile hugging an industry, preferring the side that faces `toward`. */
function besideIndustry(game, ind, layer, toward) {
  let best = null;
  for (let y = ind.y - 1; y <= ind.y + ind.h; y += 1) {
    for (let x = ind.x - 1; x <= ind.x + ind.w; x += 1) {
      if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue;
      const i = tileIndex(x, y);
      if (isWater(game.map.terrain[i]) || trackTileCost(game, layer, i) === null || game.net.stationAt[i] >= 0) continue;
      const score = Math.hypot(x - toward.x, y - toward.y);
      if (!best || score < best.score) best = { x, y, score };
    }
  }
  return best;
}

function dockNear(game, ind, otherDock) {
  let best = null;
  for (let y = ind.y - 3; y <= ind.y + ind.h + 2; y += 1) {
    for (let x = ind.x - 3; x <= ind.x + ind.w + 2; x += 1) {
      if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue;
      const i = tileIndex(x, y);
      if (!isWater(game.map.terrain[i]) || game.net.rail[i] || game.net.road[i] || game.net.stationAt[i] >= 0) continue;
      if (otherDock && !findPath(game, 'ship', i, tileIndex(otherDock.x, otherDock.y))) continue;
      const score = Math.hypot(x - (ind.x + ind.w / 2), y - (ind.y + ind.h / 2));
      if (!best || score < best.score) best = { x, y, score };
    }
  }
  return best;
}

function industry(game, kind) {
  return game.map.industries.find((ind) => ind.kind === kind);
}

function nearestPlot(game, ind) {
  const free = game.map.plots.filter((p) => p.built === null);
  free.sort((p, q) => Math.hypot(p.x - ind.x, p.y - ind.y) - Math.hypot(q.x - ind.x, q.y - ind.y));
  return free[0] ?? null;
}

/** Link two industries with a line and stations at each end; returns the two stations or null. */
function link(game, layer, indA, indB, reuse = {}) {
  const tool = layer === 'rail' ? 'station' : 'stop';
  const sa = reuse.a ?? besideIndustry(game, indA, layer, { x: indB.x, y: indB.y });
  const sb = reuse.b ?? besideIndustry(game, indB, layer, { x: indA.x, y: indA.y });
  if (!sa || !sb) return null;
  const path = planTrackPath(game, layer, sa, sb);
  if (!path) return null;
  layPath(game, layer, path);
  const stA = reuse.a ?? placeStation(game, tool, sa.x, sa.y).station;
  const stB = reuse.b ?? placeStation(game, tool, sb.x, sb.y).station;
  if (!stA || !stB) return null;
  const mid = path[Math.floor(path.length / 2)];
  return { a: stA, b: stB, mid };
}

function depotOn(game, tileI) {
  const x = tileI % MAP_W;
  const y = (tileI - x) / MAP_W;
  return placeDepot(game, x, y);
}

function fleet(game, stops, model, count) {
  const route = createRoute(game, stops.map((s) => s.id));
  for (let k = 0; k < count; k += 1) {
    buyVehicle(game, route, model);
    runFor(game, 1.1);
  }
  return route;
}

/** Build the showcase company on `game`, then let it run for `days`. */
export function buildShowcase(game, days = 120) {
  game.money += 250000;
  borrow(game);
  borrow(game);
  const mine = industry(game, 'mine');
  const lumber = industry(game, 'lumber');
  const farm = industry(game, 'farm');
  const city = industry(game, 'city');
  const port = industry(game, 'port');
  const foundryPlot = nearestPlot(game, mine);
  const foundry = foundryPlot && buildOnPlot(game, foundryPlot, 'foundry').industry;
  const sawPlot = nearestPlot(game, lumber);
  const sawmill = sawPlot && buildOnPlot(game, sawPlot, 'sawmill').industry;
  const windPlot = nearestPlot(game, port);
  if (windPlot) buildOnPlot(game, windPlot, 'windfarm');

  if (foundry) {
    const ore = link(game, 'rail', mine, foundry);
    const steel = ore && link(game, 'rail', foundry, port, { a: ore.b });
    if (ore && steel) {
      depotOn(game, ore.mid);
      fleet(game, [ore.a, ore.b, steel.b], 'steam', 3);
    }
  }
  if (sawmill) {
    const wood = link(game, 'road', lumber, sawmill);
    if (wood) {
      depotOn(game, wood.mid);
      fleet(game, [wood.a, wood.b], 'truck', 3);
      const planks = link(game, 'road', sawmill, city, { a: wood.b });
      if (planks) fleet(game, [planks.a, planks.b], 'truck', 2);
    }
  }
  const grain = link(game, 'road', farm, city);
  if (grain) {
    if (spawnTileFor(game, { kind: 'truck', stops: [grain.a.id] }) === null) depotOn(game, grain.mid);
    fleet(game, [grain.a, grain.b], 'truck', 3);
  }
  const portDock = dockNear(game, port, null);
  if (portDock) {
    const portSt = placeStation(game, 'dock', portDock.x, portDock.y).station;
    for (const target of [city, farm, sawmill, lumber]) {
      if (!target) continue;
      const spot = dockNear(game, target, portDock);
      if (!spot || Math.hypot(spot.x - portDock.x, spot.y - portDock.y) < 6) continue;
      const st = placeStation(game, 'dock', spot.x, spot.y).station;
      fleet(game, [portSt, st], 'tug', 2);
      break;
    }
  }
  hire(game, 'mechanic');
  hire(game, 'agent');
  game.money -= 250000;
  game.finance.month.expense.construction = 0;
  game.finance.month.expense.vehicles = 0;
  game.finance.quarter.expense.construction = 0;
  game.finance.quarter.expense.vehicles = 0;
  for (let d = 0; d < days; d += 1) {
    runFor(game, 1.6);
    if (game.contracts.open.length) {
      const c = game.contracts.open.find((x) => !x.accepted);
      if (c && game.contracts.open.filter((x) => x.accepted).length < 2) acceptContract(game, c);
    }
  }
  return game;
}
