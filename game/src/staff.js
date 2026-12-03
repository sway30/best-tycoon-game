// The crew and the clients: drivers are hired with each vehicle, mechanics cut breakdowns and
// station agents lift ratings; clients are the towns and industries you serve, each with a
// satisfaction score drawn from how well its stations are served.
import { INDUSTRY, STAFF, VEHICLES } from './config.js';
import { spend } from './finance.js';

const FIRST = ['Ada', 'Bo', 'Cass', 'Dev', 'Eli', 'Fen', 'Gia', 'Hal', 'Ivo', 'Jun', 'Kit', 'Lou', 'Mae', 'Nia', 'Oz', 'Pip', 'Rae', 'Sol', 'Tam', 'Uma', 'Vic', 'Wren'];
const LAST = ['Marsh', 'Cole', 'Reed', 'Hale', 'Brook', 'Quill', 'Stone', 'Vane', 'Fisk', 'Lark', 'Moss', 'Penn'];

export function createStaff() {
  return { mechanic: 1, agent: 0, roster: [], morale: 0.8 };
}

function hireName(game) {
  return `${game.rng.pick(FIRST)} ${game.rng.pick(LAST)}`;
}

export function hire(game, role) {
  const def = STAFF[role];
  if (game.staff[role] >= def.max) return false;
  game.staff[role] += 1;
  game.staff.roster.unshift({ name: hireName(game), role, since: Math.floor(game.time.day) });
  if (game.staff.roster.length > 12) game.staff.roster.pop();
  return true;
}

export function dismiss(game, role) {
  if (game.staff[role] <= 0) return false;
  game.staff[role] -= 1;
  const i = game.staff.roster.findIndex((p) => p.role === role);
  if (i >= 0) game.staff.roster.splice(i, 1);
  return true;
}

export function crewSummary(game) {
  const drivers = game.vehicles.length;
  const driverWages = game.vehicles.reduce((sum, v) => sum + VEHICLES[v.model].wage, 0);
  return {
    drivers, driverWages,
    mechanics: game.staff.mechanic, agents: game.staff.agent,
    staffWages: game.staff.mechanic * STAFF.mechanic.wage + game.staff.agent * STAFF.agent.wage,
  };
}

export function dailyWages(game) {
  const s = game.staff;
  spend(game, 'wages', s.mechanic * STAFF.mechanic.wage + s.agent * STAFF.agent.wage);
  const net = game.finance.months.length ? game.finance.months[game.finance.months.length - 1].profit : 0;
  const target = net < 0 ? 0.55 : 0.85;
  s.morale += (target - s.morale) * 0.05;
}

/** Each client's satisfaction: the best rating among the stations that serve it, 0 if none do. */
export function clientList(game) {
  return game.map.industries.filter((ind) => INDUSTRY[ind.kind].produces || INDUSTRY[ind.kind].accepts.length).map((ind) => {
    const stations = game.net.stations.filter((st) => st.routes > 0 && st.served.includes(ind.id));
    const satisfaction = stations.length ? Math.max(...stations.map((st) => st.rating)) : 0;
    const waiting = stations.reduce((sum, st) => sum + Object.values(st.waiting).reduce((a, b) => a + b, 0), 0);
    return { ind, satisfaction, waiting: Math.round(waiting), stations: stations.length };
  });
}
