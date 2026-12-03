// Building things: pricing and laying rail and road lines (forest cleared, hills dearer, bridges
// over the river), stations, truck stops, docks and depots, factories on the industrial plots,
// depot workshop upgrades, and the bulldozer. Every function answers {ok, why, cost}.
import { COST, DEPOT_UPGRADE, INDUSTRY, PLOT_BUILDINGS, T, TILE } from './config.js';
import { pay } from './finance.js';
import { createIndustry } from './industries.js';
import { charter, DUES } from './quay.js';
import { claimFootprint, inMap, isWater, tileIndex } from './mapgen.js';
import { registerBuyer } from './market.js';
import { DIRS, addDepot, addStation, refreshCatchments, setTrack } from './network.js';

function researchFactor(game) {
  return game.research.done.has('bridges') ? 0.8 : 1;
}

/** Price of one rail or road tile, 0 if already there, null where it cannot go. */
export function trackTileCost(game, layer, i) {
  const t = game.map.terrain[i];
  if (t === T.SEA || game.map.occ[i]) return null;
  if (game.net.stationAt[i] >= 0 || game.net.depotAt[i] >= 0) return game.net[layer][i] ? 0 : null;
  if (game.net[layer][i]) return 0;
  if (t === T.RIVER) return Math.round((layer === 'rail' ? COST.railBridge : COST.roadBridge) * (game.research.done.has('bridges') ? 0.5 : 1));
  let cost = layer === 'rail' ? COST.rail : COST.road;
  if (t === T.HILL) cost *= COST.hillFactor;
  if (t === T.FIELD || t === T.SAND) cost *= 1.1;
  if (t === T.FOREST) cost += COST.clearForest;
  return Math.round(cost * researchFactor(game));
}

/** The L-shaped run of tiles a drag from (x0,y0) to (x1,y1) lays: along the longer axis first. */
export function linePath(x0, y0, x1, y1) {
  const tiles = [];
  const horizontalFirst = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
  const push = (x, y) => {
    if (inMap(x, y)) tiles.push({ x, y });
  };
  if (horizontalFirst) {
    for (let x = x0; x !== x1 + Math.sign(x1 - x0 || 1); x += Math.sign(x1 - x0 || 1)) push(x, y0);
    for (let y = y0 + Math.sign(y1 - y0); y1 !== y0 && y !== y1 + Math.sign(y1 - y0); y += Math.sign(y1 - y0)) push(x1, y);
  } else {
    for (let y = y0; y !== y1 + Math.sign(y1 - y0 || 1); y += Math.sign(y1 - y0 || 1)) push(x0, y);
    for (let x = x0 + Math.sign(x1 - x0); x1 !== x0 && x !== x1 + Math.sign(x1 - x0); x += Math.sign(x1 - x0)) push(x, y1);
  }
  return tiles;
}

export function planLine(game, layer, x0, y0, x1, y1) {
  const tiles = linePath(x0, y0, x1, y1);
  let cost = 0;
  let blocked = 0;
  const build = [];
  for (const { x, y } of tiles) {
    const i = tileIndex(x, y);
    const c = trackTileCost(game, layer, i);
    if (c === null) blocked += 1;
    else if (c > 0) {
      cost += c;
      build.push(i);
    }
  }
  return { layer, tiles, build, cost, blocked };
}

export function buildLine(game, plan) {
  if (plan.build.length === 0) return { ok: false, why: plan.blocked ? 'Blocked' : 'Already built' };
  if (!pay(game, 'construction', plan.cost)) return { ok: false, why: 'Not enough cash' };
  for (const i of plan.build) {
    if (game.map.terrain[i] === T.FOREST) {
      game.map.terrain[i] = T.GRASS;
      game.terrainDirty = true;
    }
    setTrack(game, plan.layer, i, true);
  }
  game.stats.built += plan.build.length;
  return { ok: true, cost: plan.cost };
}

function hasLandNeighbour(game, x, y) {
  return DIRS.some(([dx, dy]) => inMap(x + dx, y + dy) && !isWater(game.map.terrain[tileIndex(x + dx, y + dy)]));
}

/** What a station placed here would be: rail station, truck stop or dock, with its price. */
export function stationPlan(game, tool, x, y) {
  if (!inMap(x, y)) return { ok: false, why: 'Off the map' };
  const i = tileIndex(x, y);
  if (game.net.stationAt[i] >= 0 || game.net.depotAt[i] >= 0) return { ok: false, why: 'Already built here' };
  if (tool === 'station') return game.net.rail[i] && !isWater(game.map.terrain[i]) ? { ok: true, kind: 'rail', cost: COST.station } : { ok: false, why: 'Place on a rail track' };
  if (tool === 'stop') return game.net.road[i] && !isWater(game.map.terrain[i]) ? { ok: true, kind: 'truck', cost: COST.truckStop } : { ok: false, why: 'Place on a road' };
  const water = isWater(game.map.terrain[i]) && !game.net.rail[i] && !game.net.road[i];
  return water && hasLandNeighbour(game, x, y) ? { ok: true, kind: 'dock', cost: COST.dock } : { ok: false, why: 'Place on water by the shore' };
}

