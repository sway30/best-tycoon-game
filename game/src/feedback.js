// Turns what the simulation reports into what the player sees and hears: floating "+$420"
// profit popups and coins flying to the cash counter, whistles and fanfares, notices, month and
// quarter summaries.
import { worldToScreen } from './camera.js';
import { coinBurst, dust, popup } from './fx.js';
import { money } from './ui-kit.js';
import { advice } from './ledger-panel.js';

function onPay(app, f, audible) {
  popup(app.fx, f.x, f.y, `+${money(f.amount)}`, f.cargo === 'pax' ? '#ffd0dd' : '#ffe14d', f.amount > 3000 ? 24 : 19);
  const s = worldToScreen(app.cam, f.x, f.y);
  coinBurst(app.fx, s.x, s.y, Math.min(9, 2 + Math.round(f.amount / 900)));
  if (!audible) return;
  app.audio.play('coin');
  if (f.kind === 'ship') app.audio.play('horn');
}

export function drainGame(app) {
  const { game } = app;
  const audible = app.screen === 'play';
  for (const f of game.fx) {
    if (f.type === 'charter') {
      dust(app.fx, f.x, f.y);
      popup(app.fx, f.x, f.y, 'CHARTER AWARDED', '#ffdc85', 22);
      if (audible) app.audio.play('fanfare');
    }
    if (f.type === 'pay') onPay(app, f, audible);
    else if (f.type === 'contract') popup(app.fx, f.x, f.y, `CONTRACT +${money(f.amount)}`, '#7dff9b', 24);
    else if (f.type === 'breakdown') popup(app.fx, f.x, f.y, 'Breakdown!', '#ff8a70', 17);
    if (!audible) continue;
    if (f.type === 'contract') app.audio.play('fanfare');
    else if (f.type === 'breakdown') app.audio.play('alert');
    else if (f.type === 'research') app.audio.play('research');
    else if (f.type === 'whistle') app.audio.play('whistle');
  }
  game.fx.length = 0;
  for (const e of game.events) {
    if (!audible) continue;
    if (e.type === 'notice') {
      app.ui.toast(e.note.text, e.note.kind, 6);
      app.ui.announce(e.note.text);
    } else if (e.type === 'month') {
      const month = game.finance.months[game.finance.months.length - 1];
      app.audio.play(month.profit >= 0 ? 'month' : 'alert');
      if (month.profit < 0) app.ui.toast(advice(game).text, 'bad', 9);
      else app.ui.toast(`Month closed: ${money(month.profit)} profit.`, 'good', 4);
    } else if (e.type === 'quarter') {
      app.ui.toast(`${e.row.label}: income ${money(e.row.totalIn)}, profit ${money(e.row.profit)}. Ledger: press B.`, e.row.profit >= 0 ? 'good' : 'bad', 8);
    } else if (e.type === 'outcome') {
      app.audio.play(game.outcome.won ? 'fanfare' : 'alert');
    }
  }
  game.events.length = 0;
}
