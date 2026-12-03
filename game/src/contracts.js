// Delivery contracts with deadlines, raced against the rival line Bluewake Freight. Accept one and
// your deliveries to its buyer count; beat the rival and the deadline for the bonus, miss it and
// pay the penalty. The rival's company value grows on its own, contracts or not.
import { CARGO, INDUSTRY, RIVAL_NAME } from './config.js';
import { earn, spend } from './finance.js';

export function createContracts() {
  return { open: [], closed: [], nextDay: 6, nextId: 1, reputation: 50, rival: { name: RIVAL_NAME, value: 90000, won: 0 } };
}

function makeContract(game) {
  const rng = game.rng;
  const day = Math.floor(game.time.day);
  const buyers = game.map.industries.filter((ind) => INDUSTRY[ind.kind].accepts.length > 0);
  const buyer = rng.pick(buyers);
  const cargo = rng.pick(INDUSTRY[buyer.kind].accepts);
  const amount = Math.round((140 + rng() * 260) / 10) * 10;
  const span = 55 + Math.floor(rng() * 40);
  const reward = Math.round((amount * CARGO[cargo].pay * 10 * (1 + game.contracts.reputation / 200)) / 100) * 100;
  return {
    id: game.contracts.nextId++, cargo, buyer: buyer.id, amount, progress: 0, rival: 0,
    rivalRate: (amount / span) * (0.55 + rng() * 0.6), deadline: day + span, reward, penalty: Math.round(reward * 0.25 / 100) * 100, accepted: false,
  };
}

export function acceptContract(game, contract) {
  if (contract.accepted || game.contracts.open.filter((c) => c.accepted).length >= 3) return false;
  contract.accepted = true;
  game.notify(`Contract signed: ${contract.amount} ${CARGO[contract.cargo].name} to ${game.map.industries[contract.buyer].name}.`, 'info');
  return true;
}

function close(game, contract, result) {
  contract.result = result;
  game.contracts.open = game.contracts.open.filter((c) => c !== contract);
  game.contracts.closed.unshift(contract);
  if (game.contracts.closed.length > 8) game.contracts.closed.pop();
}

/** A delivery to a buyer counts toward every accepted contract for that cargo there. */
export function recordDelivery(game, buyer, cargo, amount) {
  for (const c of [...game.contracts.open]) {
    if (!c.accepted || c.buyer !== buyer.id || c.cargo !== cargo) continue;
    c.progress += amount;
    if (c.progress >= c.amount) {
      earn(game, 'contracts', c.reward);
      game.contracts.reputation = Math.min(100, game.contracts.reputation + 6);
      game.stats.contractsWon += 1;
      game.notify(`Contract complete! +$${c.reward.toLocaleString('en-US')} bonus from ${buyer.name}.`, 'good');
      game.fx.push({ type: 'contract', x: (buyer.x + buyer.w / 2) * 32, y: buyer.y * 32, amount: c.reward });
      close(game, c, 'won');
    }
  }
}

export function tickContracts(game) {
  const cs = game.contracts;
  const day = Math.floor(game.time.day);
  cs.rival.value += 180 + game.rng() * 420 + cs.rival.value * 0.0007;
  for (const c of [...cs.open]) {
    c.rival += c.rivalRate * (0.6 + game.rng() * 0.8);
    if (c.rival >= c.amount) {
      cs.rival.won += 1;
      cs.rival.value += c.reward;
      if (c.accepted) cs.reputation = Math.max(0, cs.reputation - 4);
      game.notify(`${cs.rival.name} beat you to the ${CARGO[c.cargo].name} contract.`, c.accepted ? 'bad' : 'info');
      close(game, c, 'rival');
    } else if (day > c.deadline) {
      if (c.accepted) {
        spend(game, 'penalties', c.penalty);
        cs.reputation = Math.max(0, cs.reputation - 8);
        game.notify(`Missed a deadline: -$${c.penalty.toLocaleString('en-US')} penalty.`, 'bad');
      }
      close(game, c, 'expired');
    }
  }
  if (day >= cs.nextDay && cs.open.length < 4) {
    cs.open.push(makeContract(game));
    cs.nextDay = day + 12 + Math.floor(game.rng() * 10);
  }
}
