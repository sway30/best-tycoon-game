import { charter, quayOffers, sailing } from './quay.js';
import { button, icon, meter, money } from './ui-kit.js';

export function quayPanel(game) {
  const q = game.quay;
  const trip = sailing(q);
  const offers = quayOffers(q).map(o => {
    const full = o.level === o.max;
    const detail = full ? 'Fully fitted' : o.locked ? o.requirement : '+' + money(o.gain) + '/s · ' + Math.ceil(o.cost / o.gain) + 's payback';
    return button(`<span><b>${o.name}</b><small>${detail}</small></span><strong>${full ? 'MAX' : money(o.cost)}</strong>`, 'fitquay', o.id, { cls: 'fit', disabled: full || o.locked || game.mode !== 'sandbox' && game.money < o.cost });
  }).join('');
  const next = game.map.plots.find(p => p.built === null);
  return `<div class="manifest"><div class="manifest-rate"><span>${charter(q)}</span><b>${money(trip.rate)}/s</b></div>
    <p>Sailing ${q.sailings + 1} · ${money(trip.payout)} every ${trip.seconds.toFixed(1)}s</p>${meter(q.progress, '#ffa850')}
    ${button(`${icon('dock', 16)} Load express cargo +${money(trip.express)}`, 'express', '', {cls:'express', disabled: !game.time.speed || game.outcome && !game.outcome.continued})}
    <h3>Quay equipment</h3>${offers}
    <p>${q.tenants < 3 ? q.tenants + '/3 tenants · Ocean charter adds 20% to dues' : 'Ocean charter · 20% premium active'}</p>
    ${next ? button('Lease an industrial plot →', 'lease', String(next.id)) : ''}</div>`;
}
