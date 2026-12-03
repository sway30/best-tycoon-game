// The action table: one function for every button and shortcut, calling into the rules and
// answering with sound, effects and a notice. Arguments arrive as strings from data attributes.
import { clampCamera, zoomAt } from './camera.js';
import { buildOnPlot, upgradeDepot } from './construction.js';
import { acceptContract } from './contracts.js';
import { borrow, repay } from './finance.js';
import { dust, popup } from './fx.js';
import { startResearch } from './research.js';
import { dismiss, hire } from './staff.js';
import { select, setTool } from './tools.js';
import { buyVehicle, createRoute, deleteRoute, sellVehicle, upgradeVehicle } from './vehicles.js';
import { routeLength } from './network.js';
import { routeCarries } from './industries.js';
import { money } from './ui-kit.js';
import { TILE } from './config.js';

import { fitQuay, loadExpress } from './quay.js';

export function createActions(app, host) {
  const say = (text, kind = 'info') => app.ui.toast(text, kind, 3.5);
  const fail = (text) => {
    app.audio.play('error');
    say(text, 'bad');
  };
  const check = (ok, sound, why) => {
    if (ok) app.audio.play(sound);
    else fail(why);
  };
  const vehicle = (id) => app.game.vehicles.find((v) => v.id === Number(id));

  const actions = {
    quay() {
      const port = app.game.map.industries.find(i => i.kind === 'port');
      setTool(app, 'select');
      select(app, { type: 'industry', id: port.id });
    },
    express() {
      if (app.game.time.speed && (!app.game.outcome || app.game.outcome.continued)) loadExpress(app.game);
    },
    fitquay(id) {
      if (!fitQuay(app.game, id)) return;
      const port = app.game.map.industries.find(i => i.kind === 'port');
      dust(app.fx, port.x * TILE, port.y * TILE);
      app.audio.play('build');
    },
    lease(id) {
      const plot = app.game.map.plots[Number(id)];
      app.cam.x = (plot.x + 1) * TILE;
      app.cam.y = (plot.y + 1) * TILE;
      clampCamera(app.cam);
      select(app, { type: 'plot', id: plot.id });
    },
    newgame: (mode) => host.newGame(mode),
    quit: () => host.showTitle(),
    successor() {
      if (app.game.mode === 'campaign' && app.game.outcome?.won) {
        host.newGame('campaign', app.game.quay.legacy + 1);
      }
    },
    continue() {
      app.game.outcome.continued = true;
    },
    tool(id) {
      setTool(app, app.view.tool === id ? 'select' : id);
      app.audio.play('click');
    },
    speed(s) {
      app.game.time.speed = Number(s);
      app.audio.play('click');
    },
    togglepause() {
      actions.speed(app.game.time.speed ? 0 : 1);
    },
    open(id) {
      if (app.screen !== 'play') return;
      if (!app.modal) app.resumeSpeed = app.game.time.speed;
      app.modal = id;
      app.game.time.speed = 0;
      app.audio.play('click');
    },
    close() {
      if (!app.modal) return;
      app.modal = null;
      app.game.time.speed = app.resumeSpeed;
      app.audio.play('click');
    },
    toggle(id) {
      if (app.modal === id) actions.close();
      else actions.open(id);
    },
    escape() {
      if (app.modal) actions.close();
      else if (app.view.anchor) {
        app.view.anchor = null;
        app.view.preview = null;
      } else if (app.view.selected) select(app, null);
      else setTool(app, 'select');
    },
    mute() {
      say(app.audio.toggleMute() ? 'Sound off' : 'Sound on');
    },
    zoom(direction) {
      zoomAt(app.cam, app.cam.w / 2, app.cam.h / 2, direction === 'in' ? 1.25 : 0.8);
    },
    deselect() {
      if (app.view.tool !== 'select') setTool(app, 'select');
      select(app, null);
    },
    pick: (type, id) => select(app, { type, id: Number(id) }),
    pickroute: (id) => {
      if (app.modal) actions.close();
      app.view.draft = [];
      select(app, { type: 'route', id: Number(id) });
    },
    hidechecklist() {
      app.checklistHidden = true;
    },
    cleardraft() {
      app.view.draft = [];
    },
    createroute() {
      const { game, view } = app;
      if (view.draft.length < 2) return;
      const probe = { kind: { rail: 'train', truck: 'truck', dock: 'ship' }[game.net.stations[view.draft[0]].kind], stops: view.draft };
      if (routeLength(game, probe) === null) {
        fail('Those stops are not all connected. Finish the line first.');
        return;
      }
      const route = createRoute(game, view.draft);
      view.draft = [];
      app.audio.play('build');
      select(app, { type: 'route', id: route.id });
      if (routeCarries(game, route.stops)) say(`${route.name} created. Now buy it a vehicle.`, 'good');
      else app.ui.toast(`${route.name} has nothing to carry: no stop buys what another makes. Check the industry prices.`, 'warn', 8);
    },
    buy(routeId, model) {
      const result = buyVehicle(app.game, app.game.routes[Number(routeId)], model);
      if (!result.ok) {
        fail(result.why);
        return;
      }
      app.audio.play(result.vehicle.kind === 'ship' ? 'horn' : result.vehicle.kind === 'train' ? 'whistle' : 'truck');
      dust(app.fx, result.vehicle.x, result.vehicle.y);
      say(`${result.vehicle.name} is on the way.`, 'good');
    },
    delroute(id) {
      deleteRoute(app.game, app.game.routes[Number(id)]);
      select(app, null);
      app.audio.play('bulldoze');
    },
    upgrade(id, which) {
      const v = vehicle(id);
      check(v && upgradeVehicle(app.game, v, which), 'research', 'Not enough cash for that upgrade.');
    },
    sell(id) {
      const v = vehicle(id);
      if (!v) return;
      say(`Sold ${v.name} for ${money(v.value)}.`);
      sellVehicle(app.game, v);
      if (app.view.selected?.type === 'vehicle') select(app, null);
      app.audio.play('coin');
    },
    depotup(id) {
      const depot = app.game.net.depots.find((d) => d.id === Number(id));
      const result = upgradeDepot(app.game, depot);
      check(result.ok, 'research', result.why);
    },
    plotbuild(plotId, kind) {
      const plot = app.game.map.plots[Number(plotId)];
      const result = buildOnPlot(app.game, plot, kind);
      if (!result.ok) {
        fail(result.why);
        return;
      }
      app.audio.play('build');
      const x = (plot.x + 1) * TILE;
      const y = (plot.y + 1) * TILE;
      dust(app.fx, x, y);
      popup(app.fx, x, y - 20, `−${money(result.cost)}`, '#ff8a70', 18);
      select(app, { type: 'industry', id: result.industry.id });
    },
    research: (id) => check(startResearch(app.game, id), 'research', 'Cannot start that research now.'),
    accept(id) {
      const contract = app.game.contracts.open.find((c) => c.id === Number(id));
      check(contract && acceptContract(app.game, contract), 'coin', 'You can hold three contracts at most.');
    },
    hire: (role) => check(hire(app.game, role), 'coin', 'No more openings for that role.'),
    fire: (role) => check(dismiss(app.game, role), 'click', 'Nobody to let go.'),
    borrow: () => check(borrow(app.game), 'coin', 'The bank will not lend more.'),
    repay: () => check(repay(app.game), 'click', 'Not enough cash to repay.'),
  };
  return actions;
}
