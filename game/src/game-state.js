// A new company: the generated valley, an empty network, the economy's books and the clock.
// Everything the simulation changes lives on this one object, so a scene can be staged by
// playing it forward and the UI can read it without asking anyone.
import { createQuay } from './quay.js';
import { MODES } from './config.js';
import { createContracts } from './contracts.js';
import { createFinance } from './finance.js';
import { generateMap } from './mapgen.js';
import { createMarket } from './market.js';
import { createNetwork } from './network.js';
import { createRng } from './random.js';
import { createResearch } from './research.js';
import { createStaff } from './staff.js';

export function createGame(seed, mode = 'campaign') {
  const rng = createRng(seed);
  const map = generateMap(seed);
  const game = {
    seed, mode, rng, map,
    net: createNetwork(),
    routes: [],
    vehicles: [],
    nextVehicleId: 1,
    time: { day: 0, speed: 1 },
    money: MODES[mode].money,
    loan: 0,
    finance: createFinance(), quay: createQuay(),
    market: createMarket(map, rng),
    research: createResearch(),
    contracts: createContracts(),
    staff: createStaff(),
    stats: { delivered: 0, built: 0, breakdowns: 0, contractsWon: 0, valueHistory: [], redDays: 0 },
    notices: [],
    events: [],
    fx: [],
    terrainDirty: true,
    outcome: null,
  };
  game.notify = (text, kind = 'info') => {
    const note = { day: Math.floor(game.time.day), text, kind };
    game.notices.unshift(note);
    if (game.notices.length > 30) game.notices.pop();
    game.events.push({ type: 'notice', note });
  };
  return game;
}
