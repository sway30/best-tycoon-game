// Harborline Tycoon: every tuning number, catalog entry and colour in one place.
// The simulation and the renderer read from here; nothing below touches the DOM.

export const TILE = 32;
export const MAP_W = 46;
export const MAP_H = 28;
/** Seconds of real time per in-game day at 1x speed. */
export const DAY_SECONDS = 1.6;
export const DAYS_PER_MONTH = 30;
export const DAYS_PER_QUARTER = 90;
export const DAYS_PER_YEAR = 360;
export const SPEEDS = [0, 1, 2, 3];
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

export const T = { GRASS: 0, FOREST: 1, HILL: 2, SAND: 3, RIVER: 4, SEA: 5, FIELD: 6 };

/** Cargo catalog: pay is dollars per unit per tile of distance, before market and research multipliers. */
export const CARGO = {
  wood: { name: 'Wood', color: '#9a6232', light: '#d39a5c', pay: 2.7 },
  ore: { name: 'Iron Ore', color: '#8a5a6a', light: '#c98b8b', pay: 3.0 },
  grain: { name: 'Grain', color: '#e2b52c', light: '#ffe17a', pay: 2.8 },
  planks: { name: 'Planks', color: '#d89a4a', light: '#ffd08a', pay: 4.6 },
  steel: { name: 'Steel', color: '#5b7fa6', light: '#a9c8ee', pay: 5.6 },
  pax: { name: 'Passengers', color: '#e0527a', light: '#ff9ab5', pay: 3.2 },
};
export const CARGO_IDS = Object.keys(CARGO);

/** Industries and towns. rate is units a day; seasonal multiplies it by season index. */
export const INDUSTRY = {
  lumber: { name: 'Lumber Camp', w: 3, h: 2, produces: 'wood', rate: 15, accepts: [] },
  mine: { name: 'Iron Mine', w: 3, h: 2, produces: 'ore', rate: 13, accepts: [] },
  farm: { name: 'Grain Farm', w: 3, h: 2, produces: 'grain', rate: 13, accepts: [], seasonal: [0.8, 1.25, 1.5, 0.45] },
  city: { name: 'Brightwater City', w: 4, h: 3, produces: 'pax', rate: 9, accepts: ['grain', 'planks', 'steel', 'pax'] },
  port: { name: 'Port Terminal', w: 3, h: 2, produces: 'pax', rate: 5, accepts: ['grain', 'planks', 'steel', 'pax'] },
  sawmill: { name: 'Sawmill', w: 2, h: 2, produces: 'planks', rate: 0, accepts: ['wood'], converts: { wood: 0.9 }, capacity: 46 },
  foundry: { name: 'Steel Foundry', w: 2, h: 2, produces: 'steel', rate: 0, accepts: ['ore'], converts: { ore: 0.8 }, capacity: 46 },
  windfarm: { name: 'Wind Farm', w: 2, h: 2, produces: null, rate: 0, accepts: [] },
  warehouse: { name: 'Warehouse', w: 2, h: 2, produces: null, rate: 0, accepts: [] },
};

/** What an empty industrial plot can become, with its price and a one-line pitch. */
export const PLOT_BUILDINGS = [
  { kind: 'sawmill', cost: 18000, pitch: 'Wood in, Planks out (pays 1.7x)' },
  { kind: 'foundry', cost: 26000, pitch: 'Ore in, Steel out (pays 1.9x)' },
  { kind: 'windfarm', cost: 8000, pitch: '-12% fuel for the whole fleet' },
  { kind: 'warehouse', cost: 6000, pitch: '+20% rating at stations nearby' },
];

/** Construction prices. Terrain multiplies track and road; a river tile becomes a bridge. */
export const COST = {
  rail: 150,
  road: 70,
  railBridge: 900,
  roadBridge: 520,
  station: 2000,
  truckStop: 900,
  dock: 3000,
  depot: 2400,
  clearForest: 45,
  hillFactor: 1.9,
  bulldozeRefund: 0.25,
};

export const STATION_RADIUS = 3;
export const STATION_CAP = 420;

