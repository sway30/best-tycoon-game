[![make.fun](https://make.fun/badge/best-tycoon-game-20261203-0400.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)
[![Rank](https://make.fun/badge/best-tycoon-game-20261203-0400/sway30/best-tycoon-game/rank.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)
[![Reward](https://make.fun/badge/best-tycoon-game-20261203-0400/sway30/best-tycoon-game/reward.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)

Built for the [make.fun Best Tycoon Game Bounty](https://make.fun/bounty/best-tycoon-game-20261203-0400).


# Harborline Tycoon

A bright coastal transport and industry tycoon. Lay rail, roads and sea lanes, turn timber and ore into planks and steel, and grow a harbor town while the rival line Bluewake Freight races you for contracts. Plain HTML5 Canvas, DOM and synthesised Web Audio: local illustrations, no runtime dependencies.

![Port income, working freight routes and industrial plot offers](screenshots/1-harbor.jpg)

## Play

```sh
node serve.ts          # Node 22.18+, then open http://localhost:8080
```

Open `game/index.html` directly to play offline or use the server above. New companies inherit a working port. A sailing earns $108 every six seconds at 1×. Load express cargo for immediate cash. Fit winch gears to speed sailings, add cargo holds for volume, then hire a foreman to load an extra express consignment automatically. Plot tenants pay handling dues as well as serving your freight network. One tenant opens export grading. Three tenants earn a permanent 20% ocean-charter premium. Win the campaign to found a successor company with 1.25× quay income. Successive wins compound that bonus within the play session.

The Income button reopens the exchange. It combines scheduled quay receipts at 1× with average freight and contract income from the last completed month (the current month until the first close). The ledger books the actual receipts and costs.

1. **Lay track** with Rail or Road: drag, or tap one end and then the other.
2. **Place stations**, truck stops or docks within 3 tiles of a producer and a buyer.
3. **Add a depot** on the line (docks need none).
4. **Route tool**: pick 2 to 4 stops in order, create the route, buy a vehicle.
5. **Build on a plot**: Sawmill, Steel Foundry, Wind Farm or Warehouse.

A good first line is a road from the Grain Farm to the city.

**Modes:** Campaign ($1M company value by the end of Year 3), Endless, and Sandbox.

## What is in it

- Trains, trucks and tugboats on multi-stop routes, with queues, loading bays and breakdowns
- Supply and demand prices, booms and slumps, fuel spikes, storms and seasons
- Delivery contracts with deadlines, raced against a rival
- Fleet and depot upgrades, a six-node research tree, mechanics and station agents
- Quarterly ledger, monthly profit chart, loans, and advice on what caused a bad month

## Controls

| Keys | Action |
| --- | --- |
| `V` `R` `H` `S` `T` | Select, Rail, Road, Station, Truck stop |
| `K` `D` `F` `L` `X` | Dock, Depot, Factory, Route, Clear |
| `Space` `1` `2` `3` | Pause, speed |
| `B` `J` `C` `U` | Fleet & ledger, Research, Contracts, Crew |
| Arrows, `+` `-`, drag, wheel | Pan and zoom |
| `M`, `Esc` | Mute, close or cancel |

On touch screens: drag to pan, pinch to zoom, tap to build.

## Build the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are taken from the game's own `?shot=` scenes, listed in `shots.json`. With `node serve.ts` running, `python3 tools/capture.py` retakes them (needs Playwright).

MIT licensed. `vendor/makefun-game.ts` is the competition kit's library, unchanged.

The server loads the readable ES modules under `game/src/`. Chrome opens the matching classic script when playing directly from disk. After editing the modules, refresh that script with:

```sh
npx --yes esbuild@0.25.12 game/src/main.js --bundle --format=iife --minify-whitespace --outfile=game/standalone.js
```