export function placeStation(game, tool, x, y) {
  const plan = stationPlan(game, tool, x, y);
  if (!plan.ok) return plan;
  if (!pay(game, 'construction', plan.cost)) return { ok: false, why: 'Not enough cash' };
  const st = addStation(game, plan.kind, x, y);
  return { ok: true, cost: plan.cost, station: st };
}

export function depotPlan(game, x, y) {
  if (!inMap(x, y)) return { ok: false, why: 'Off the map' };
  const i = tileIndex(x, y);
  if (game.net.stationAt[i] >= 0 || game.net.depotAt[i] >= 0) return { ok: false, why: 'Already built here' };
  if (isWater(game.map.terrain[i])) return { ok: false, why: 'Not on a bridge' };
  if (game.net.rail[i]) return { ok: true, kind: 'rail', cost: COST.depot };
  if (game.net.road[i]) return { ok: true, kind: 'road', cost: Math.round(COST.depot * 0.6) };
  return { ok: false, why: 'Place on a track or road' };
}

export function placeDepot(game, x, y) {
  const plan = depotPlan(game, x, y);
  if (!plan.ok) return plan;
  if (!pay(game, 'construction', plan.cost)) return { ok: false, why: 'Not enough cash' };
  return { ok: true, cost: plan.cost, depot: addDepot(game, plan.kind, x, y) };
}

export function upgradeDepot(game, depot) {
  const next = DEPOT_UPGRADE[depot.level + 1];
  if (next === undefined) return { ok: false, why: 'Workshop maxed' };
  if (!pay(game, 'construction', next)) return { ok: false, why: 'Not enough cash' };
  depot.level += 1;
  return { ok: true, cost: next };
}

export function plotAt(game, x, y) {
  if (!inMap(x, y)) return null;
  const ref = game.map.occ[tileIndex(x, y)];
  return ref && ref.type === 'plot' ? game.map.plots[ref.id] : null;
}

export function buildOnPlot(game, plot, kind) {
  const offer = PLOT_BUILDINGS.find((b) => b.kind === kind);
  if (!offer || plot.built !== null) return { ok: false, why: 'Plot taken' };
  if (!pay(game, 'construction', offer.cost)) return { ok: false, why: 'Not enough cash' };
  const ind = createIndustry(game.map.industries.length, kind, plot.x, plot.y, INDUSTRY[kind].name);
  game.map.industries.push(ind);
  plot.built = ind.id;
  const previous = charter(game.quay);
  game.quay.tenants++;
  game.quay.base += DUES[kind];
  if (charter(game.quay) !== previous) {
    game.notify(charter(game.quay) + ' awarded!', 'good');
    game.fx.push({ type: 'charter', x: plot.x * TILE, y: plot.y * TILE });
  }
  claimFootprint(game.map, plot.x, plot.y, plot.w, plot.h, { type: 'industry', id: ind.id });
  if (INDUSTRY[kind].accepts.length) registerBuyer(game, ind);
  refreshCatchments(game);
  game.terrainDirty = true;
  game.notify(`${ind.name} opened for business.`, 'good');
  return { ok: true, cost: offer.cost, industry: ind };
}

export function bulldoze(game, x, y) {
  if (!inMap(x, y)) return { ok: false, why: 'Off the map' };
  const i = tileIndex(x, y);
  const sid = game.net.stationAt[i];
  if (sid >= 0) {
    if (game.net.stations[sid].routes > 0) return { ok: false, why: 'A route still calls here' };
    game.net.stationAt[i] = -1;
    game.net.stations[sid].removed = true;
    game.net.version += 1;
    return { ok: true, cost: 0 };
  }
  if (game.net.depotAt[i] >= 0) {
    game.net.depots = game.net.depots.filter((d) => d.id !== game.net.depotAt[i]);
    game.net.depotAt[i] = -1;
    game.net.version += 1;
    return { ok: true, cost: 0 };
  }
  const layer = game.net.rail[i] ? 'rail' : game.net.road[i] ? 'road' : null;
  if (!layer) return { ok: false, why: 'Nothing to clear' };
  if (game.vehicles.some((v) => v.path.includes(i))) return { ok: false, why: 'Vehicles are using it' };
  setTrack(game, layer, i, false);
  game.money += Math.round((layer === 'rail' ? COST.rail : COST.road) * COST.bulldozeRefund);
  return { ok: true, cost: 0 };
}
