// The side card for whatever is picked on the map: a station and its queue, an industry and its
// prices, a vehicle and its upgrades, a depot, an empty plot with the four factories you can
// build, a route, or the route builder while the Route tool is out.
import { quayPanel } from './quay-panel.js';
import { tenantGain } from './quay.js';
import { CARGO, DEPOT_UPGRADE, INDUSTRY, PLOT_BUILDINGS, VEHICLES } from './config.js';
import { priceMultiplier } from './market.js';
import { routeLength } from './network.js';
import { stationCapacity } from './industries.js';
import { capacityOf, freightRate, upgradeYield, modelsFor, spawnTileFor, upgradeCost } from './vehicles.js';
import { button, cargoChip, esc, icon, meter, money, ratingColor, shortMoney } from './ui-kit.js';

function card(title, body, sub = '') {
  return `<div class="card-head"><div><h2>${esc(title)}</h2>${sub ? `<small>${sub}</small>` : ''}</div>${button(icon('close', 12), 'deselect', '', { cls: 'sq', title: 'Close (Esc)' })}</div><div class="card-body" data-scroll="side">${body}</div>`;
}

const KIND_WORD = { rail: 'Rail station', truck: 'Truck stop', dock: 'Dock', train: 'train', ship: 'tugboat' };

export function buyButtons(app, route) {
  const { game } = app;
  const ready = spawnTileFor(game, route) !== null;
  if (!ready) return `<p class="warn">Place a ${route.kind === 'train' ? 'rail' : 'road'} depot on track linked to this line, then buy.</p>`;
  const peers = game.vehicles.filter(v => v.routeId === route.id);
  const average = peers.length ? peers.reduce((sum, v) => sum + freightRate(game, v), 0) / peers.length : 0;
  const forecast = average ? ` · line avg ${money(average)}/s` : ' · unrated line';
  return `<div class="row wrap">${modelsFor(game, route.kind).map((id) => button(`+ ${VEHICLES[id].name} <b>${shortMoney(VEHICLES[id].cost)}</b>${forecast}`, 'buy', `${route.id},${id}`, { cls: 'go', disabled: game.mode !== 'sandbox' && game.money < VEHICLES[id].cost })).join('')}</div>`;
}

function routeName(game, route) {
  return route.stops.map((id) => game.net.stations[id].name.replace(/ (Station|Truck Stop|Wharf)$/, '')).join(' → ');
}

export function routeSummary(app, route) {
  const { game } = app;
  const count = game.vehicles.filter((v) => v.routeId === route.id).length;
  const length = routeLength(game, route);
  return `<div class="route-line"><i style="background:${route.color}"></i><span><b>${route.name}</b> ${esc(routeName(game, route))}<br><small>${count} ${count === 1 ? 'vehicle' : 'vehicles'} · ${length === null ? '<span class="down">broken link</span>' : `${length} tiles`} · earned ${shortMoney(route.profitYear)} this year</small></span></div>`;
}

function station(app, id) {
  const { game } = app;
  const st = game.net.stations[id];
  const waiting = Object.entries(st.waiting).filter(([, n]) => n >= 1).map(([c, n]) => cargoChip(c, `${Math.round(n)} ${CARGO[c].name}`)).join(' ') || '<small>Nothing waiting.</small>';
  const served = st.served.map((i) => esc(game.map.industries[i].name)).join(', ') || '<span class="down">nothing in range</span>';
  const routes = game.routes.filter((r) => !r.removed && r.stops.includes(id)).map((r) => button(routeSummary(app, r), 'pickroute', String(r.id), { cls: 'plain' })).join('') || '<small>No route calls here yet. Use the Route tool (L).</small>';
  return card(st.name, `<p>Rating ${meter(st.rating, ratingColor(st.rating))} <b>${Math.round(st.rating * 100)}%</b></p>
    <p><small>Serves:</small> ${served}</p><p>${waiting}</p><p><small>Storage ${Math.round(stationCapacity(game, st))} per cargo · ${st.loading} loading · ${st.queue} queued</small></p>${routes}`, KIND_WORD[st.kind]);
}

function industry(app, id) {
  const { game } = app;
  const ind = game.map.industries[id];
  const def = INDUSTRY[ind.kind];

  const rows = [];
  if (def.produces) rows.push(`<p>Makes ${cargoChip(def.produces)} · last month <b>${ind.lastProduced}</b>, shipped <b>${ind.lastMoved}</b></p>`);
  if (def.converts) rows.push(`<p>Input stock: <b>${Math.round(ind.input)}</b></p>`);
  if (def.accepts.length) {
    rows.push(`<table class="prices"><tr><th>Buys</th><th>Price</th><th>Delivered</th></tr>${def.accepts.map((c) => {
      const m = priceMultiplier(game, ind, c);
      return `<tr><td>${cargoChip(c)}</td><td class="${m >= 1 ? 'up' : 'down'}">${Math.round(m * 100)}%</td><td>${Math.round(ind.delivered[c])}</td></tr>`;
    }).join('')}</table>`);
  }
  if (ind.kind === 'city') rows.push(`<p><small>Town size ${Math.floor(ind.growth) + 1}: supply it to grow.</small></p>`);
  if (ind.kind === 'windfarm') rows.push('<p>Cuts fuel costs by 12% for every vehicle.</p>');
  if (ind.kind === 'warehouse') rows.push('<p>Stations within 5 tiles gain +20% rating and storage.</p>');
  const served = game.net.stations.filter((st) => !st.removed && st.served.includes(id));
  rows.push(served.length ? `<p><small>Stations:</small> ${served.map((st) => button(esc(st.name), 'pick', `station,${st.id}`, { cls: 'plain link' })).join(' ')}</p>` : '<p class="warn">No station in range. Build one within 3 tiles.</p>');
  if (ind.kind === 'port') return card('Harbor exchange', quayPanel(game) + '<h3>Terminal trade</h3>' + rows.join(''), ind.name);
  return card(ind.name, rows.join(''), 'Industry');
}

