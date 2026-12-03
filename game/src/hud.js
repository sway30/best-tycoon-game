// The one clear strip across the top holding money, day, time speed, stock waiting, company value
// and the goal, and the build toolbar along the bottom with every tool's price on it.
import { COST, DAY_SECONDS, DAYS_PER_MONTH, PLOT_BUILDINGS, SEASONS, CARGO_IDS } from './config.js';
import { sailing } from './quay.js';
import { companyValue, dateLabel } from './finance.js';
import { seasonIndex } from './industries.js';
import { button, icon, money, shortMoney } from './ui-kit.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const TOOLS = [
  { id: 'select', label: 'Select', key: 'V', cost: 'Inspect' },
  { id: 'rail', label: 'Rail', key: 'R', cost: `$${COST.rail}/tile` },
  { id: 'road', label: 'Road', key: 'H', cost: `$${COST.road}/tile` },
  { id: 'station', label: 'Station', key: 'S', cost: shortMoney(COST.station) },
  { id: 'stop', label: 'Truck Stop', key: 'T', cost: shortMoney(COST.truckStop) },
  { id: 'dock', label: 'Dock', key: 'K', cost: shortMoney(COST.dock) },
  { id: 'depot', label: 'Depot', key: 'D', cost: shortMoney(COST.depot) },
  { id: 'factory', label: 'Factory', key: 'F', cost: `${shortMoney(Math.min(...PLOT_BUILDINGS.map((b) => b.cost)))}+` },
  { id: 'route', label: 'Route', key: 'L', cost: 'Assign' },
  { id: 'bulldoze', label: 'Clear', key: 'X', cost: 'Refund' },
];

export function stockWaiting(game) {
  return Math.round(game.net.stations.reduce((sum, st) => sum + CARGO_IDS.reduce((a, c) => a + st.waiting[c], 0), 0));
}

const SPEED_ICONS = ['pause', 'play', 'fast', 'faster'];

export function renderHud(app) {
  const { game } = app;
  const day = Math.floor(game.time.day);
  const date = dateLabel(day);
  const value = companyValue(game);
  const previous = game.finance.months.at(-1);
  const income = previous ? previous.income : game.finance.month.income;
  const period = previous ? DAYS_PER_MONTH : Math.max(1, game.time.day);
  const trafficRate = (income.cargo + income.passengers + income.contracts) / (period * DAY_SECONDS);
  const rate = sailing(game.quay).rate + trafficRate;
  const boosts = [game.quay.legacy && `Legacy ×${(1.25 ** game.quay.legacy).toFixed(2)}`, game.quay.foreman && 'Foreman', game.quay.tenants >= 3 && 'Charter +20%', game.market.harvestBoost > 0 && 'Harvest'].filter(Boolean);
  const season = SEASONS[seasonIndex(day)];
  const speeds = SPEED_ICONS.map((name, s) => button(icon(name, 15), 'speed', String(s), { cls: `sq${game.time.speed === s ? ' on' : ''}`, title: s ? `${s}x speed (${s})` : 'Pause (Space)' })).join('');
  const cash = game.mode === 'sandbox' ? '∞ Sandbox' : money(game.money);
  const nav = [['company', 'fleet', 'Fleet & Ledger', 'B'], ['research', 'research', 'Research', 'J'], ['contracts', 'contract', 'Contracts', 'C'], ['crew', 'crew', 'Crew', 'U']]
    .map(([id, ico, label, key]) => button(`${icon(ico, 17)}<span>${label}</span>`, 'open', id, { cls: `nav nav-${id}`, title: `${label} (${key})` })).join('');
  return `<div class="chip cash" id="cash-chip"><span class="coin">$</span><span><b class="${game.money < 0 ? 'down' : ''}">${cash}</b><em>Cash</em></span></div>
    <div class="chip date"><span><b>Day ${day + 1}</b><em>${MONTHS[date.month - 1]} Y${date.year} · ${season}</em></span></div>
    <div class="speed" role="group" aria-label="Game speed">${speeds}</div>
    <button class="quay-chip" data-act="quay" title="Open harbor exchange. Income at 1× combines current quay dues with average freight and contracts from the last reporting month."><b>${money(rate)}/s</b><small>Income ↗</small></button>
    <div class="chip value"><span><b>${shortMoney(value)}</b><em>Net worth${boosts.length ? `<span class="compact-boost"> · ${boosts[0]}</span>` : ""}</em></span></div>
    <div class="chip ops"><span><b>${stockWaiting(game)} units</b><em>${boosts.join(" · ") || "Awaiting freight"}</em></span></div><div class="navs">${nav}${button(icon(app.audio.isMuted() ? 'muted' : 'sound', 17), 'mute', '', { cls: 'nav sq', title: 'Sound on/off (M)' })}${button(icon('help', 17), 'open', 'help', { cls: 'nav sq', title: 'Help (?)' })}</div>`;
}

export function renderToolbar(app) {
  const tools = TOOLS.map((t) => button(`<kbd>${t.key}</kbd>${icon(t.id, 22)}<b>${t.label}</b><small>${t.cost}</small>`, 'tool', t.id, { cls: `tool${app.view.tool === t.id ? ' on' : ''}`, title: `${t.label} (${t.key})` })).join('');
  const zoom = `<div class="zoom">${button(icon('plus', 16), 'zoom', 'in', { cls: 'sq', title: 'Zoom in (+)' })}${button(icon('minus', 16), 'zoom', 'out', { cls: 'sq', title: 'Zoom out (-)' })}</div>`;
  return `<div class="tools">${tools}</div>${zoom}`;
}
