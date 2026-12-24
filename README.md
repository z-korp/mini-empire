# Mini Empire

A tiny real-time strategy game in the browser. You against the computer, 3 to 5 minutes per game.
The simulation and the computer player are written in [Blood](https://github.com/anomalyco/blood) **0.0.22** (pinned in `package.blood`) and compiled to WebAssembly. JavaScript only handles display and input.

![A battle](docs/battle.png)

## Play

You need [Node](https://nodejs.org). On Windows, macOS or Linux, from this folder:

```
node serve.mjs
```

Then open http://localhost:8080. The wasm file is in the repository, so there is nothing to build.
`http://localhost:8080/?seed=7` always starts the same game.

| Action | Control |
|---|---|
| Select | click, or drag a box (a box that contains soldiers ignores villagers) |
| Move, gather, build, attack | right-click |
| Train | buttons, or `V` villager, `S` spearman, `A` archer, `C` cavalry, `U` age up |
| Build | `H` house, `B` barracks, then click on the map |

Spearmen beat cavalry, cavalry beats archers, archers beat spearmen. The first town center to fall loses.
At 4:10 both town centers catch fire, which keeps games short.

The first game starts with a short tutorial. **Skip** closes it and **Tutorial** brings it back. The game waits while you read.

## Build

On Linux x86-64 with AVX2, or in WSL on Windows. `build.sh` expects Blood in `~/.blood`, and clang and wasm-ld in `~/llvm/bin`. Neither install needs root.

Blood (read the script before running it):

```sh
curl -fsSLO https://raw.githubusercontent.com/anomalyco/blood/v0.0.22/tools/install/install.sh
sh install.sh --version 0.0.22
```

LLVM, if you don't already have clang 16 or newer with wasm-ld (a 2 GB download):

```sh
curl -fLO https://github.com/llvm/llvm-project/releases/download/llvmorg-23.1.8/LLVM-23.1.8-Linux-X64.tar.xz
mkdir -p ~/llvm
tar -xJf LLVM-23.1.8-Linux-X64.tar.xz -C ~/llvm --strip-components=1 --wildcards '*/bin/clang*' '*/bin/lld' '*/bin/wasm-ld' '*/bin/ld.lld' '*/bin/llvm-ar' '*/lib/clang/*'
```

To use another LLVM, set `BLOOD_CC` and `BLOOD_WASM_LD` to the paths of its clang and wasm-ld.

Then:

```sh
sh build.sh
```

The script copies the sources to `~/.cache/mini-empire`, runs `blood check`, `blood test` and `blood lint`, then writes `web/mini.wasm` and the headless binary.

## Watch the computer play itself

```sh
~/.cache/mini-empire/mini 10000 1    # number of games, first seed
```

## Put it online

The site is the `web/` folder plus one Cloudflare Pages Function, `functions/api/count/[event].js`. Nothing else is uploaded.

First time only:

```sh
npx wrangler@4.177.0 login
npx wrangler@4.177.0 d1 create mini-empire
```

Copy the `database_id` it prints into `wrangler.toml`, then:

```sh
npx wrangler@4.177.0 d1 execute mini-empire --remote --file schema.sql
npx wrangler@4.177.0 pages project create mini-empire --production-branch main
```

Every time, from this folder:

```sh
npx wrangler@4.177.0 pages deploy --branch main
```

If the address isn't https://mini-empire.pages.dev, change it in the `og:image` tag of `web/index.html`. It appears nowhere else in the site.

### Usage counters

The game counts page opens, games started, wins, losses, draws, and tutorials finished or skipped. The database only holds one total per day (UTC) and per event: no cookie, no identifier, no IP address, no user agent. If counting fails or is blocked, the game works the same. There is no protection against someone inflating the totals.

Read the totals:

```sh
npx wrangler@4.177.0 d1 execute mini-empire --remote --command "SELECT day, event, total FROM counters ORDER BY day DESC, event"
```

### Try it locally

```sh
npx wrangler@4.177.0 d1 execute mini-empire --local --file schema.sql
npx wrangler@4.177.0 pages dev
node --test
```

Local counters live in `.wrangler/`. With `node serve.mjs`, nothing is counted.

## Files

- `sim/game.blood`: state, rule numbers, map
- `sim/orders.blood`: commands and their refusals
- `sim/step.blood`: one simulation tick (1/20 s)
- `sim/ai.blood`: the computer player
- `sim/bridge.blood`: functions exported to JavaScript
- `sim/main.blood`: headless mode
- `sim/game_tests.blood`: rule tests
- `web/`: the site (display, input, tutorial)
- `functions/`, `schema.sql`, `test/`: usage counters
- `NOTES.md`: measurements and what using Blood was like

## License

[MIT](LICENSE)