function vehicle(app, id) {
  const { game } = app;
  const v = game.vehicles.find((o) => o.id === id);
  if (!v) return '';
  const model = VEHICLES[v.model];
  const route = game.routes[v.routeId];
  const load = v.cargo ? cargoChip(v.cargo.type, `${v.cargo.amount}/${capacityOf(game, v)} ${CARGO[v.cargo.type].name}`) : `<small>Empty (holds ${capacityOf(game, v)})</small>`;
  const upgrade = (which, level, label) => (level >= 2 ? `<span class="maxed">${label} MAX</span>` : button(`${label} ${level}/2 <b>${shortMoney(upgradeCost(v, which))}</b> · est. +${money(upgradeYield(game, v, which))}/s`, 'upgrade', `${v.id},${which}`, { cls: 'go' }));
  return card(v.name, `${routeSummary(app, route)}<p>${load}</p>
    <p>Profit this year <b class="up">${money(v.profitYear)}</b><br><small>Last year ${money(v.profitLast)} · ${v.trips} calls · upkeep $${model.upkeep + model.wage}/day</small></p>
    <p>${v.state === 'broken' ? '<span class="down">Broken down! Hire mechanics.</span>' : v.state === 'queue' ? 'Queuing for a loading bay.' : v.state === 'load' ? 'Loading.' : 'En route.'}</p>
    <div class="row wrap">${upgrade('engine', v.engine, 'Engine')}${upgrade('capacity', v.capLevel, 'Capacity')}${button(`Sell +${shortMoney(v.value)}`, 'sell', String(v.id), { cls: 'danger' })}</div>`, model.name);
}

function depot(app, id) {
  const { game } = app;
  const d = game.net.depots.find((o) => o.id === id);
  if (!d) return '';
  const next = DEPOT_UPGRADE[d.level + 1];
  const routes = game.routes.filter((r) => !r.removed && r.kind === (d.kind === 'rail' ? 'train' : 'truck'));
  return card(`${d.kind === 'rail' ? 'Rail' : 'Road'} depot`, `<p>Workshop level <b>${d.level}</b>/2: each level trims upkeep 12% and breakdowns 25%.</p>
    ${next === undefined ? '<span class="maxed">Workshop MAX</span>' : button(`Upgrade workshop <b>${shortMoney(next)}</b>`, 'depotup', String(d.id), { cls: 'go' })}
    ${routes.map((r) => `${routeSummary(app, r)}${buyButtons(app, r)}`).join('') || '<p><small>Create a route to buy vehicles.</small></p>'}`);
}

function plot(app, id) {
  const { game } = app;
  const p = game.map.plots[id];
  if (!p || p.built !== null) return '';
  const offers = PLOT_BUILDINGS.map((b) => button(`<span class="swatch swatch-${b.kind}"></span><span><b>${INDUSTRY[b.kind].name}</b><small>${b.pitch}</small><small>+${money(tenantGain(game.quay, b.kind))}/s quay dues</small></span><em>${shortMoney(b.cost)}</em>`, 'plotbuild', `${id},${b.kind}`, { cls: 'offer', disabled: game.mode !== 'sandbox' && game.money < b.cost })).join('');
  return card('Empty plot', offers, 'Choose what to build here');
}

function routeCard(app, id) {
  const route = app.game.routes[id];
  if (!route || route.removed) return '';
  const fleet = app.game.vehicles.filter((v) => v.routeId === id).map((v) => button(`${v.name} · ${shortMoney(v.profitYear)}`, 'pick', `vehicle,${v.id}`, { cls: 'plain link' })).join(' ');
  return card(route.name, `${routeSummary(app, route)}${buyButtons(app, route)}<p>${fleet}</p>${button('Close route', 'delroute', String(id), { cls: 'danger' })}`, `${KIND_WORD[route.kind]} route`);
}

function builder(app) {
  const { game, view } = app;
  const stops = view.draft.map((id, k) => `<li>${k + 1}. ${esc(game.net.stations[id].name)}</li>`).join('');
  const hint = view.draft.length === 0 ? 'Click 2 to 4 stations of the same type, in order.' : view.draft.length === 1 ? 'Now click the next stop.' : 'Add more stops, or create the route.';
  const routes = game.routes.filter((r) => !r.removed).map((r) => button(routeSummary(app, r), 'pickroute', String(r.id), { cls: 'plain' })).join('');
  return card('Route builder', `<p>${hint}</p><ol>${stops}</ol>
    <div class="row">${button('Create route', 'createroute', '', { cls: 'go', disabled: view.draft.length < 2 })}${button('Clear', 'cleardraft', '', { disabled: !view.draft.length })}</div>
    ${routes ? `<h3>Your routes</h3>${routes}` : ''}`);
}

const CARDS = { station, industry, vehicle, depot, plot, route: routeCard };

export function renderSide(app) {
  const { view } = app;
  if (view.tool === 'route' && view.selected?.type !== 'route') return builder(app);
  if (view.selected) return CARDS[view.selected.type](app, view.selected.id);
  if (view.tool === 'factory') {
    return card('Industrial plots', `<p>Tap a glowing plot to choose one of:</p>${PLOT_BUILDINGS.map((b) => `<p><b>${INDUSTRY[b.kind].name}</b> ${shortMoney(b.cost)}<br><small>${b.pitch}</small></p>`).join('')}`);
  }
  return '';
}
