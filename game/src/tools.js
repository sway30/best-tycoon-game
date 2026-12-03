// What a click, tap or drag on the map does with the tool in hand: select things, lay rail and
// road lines (drag, or tap one end then the other), place stations, docks and depots, open the
// factory menu on a plot, pick route stops and bulldoze.
import { TILE } from './config.js';
import { buildLine, bulldoze, depotPlan, placeDepot, placeStation, planLine, plotAt, stationPlan, trackTileCost } from './construction.js';
import { dust, popup } from './fx.js';
import { inMap, tileIndex } from './mapgen.js';
import { vehiclePose } from './sprites.js';
import { money } from './ui-kit.js';

export const LINE_TOOLS = ['rail', 'road'];

export function tileOf(world) {
  return { x: Math.floor(world.x / TILE), y: Math.floor(world.y / TILE) };
}

function done(app, tile, result, sound = 'build') {
  const x = (tile.x + 0.5) * TILE;
  const y = (tile.y + 0.5) * TILE;
  if (!result.ok) {
    app.audio.play('error');
    app.ui.toast(result.why, 'bad', 3);
    return false;
  }
  app.audio.play(sound);
  dust(app.fx, x, y);
  if (result.cost) popup(app.fx, x, y, `−${money(result.cost)}`, '#ff8a70', 16);
  return true;
}

export function hitTest(app, world) {
  const { game } = app;
  const vehicle = game.vehicles.find((v) => {
    const p = vehiclePose(v);
    return Math.hypot(p.x - world.x, p.y - world.y) < Math.max(15, 20 / app.cam.zoom);
  });
  if (vehicle) return { type: 'vehicle', id: vehicle.id };
  const tile = tileOf(world);
  if (!inMap(tile.x, tile.y)) return null;
  const i = tileIndex(tile.x, tile.y);
  if (game.net.stationAt[i] >= 0) return { type: 'station', id: game.net.stationAt[i] };
  if (game.net.depotAt[i] >= 0) return { type: 'depot', id: game.net.depotAt[i] };
  const ref = game.map.occ[i];
  if (ref?.type === 'industry') return { type: 'industry', id: ref.id };
  if (ref?.type === 'plot') return { type: 'plot', id: ref.id };
  return null;
}

export function select(app, picked) {
  app.view.selected = picked;
  app.view.plotMenu = picked?.type === 'plot' ? picked.id : null;
  app.view.selectedRoute = picked?.type === 'vehicle' ? app.game.vehicles.find((v) => v.id === picked.id)?.routeId ?? null : picked?.type === 'route' ? picked.id : null;
}

export function setTool(app, tool) {
  const { view } = app;
  view.tool = tool;
  view.anchor = null;
  view.preview = null;
  view.draft = [];
  select(app, null);
  app.hint = {
    rail: 'Drag to lay rail, or tap the start then the end.', road: 'Drag to lay road, or tap the start then the end.',
    station: 'Tap a rail tile next to an industry.', stop: 'Tap a road tile next to an industry.', dock: 'Tap water that touches the shore.',
    depot: 'Tap a track or road tile.', factory: 'Tap an empty plot.', route: 'Tap stations in order, then Create route.', bulldoze: 'Tap track, a depot or an unused station.',
  }[tool] ?? '';
}

export function previewLine(app, from, to, screen) {
  app.view.preview = planLine(app.game, app.view.tool, from.x, from.y, to.x, to.y);
  app.view.previewScreen = screen;
}

export function clearPreview(app) {
  app.view.preview = null;
  app.view.previewScreen = null;
}

export function commitLine(app, from, to) {
  const plan = planLine(app.game, app.view.tool, from.x, from.y, to.x, to.y);
  clearPreview(app);
  if (!done(app, to, buildLine(app.game, plan))) return false;
  if (plan.blocked) app.ui.toast(`${plan.blocked} blocked ${plan.blocked === 1 ? 'tile was' : 'tiles were'} skipped.`, 'warn', 3);
  return true;
}

function tapLine(app, tile) {
  const { view } = app;
  const anchor = view.anchor;
  if (!anchor) {
    view.anchor = tile;
    app.hint = 'Now tap the far end of the line.';
    app.audio.play('click');
    return;
  }
  if (anchor.x === tile.x && anchor.y === tile.y) {
    view.anchor = null;
    return;
  }
  if (commitLine(app, anchor, tile)) view.anchor = tile;
  app.hint = 'Tap again to extend, or tap the marker to stop.';
}

function tapRoute(app, tile) {
  const { game, view } = app;
  if (!inMap(tile.x, tile.y)) return;
  const id = game.net.stationAt[tileIndex(tile.x, tile.y)];
  if (id < 0) {
    app.ui.toast('Route stops must be stations, truck stops or docks.', 'warn', 3);
    return;
  }
  const st = game.net.stations[id];
  if (view.draft.length && game.net.stations[view.draft[0]].kind !== st.kind) app.ui.toast('All stops on a route must be the same type.', 'bad', 3);
  else if (view.draft.includes(id)) view.draft = view.draft.filter((s) => s !== id);
  else if (view.draft.length < 4) {
    view.draft.push(id);
    view.selected = null;
    app.audio.play('click');
  }
}

/** A click or tap that was not a drag. */
export function tapTile(app, world) {
  const { game, view } = app;
  const tile = tileOf(world);
  const tool = view.tool;
  if (LINE_TOOLS.includes(tool)) tapLine(app, tile);
  else if (['station', 'stop', 'dock'].includes(tool)) {
    const result = placeStation(game, tool, tile.x, tile.y);
    if (done(app, tile, result) && !result.station.served.length) app.ui.toast('No industry within 3 tiles of this stop.', 'warn', 4);
  } else if (tool === 'depot') done(app, tile, placeDepot(game, tile.x, tile.y));
  else if (tool === 'bulldoze') done(app, tile, bulldoze(game, tile.x, tile.y), 'bulldoze');
  else if (tool === 'route') tapRoute(app, tile);
  else if (tool === 'factory') {
    const plot = plotAt(game, tile.x, tile.y);
    if (plot) select(app, { type: 'plot', id: plot.id });
    else app.ui.toast('Tap one of the glowing empty plots.', 'warn', 3);
  } else {
    const picked = hitTest(app, world);
    select(app, picked);
    if (picked) app.audio.play('click');
  }
}

/** The tile under the pointer, tinted green or red for whether the tool can act there. */
export function updateHover(app, tile, screen) {
  const { game, view } = app;
  if (!inMap(tile.x, tile.y)) {
    view.hover = null;
    return;
  }
  view.hover = tile;
  const tool = view.tool;
  if (LINE_TOOLS.includes(tool)) {
    view.hoverOk = trackTileCost(game, tool, tileIndex(tile.x, tile.y)) !== null;
    if (view.anchor) previewLine(app, view.anchor, tile, screen);
  } else if (['station', 'stop', 'dock'].includes(tool)) view.hoverOk = stationPlan(game, tool, tile.x, tile.y).ok;
  else if (tool === 'depot') view.hoverOk = depotPlan(game, tile.x, tile.y).ok;
  else view.hoverOk = true;
}