/** Vehicle models. speed is tiles a second at 1x; upkeep and wage are dollars a day; fuel is dollars a tile moved. */
export const VEHICLES = {
  steam: { name: 'Puffer 2-6-0', kind: 'train', cost: 9500, capacity: 60, speed: 2.6, upkeep: 38, wage: 18, fuel: 2.2, wagons: 3 },
  diesel: { name: 'Valley Diesel', kind: 'train', cost: 16500, capacity: 90, speed: 3.6, upkeep: 52, wage: 20, fuel: 2.6, wagons: 4, needs: 'diesel' },
  truck: { name: 'Haul Truck', kind: 'truck', cost: 3600, capacity: 30, speed: 2.4, upkeep: 7, wage: 6, fuel: 0.7, wagons: 0 },
  tug: { name: 'Harbor Tug', kind: 'ship', cost: 7200, capacity: 80, speed: 1.35, upkeep: 26, wage: 16, fuel: 1.6, wagons: 0 },
};
export const ENGINE_UPGRADE = { costFactor: 0.35, speedBonus: 0.2, max: 2 };
export const CAPACITY_UPGRADE = { costFactor: 0.3, capBonus: 0.25, max: 2 };
export const DEPOT_UPGRADE = [0, 6000, 14000];

export const RESEARCH = [
  { id: 'diesel', name: 'Diesel Traction', cost: 12000, days: 24, needs: [], text: 'Unlocks Valley Diesel. Trains +15% speed.' },
  { id: 'bulk', name: 'Bulk Wagons', cost: 10000, days: 20, needs: [], text: 'All vehicles carry +35% cargo.' },
  { id: 'economy', name: 'Fuel Economy', cost: 9000, days: 18, needs: [], text: 'Fuel costs -25% fleet-wide.' },
  { id: 'signals', name: 'Automated Signals', cost: 15000, days: 26, needs: ['diesel'], text: 'Stations get 2 loading bays. Trains +10%.' },
  { id: 'bridges', name: 'Steel Truss Bridges', cost: 8000, days: 16, needs: ['economy'], text: 'Bridges -50%, track & road -20%.' },
  { id: 'containers', name: 'Container Logistics', cost: 24000, days: 32, needs: ['bulk', 'signals'], text: 'Cargo pays +25%. Loading 2x faster.' },
];

export const STAFF = {
  mechanic: { name: 'Mechanic', wage: 14, max: 8 },
  agent: { name: 'Station Agent', wage: 14, max: 6 },
};
export const BREAKDOWN_CHANCE = 0.012;

export const FINANCE = {
  loanStep: 10000,
  loanMax: 120000,
  interestYear: 0.07,
  trackUpkeep: 0.35,
  bankruptLimit: -25000,
};

export const MODES = {
  campaign: { name: 'Campaign', money: 60000, goal: 1000000, goalDay: 1080, text: 'Reach $1M company value by the end of Year 3.' },
  endless: { name: 'Endless', money: 60000, goal: 0, goalDay: 0, text: 'No clock. Grow the biggest freight line on the coast.' },
  sandbox: { name: 'Sandbox', money: 2000000, goal: 0, goalDay: 0, text: 'Unlimited budget, every idea on the table.' },
};

export const RIVAL_NAME = 'Bluewake Freight';
export const ROUTE_COLORS = ['#ff6b3d', '#2bb8ff', '#ffcc29', '#b65cff', '#2fd47a', '#ff4fa3', '#20d6c7', '#ff9f1a'];

export const PALETTE = {
  grass: '#6fcf4c',
  grassDark: '#5bbd3e',
  grassLight: '#86dc5e',
  forest: '#2f8f3c',
  forestLight: '#4fb84c',
  hill: '#b7c46a',
  hillDark: '#98a654',
  sand: '#f4df9c',
  river: '#3cb8ee',
  sea: '#2a9ee0',
  seaDeep: '#1b7fc4',
  field: '#e8c64a',
  ink: '#1d2433',
  gold: '#ffd23f',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
