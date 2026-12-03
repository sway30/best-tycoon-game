// The financial ledger: a monthly income, cost and profit chart drawn as inline SVG, the profit
// and loss table for this quarter against the last, the loan desk, and an advisor that names what
// a bad month came from and what would have avoided it.
import { FINANCE } from './config.js';
import { EXPENSE_CATS, INCOME_CATS, bookTotal } from './finance.js';
import { button, money, shortMoney } from './ui-kit.js';

const SERIES = { income: '#2a78d6', cost: '#eb6834', profit: '#4a3aa7' };

function niceStep(span) {
  const raw = span / 4;
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const unit = raw / mag;
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10) * mag;
}

/** A bar with a rounded far end, standing on the zero line. */
function bar(x, zeroY, valueY, w, fill) {
  const h = Math.abs(zeroY - valueY);
  if (h < 0.5) return '';
  const r = Math.min(3, h, w / 2);
  return `<path d="M${x} ${zeroY}V${valueY + r}Q${x} ${valueY} ${x + r} ${valueY}H${x + w - r}Q${x + w} ${valueY} ${x + w} ${valueY + r}V${zeroY}Z" fill="${fill}"/>`;
}

export function profitChart(game) {
  const f = game.finance;
  const months = f.months.slice(-12);
  if (!months.length) return '<div class="chart-empty">The first monthly close draws your profit chart.</div>';
  const W = 540;
  const H = 190;
  const left = 46;
  const bottom = 20;
  const top = 12;
  const max = Math.max(1000, ...months.map((m) => Math.max(m.totalIn, m.totalOut, m.profit)));
  const min = Math.min(0, ...months.map((m) => m.profit));
  const step = niceStep(max - min);
  const hi = Math.ceil(max / step) * step;
  const lo = Math.floor(min / step) * step;
  const y = (v) => top + ((hi - v) / (hi - lo)) * (H - top - bottom);
  const slot = (W - left - 8) / Math.max(6, months.length);
  const bw = Math.min(14, slot / 2 - 4);
  let grid = '';
  for (let v = lo; v <= hi + 1; v += step) grid += `<line x1="${left}" x2="${W - 4}" y1="${y(v)}" y2="${y(v)}" class="${v === 0 ? 'axis' : 'grid'}"/><text x="${left - 6}" y="${y(v) + 4}" text-anchor="end">${shortMoney(v)}</text>`;
  const points = [];
  const groups = months.map((m, k) => {
    const x = left + 4 + k * slot;
    points.push([x + slot / 2, y(m.profit)]);
    return `<g><title>${m.label}: income ${money(m.totalIn)}, costs ${money(m.totalOut)}, profit ${money(m.profit)}</title><rect x="${x}" y="${top}" width="${slot}" height="${H - top - bottom}" fill="transparent"/>${bar(x + slot / 2 - bw - 1, y(0), y(m.totalIn), bw, SERIES.income)}${bar(x + slot / 2 + 1, y(0), y(m.totalOut), bw, SERIES.cost)}<text x="${x + slot / 2}" y="${H - 5}" text-anchor="middle">${m.label}</text></g>`;
  }).join('');
  const line = `<polyline points="${points.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${SERIES.profit}" stroke-width="2.5" stroke-linejoin="round" pointer-events="none"/>${points.map(([px, py]) => `<circle cx="${px}" cy="${py}" r="4" fill="${SERIES.profit}" stroke="#fffdf6" stroke-width="2" pointer-events="none"/>`).join('')}`;
  const legend = Object.entries({ income: 'Income', cost: 'Costs', profit: 'Profit' }).map(([k, label]) => `<span><i style="background:${SERIES[k]}"></i>${label}</span>`).join('');
  return `<div class="legend">${legend}<b>Last month ${money(months[months.length - 1].profit)}</b></div><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly income, costs and profit">${grid}${groups}${line}</svg>`;
}

