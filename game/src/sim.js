// The clock: advances vehicles in small fixed sub-steps and, each time a day turns over, runs
// the daily economy (production, market, contracts, research, costs), closes months, quarters
// and years into the ledger, and checks the campaign goal and bankruptcy.
import { DAY_SECONDS, DAYS_PER_MONTH, DAYS_PER_QUARTER, DAYS_PER_YEAR, FINANCE, MODES } from './config.js';
import { tickContracts } from './contracts.js';
import { closeMonth, closeQuarter, companyValue, dailyUpkeep } from './finance.js';
import { closeIndustryMonth, tickIndustries } from './industries.js';
import { recordMarketMonth, tickMarket } from './market.js';
import { tickResearch } from './research.js';
import { dailyWages } from './staff.js';
import { closeFleetYear, dailyFleetCosts, stepVehicle } from './vehicles.js';

import { tickQuay } from './quay.js';

const SUBSTEP = 0.04;

function checkOutcome(game) {
  const mode = MODES[game.mode];
  const value = companyValue(game);
  game.stats.redDays = game.money < FINANCE.bankruptLimit ? game.stats.redDays + 1 : 0;
  if (game.stats.redDays === 1) game.notify('Cash is deep in the red: borrow or cut costs within 30 days!', 'bad');
  if (game.stats.redDays >= 30 && game.mode !== 'sandbox') game.outcome = { won: false, reason: 'Bankrupt: the creditors took the trains.' };
  else if (mode.goal && value >= mode.goal) game.outcome = { won: true, reason: `Company value hit $${mode.goal.toLocaleString('en-US')}!` };
  else if (mode.goalDay && game.time.day >= mode.goalDay) game.outcome = { won: false, reason: 'Year 3 is over and the goal was missed.' };
  if (game.outcome) game.events.push({ type: 'outcome' });
}

function newDay(game) {
  const day = Math.floor(game.time.day);
  tickIndustries(game);
  tickMarket(game);
  tickContracts(game);
  tickResearch(game);
  dailyFleetCosts(game);
  dailyWages(game);
  dailyUpkeep(game);
  if (day % DAYS_PER_MONTH === 0) {
    closeMonth(game);
    closeIndustryMonth(game);
    recordMarketMonth(game);
    game.stats.valueHistory.push(companyValue(game));
    if (game.stats.valueHistory.length > 36) game.stats.valueHistory.shift();
    game.events.push({ type: 'month' });
  }
  if (day % DAYS_PER_QUARTER === 0) game.events.push({ type: 'quarter', row: closeQuarter(game) });
  if (day % DAYS_PER_YEAR === 0) closeFleetYear(game);
  if (!game.outcome) checkOutcome(game);
}

function advance(game, h) {
  tickQuay(game, h);
  for (const v of game.vehicles) stepVehicle(game, v, h);
  const before = Math.floor(game.time.day);
  game.time.day += h / DAY_SECONDS;
  if (Math.floor(game.time.day) > before) newDay(game);
}

/** Run `seconds` of 1x game time, whatever the speed setting (the caller scales). */
export function runFor(game, seconds) {
  let left = seconds;
  while (left > 1e-9) {
    const h = Math.min(SUBSTEP, left);
    left -= h;
    advance(game, h);
  }
}

export function stepGame(game, realDt) {
  if (game.time.speed === 0 || (game.outcome && !game.outcome.continued)) return;
  runFor(game, realDt * game.time.speed);
}
