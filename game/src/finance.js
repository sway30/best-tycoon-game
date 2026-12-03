// Money in and out: every dollar is booked under a ledger category, months and quarters close
// into history for the ledger and profit chart, the loan accrues interest, and company value
// adds what the fleet and the network are worth.
import { DAYS_PER_QUARTER, DAYS_PER_MONTH, DAYS_PER_YEAR, FINANCE } from './config.js';

export const INCOME_CATS = { quay: 'Quay dues', cargo: 'Freight', passengers: 'Passengers', contracts: 'Contracts' };
export const EXPENSE_CATS = { construction: 'Construction', vehicles: 'New vehicles', upkeep: 'Maintenance', fuel: 'Fuel', wages: 'Crew wages', interest: 'Loan interest', research: 'Research', penalties: 'Penalties' };

function blankBook() {
  return {
    income: Object.fromEntries(Object.keys(INCOME_CATS).map((k) => [k, 0])),
    expense: Object.fromEntries(Object.keys(EXPENSE_CATS).map((k) => [k, 0])),
  };
}

export function createFinance() {
  return { month: blankBook(), quarter: blankBook(), months: [], quarters: [], lifetimeIncome: 0, assets: 0 };
}

export function bookTotal(book, side) {
  return Object.values(book[side]).reduce((a, b) => a + b, 0);
}

export function earn(game, cat, amount) {
  game.money += amount;
  game.finance.month.income[cat] += amount;
  game.finance.quarter.income[cat] += amount;
  game.finance.lifetimeIncome += amount;
}

export function spend(game, cat, amount) {
  game.money -= amount;
  game.finance.month.expense[cat] += amount;
  game.finance.quarter.expense[cat] += amount;
}

/** Buying something: refused (false) when the cash is not there, except in sandbox. */
export function pay(game, cat, amount) {
  if (game.money < amount && game.mode !== 'sandbox') return false;
  spend(game, cat, amount);
  if (cat === 'construction') game.finance.assets += amount;
  return true;
}

export function dateLabel(day) {
  const year = Math.floor(day / DAYS_PER_YEAR) + 1;
  const month = Math.floor((day % DAYS_PER_YEAR) / DAYS_PER_MONTH) + 1;
  return { year, month, quarter: Math.floor((day % DAYS_PER_YEAR) / DAYS_PER_QUARTER) + 1 };
}

function snapshot(book, label) {
  const income = bookTotal(book, 'income');
  const expense = bookTotal(book, 'expense');
  return { label, income: { ...book.income }, expense: { ...book.expense }, totalIn: income, totalOut: expense, profit: income - expense };
}

export function closeMonth(game) {
  const f = game.finance;
  if (game.loan > 0) spend(game, 'interest', (game.loan * FINANCE.interestYear) / 12);
  const d = dateLabel(game.time.day - 1);
  f.months.push(snapshot(f.month, `M${d.month}`));
  if (f.months.length > 12) f.months.shift();
  f.month = blankBook();
}

export function closeQuarter(game) {
  const f = game.finance;
  const d = dateLabel(game.time.day - 1);
  const row = snapshot(f.quarter, `Q${d.quarter} Y${d.year}`);
  f.quarters.push(row);
  if (f.quarters.length > 8) f.quarters.shift();
  f.quarter = blankBook();
  return row;
}

export function borrow(game) {
  if (game.loan + FINANCE.loanStep > FINANCE.loanMax) return false;
  game.loan += FINANCE.loanStep;
  game.money += FINANCE.loanStep;
  return true;
}

export function repay(game) {
  if (game.loan <= 0 || game.money < FINANCE.loanStep) return false;
  game.loan -= FINANCE.loanStep;
  game.money -= FINANCE.loanStep;
  return true;
}

/** Cash minus debt plus a depreciated share of everything bought. */
export function companyValue(game) {
  const fleet = game.vehicles.reduce((sum, v) => sum + v.value, 0);
  return Math.round(game.money - game.loan + fleet + game.finance.assets * 0.45);
}

export function dailyUpkeep(game) {
  const track = game.net.tiles * FINANCE.trackUpkeep;
  if (track > 0) spend(game, 'upkeep', track);
}