/** One or two sentences on what hurts most and how to fix it. */
export function advice(game) {
  const month = game.finance.months[game.finance.months.length - 1];
  const broken = game.stats.breakdowns;
  const idle = game.vehicles.filter((v) => v.stuck);
  if (idle.length) return { tone: 'bad', text: `${idle[0].name} cannot reach its next stop. Repair the track or close the route.` };
  if (month && month.profit < 0) {
    const [cat, amount] = Object.entries(month.expense).sort((a, b) => b[1] - a[1])[0];
    const fix = {
      upkeep: 'sell idle vehicles or upgrade depot workshops', fuel: 'research Fuel Economy or build a Wind Farm', wages: 'run fewer, bigger vehicles',
      construction: 'let new lines earn before building more', vehicles: 'grow the fleet one profitable route at a time', interest: 'repay some of the loan',
      research: 'start research only with a cash cushion', penalties: 'only sign contracts you already ship for',
    }[cat];
    return { tone: 'bad', text: `Red month (${money(month.profit)}). Biggest cost: ${EXPENSE_CATS[cat]} ${money(amount)}. To avoid it next time, ${fix}.` };
  }
  const crowded = [...game.net.stations].filter((st) => !st.removed && st.routes).map((st) => [st, Object.values(st.waiting).reduce((a, b) => a + b, 0)]).sort((a, b) => b[1] - a[1])[0];
  if (crowded && crowded[1] > 150) return { tone: 'warn', text: `${crowded[0].name} has ${Math.round(crowded[1])} units piling up. Add a vehicle on that line.` };
  if (!game.vehicles.length) return { tone: 'warn', text: 'No vehicles yet. Lay a line, place two stations and a depot, then assign a route.' };
  if (broken > 6 && game.staff.mechanic < 3) return { tone: 'warn', text: `${broken} breakdowns so far. A second mechanic would pay for itself.` };
  return { tone: 'good', text: 'Books look healthy. Processed cargo (Planks, Steel) pays far more than raw: build a factory on a plot.' };
}

function row(label, last, now, cls = '') {
  const cell = (v) => `<td class="${v < 0 ? 'down' : ''}">${v === 0 ? '–' : money(v)}</td>`;
  return `<tr class="${cls}"><th>${label}</th>${cell(last)}${cell(now)}</tr>`;
}

export function renderLedger(app) {
  const { game } = app;
  const f = game.finance;
  const prev = f.quarters[f.quarters.length - 1];
  const now = f.quarter;
  const income = Object.entries(INCOME_CATS).map(([k, label]) => row(label, prev?.income[k] ?? 0, now.income[k])).join('');
  const expense = Object.entries(EXPENSE_CATS).filter(([k]) => (prev?.expense[k] ?? 0) + now.expense[k] > 0).map(([k, label]) => row(label, -(prev?.expense[k] ?? 0) || 0, -now.expense[k] || 0)).join('');
  const net = row('Net profit', prev?.profit ?? 0, bookTotal(now, 'income') - bookTotal(now, 'expense'), 'net');
  const tip = advice(game);
  return `<h3>Quarterly financial ledger &amp; profit chart</h3>
    ${profitChart(game)}
    <table class="pl"><tr><th></th><td>${prev ? prev.label : 'Last quarter'}</td><td>This quarter</td></tr>${income}${expense}${net}</table>
    <div class="advisor ${tip.tone}">${tip.text}</div>
    <div class="row loan"><span>Loan <b>${money(game.loan)}</b> <small>at ${Math.round(FINANCE.interestYear * 100)}%/yr, limit ${shortMoney(FINANCE.loanMax)}</small></span>
    ${button(`Borrow ${shortMoney(FINANCE.loanStep)}`, 'borrow', '', { disabled: game.loan >= FINANCE.loanMax })}${button('Repay', 'repay', '', { disabled: game.loan <= 0 || game.money < FINANCE.loanStep })}</div>`;
}
