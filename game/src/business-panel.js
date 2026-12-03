// The people side of the company: delivery contracts raced against the rival with the market's
// shifting prices, and the crew and client view (drivers, mechanics, station agents, and how
// satisfied every town and industry is).
import { CARGO, CARGO_IDS, INDUSTRY, STAFF } from './config.js';
import { companyValue } from './finance.js';
import { bestQuote } from './market.js';
import { clientList, crewSummary } from './staff.js';
import { button, cargoChip, esc, meter, money, ratingColor, shortMoney } from './ui-kit.js';

function contractCard(game, c) {
  const days = Math.max(0, c.deadline - Math.floor(game.time.day));
  const buyer = game.map.industries[c.buyer];
  return `<div class="contract ${c.accepted ? 'mine' : ''}"><div><b>${c.amount} ${cargoChip(c.cargo)}</b> to ${esc(buyer.name)}<br><small>${days} days left · reward ${money(c.reward)} · penalty ${money(c.penalty)}</small></div>
    <div class="race"><span>You ${meter(c.progress / c.amount, '#2a78d6')}</span><span>Rival ${meter(c.rival / c.amount, '#eb6834')}</span></div>
    ${c.accepted ? '<span class="maxed">Signed</span>' : button('Accept', 'accept', String(c.id), { cls: 'go' })}</div>`;
}

function spark(history, cargo) {
  const values = history.map((row) => row[cargo]).filter((v) => v > 0);
  if (values.length < 2) return '';
  const pts = values.map((v, k) => `${(k / (values.length - 1)) * 70},${22 - ((Math.min(1.7, Math.max(0.4, v)) - 0.4) / 1.3) * 20}`).join(' ');
  return `<svg width="72" height="24" viewBox="0 0 72 24"><polyline points="${pts}" fill="none" stroke="#4a3aa7" stroke-width="2"/></svg>`;
}

export function renderContracts(app) {
  const { game } = app;
  const cs = game.contracts;
  const open = cs.open.map((c) => contractCard(game, c)).join('') || '<small>New offers arrive every couple of weeks.</small>';
  const prices = CARGO_IDS.map((c) => {
    const q = bestQuote(game, c);
    return q ? `<tr><td>${cargoChip(c)}</td><td class="${q >= 1 ? 'up' : 'down'}">${Math.round(q * 100)}%</td><td>$${(CARGO[c].pay * q).toFixed(2)}</td><td>${spark(game.market.history, c)}</td></tr>` : '';
  }).join('');
  const news = game.notices.slice(0, 5).map((n) => `<li class="${n.kind}">Day ${n.day + 1}: ${esc(n.text)}</li>`).join('');
  return `<div class="cols"><section><h3>Delivery contracts <small>reputation ${Math.round(cs.reputation)}</small></h3>${open}
      <div class="rival"><b>Rival: ${cs.rival.name}</b> worth ${shortMoney(cs.rival.value)} (you ${shortMoney(companyValue(game))}) · won ${cs.rival.won} races, you won ${game.stats.contractsWon}</div></section>
    <section><h3>Market <small>best price vs. normal · fuel ${Math.round(game.market.fuel * 100)}%</small></h3>
      <table class="market"><tr><th>Cargo</th><th>Demand</th><th>Per unit-tile</th><th>Trend</th></tr>${prices}</table>
      <p><small>Flooding one buyer drops its price: spread deliveries around.</small></p><ul class="news">${news}</ul></section></div>`;
}

export function renderCrew(app, compact = false) {
  const { game } = app;
  const crew = crewSummary(game);
  const roles = Object.entries(STAFF).map(([role, def]) => `<div class="staff-row"><span><b>${def.name}s: ${game.staff[role]}</b><small>$${def.wage}/day each · ${role === 'mechanic' ? 'fewer breakdowns' : '+3.5% station rating'}</small></span>
    ${button('−', 'fire', role, { cls: 'sq', disabled: game.staff[role] <= 0 })}${button('+ Hire', 'hire', role, { cls: 'go mini', disabled: game.staff[role] >= def.max })}</div>`).join('');
  const clients = clientList(game).sort((a, b) => b.satisfaction - a.satisfaction);
  const rows = (compact ? clients.slice(0, 5) : clients).map((c) => `<tr><td><b>${esc(c.ind.name)}</b><small>${INDUSTRY[c.ind.kind].produces ? `ships ${CARGO[INDUSTRY[c.ind.kind].produces].name}` : 'buys goods'}</small></td>
    <td>${meter(c.satisfaction, ratingColor(c.satisfaction))}</td><td>${c.stations ? `${Math.round(c.satisfaction * 100)}%` : '<span class="down">unserved</span>'}</td><td>${c.waiting}</td></tr>`).join('');
  return `<div class="${compact ? 'crew-compact' : 'cols'}"><section><h3>Staff <small>${crew.drivers} drivers · morale ${Math.round(game.staff.morale * 100)}%</small></h3>
      <p><small>Drivers come with each vehicle: ${money(crew.driverWages)}/day. Support staff: ${money(crew.staffWages)}/day.</small></p>${roles}
      ${compact ? '' : `<ul class="news">${game.staff.roster.map((p) => `<li>${p.name}, ${STAFF[p.role].name}, hired day ${p.since + 1}</li>`).join('')}</ul>`}</section>
    <section><h3>Clients <small>satisfaction &amp; goods waiting</small></h3><table class="clients"><tr><th>Client</th><th>Satisfaction</th><th></th><th>Waiting</th></tr>${rows}</table></section></div>`;
}
