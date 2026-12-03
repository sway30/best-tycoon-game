// The Fleet & Depot panel: every vehicle with its earnings and engine and capacity upgrades,
// routes with buy buttons, depot workshops, and the rail signalling status.
import { CARGO, DEPOT_UPGRADE, VEHICLES } from './config.js';
import { capacityOf, speedOf, upgradeCost, upgradeYield } from './vehicles.js';
import { buyButtons, routeSummary } from './inspector.js';
import { button, cargoChip, money, shortMoney } from './ui-kit.js';

function upgradeCell(game, v, which, level) {
  if (level >= 2) return '<span class="maxed">MAX</span>';
  return button(`${'●'.repeat(level)}${'○'.repeat(2 - level)} ${shortMoney(upgradeCost(v, which))}`, 'upgrade', `${v.id},${which}`, { cls: 'go mini', title: `Estimated +${money(upgradeYield(game, v, which))}/s at this route’s historical utilization` });
}

function vehicleRows(game) {
  return [...game.vehicles].sort((a, b) => b.profitYear - a.profitYear).map((v) => {
    const route = game.routes[v.routeId];
    const load = v.cargo ? cargoChip(v.cargo.type, `${v.cargo.amount}`) : v.state === 'broken' ? '<span class="down">broken</span>' : '<small>empty</small>';
    return `<tr><td><i class="dot" style="background:${route.color}"></i><b>${v.name}</b><small>${VEHICLES[v.model].kind} · ${speedOf(game, v).toFixed(1)} spd · cap ${capacityOf(game, v)}</small></td>
      <td title="${v.cargo ? CARGO[v.cargo.type].name : ''}">${load}</td><td class="${v.profitYear >= 0 ? 'up' : 'down'}">${money(v.profitYear)}</td>
      <td>${upgradeCell(game, v, 'engine', v.engine)}</td><td>${upgradeCell(game, v, 'capacity', v.capLevel)}</td><td>${button('Sell', 'sell', String(v.id), { cls: 'danger mini' })}</td></tr>`;
  }).join('');
}

function depotRows(game) {
  return game.net.depots.map((d, k) => {
    const next = DEPOT_UPGRADE[d.level + 1];
    return `<div class="depot-row"><span><b>${d.kind === 'rail' ? 'Rail' : 'Road'} depot ${k + 1}</b> <small>workshop ${d.level}/2</small></span>${next === undefined ? '<span class="maxed">MAX</span>' : button(`Upgrade ${shortMoney(next)}`, 'depotup', String(d.id), { cls: 'go mini' })}</div>`;
  }).join('') || '<small>No depots yet.</small>';
}

export function renderFleet(app) {
  const { game } = app;
  const routes = game.routes.filter((r) => !r.removed);
  const signals = game.research.done.has('signals');
  const table = game.vehicles.length
    ? `<table class="fleet"><tr><th>Vehicle</th><th>Load</th><th>Year profit</th><th>Engine</th><th>Capacity</th><th></th></tr>${vehicleRows(game)}</table>`
    : '<p class="warn">Your fleet is empty. Create a route with the Route tool (L), then buy here.</p>';
  return `<h3>Fleet &amp; Depot upgrades <small>${game.vehicles.length} vehicles</small></h3>
    <div class="fleet-scroll" data-scroll="fleet">${table}</div>
    <div class="signals ${signals ? 'good' : ''}">Automated signals: <b>${signals ? 'ON · 2 loading bays, trains +10%' : 'not installed'}</b>${signals ? '' : button('Research', 'open', 'research', { cls: 'mini' })}</div>
    <div class="depots">${depotRows(game)}</div>
    <h3>Routes</h3><div class="route-list">${routes.map((r) => `<div class="route-card">${routeSummary(app, r)}${buyButtons(app, r)}</div>`).join('') || '<small>No routes yet.</small>'}</div>`;
}
