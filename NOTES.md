# Notes for the post

Measured on December 24, 2026: Ryzen 7 9700X (16 threads), Windows 11, WSL Ubuntu 24.04, Node 24.

## Versions

- Blood 0.0.22, installed with the official `install.sh`. `blood --version` prints `blood 0.0.22 (#22a8a91f, store vintage #97d9c993)`
- clang and wasm-ld from the official LLVM 23.1.8 archive

## Size

| | Lines |
|---|---|
| Blood: game, computer player and headless mode | 867 |
| Blood: tests (15) | 206 |
| JavaScript: display, input and tutorial (`web/game.js`) | 379 |
| JavaScript: local server (`serve.mjs`) | 21 |
| JavaScript: usage counters (`functions/`) | 17 |
| HTML and CSS | 85 |

These are whole files, including comments and blank lines.

| wasm | Raw | gzip -9 |
|---|---|---|
| shipped (default options) | 32,593 bytes | 11,120 bytes |
| with `--opt z` (tried, not shipped) | 22,178 bytes | 9,004 bytes |

The first proof, one villager gathering, was 4,388 bytes.
The wasm imports no JavaScript function.

## Build time

New folder, `BLOOD_OBJ_CACHE=0`, one measurement per line. Blood ships with its standard library precompiled.

| | Cold | After changing one line |
|---|---|---|
| `blood check` | 659 ms | 342 ms |
| `blood build` to wasm | 1,143 ms | 1,173 ms |
| `blood build` native | 3,344 ms | not measured |
| `blood test` | 810 ms | 466 ms |

## 10,000 games, the computer against itself

Command: `mini 10000 1` (seeds 1 to 10,000), native binary, 16 threads.

| | |
|---|---|
| Games | 10,000 |
| Total computing time | 9.7 s (between 9.7 and 11.7 s across runs) |
| Average game length | 3 min 44 s of game time |
| Blue wins | 4,708 (47.1%) |
| Red wins | 4,676 (46.8%) |
| Draws (both town centers fall on the same tick) | 616 (6.2%) |
| Games that ended after the 4:10 fire | 3,046 (30.5%) |
| Ended between 2 and 3 min | 1,105 |
| Ended between 3 and 4 min | 5,190 |
| Ended between 4 and 5 min | 3,705 |
| Sides that reached the second age | 98.5% |
| Spearmen | 144,574 (30.9% of soldiers) |
| Archers | 185,855 (39.7%) |
| Cavalry | 137,509 (29.4%) |
| Villagers trained | 188,613 |

Percentages are rounded, so they may not add up to exactly 100.

On seeds 1 to 1,000, the wasm (in Node) and the native binary give the same wins and the same number of trained units. The wasm computes those 4,452,523 ticks in 9.3 s on one thread.

These games use the full-strength computer. Against a human it decides every two seconds instead of every second, and doesn't attack before 2:00.

### Balancing, 1,000 games per try, except the first (400)

| Version | Blue / red / draw | Ended after the fire |
|---|---|---|
| First draft (400 games) | 32.3 / 32.5 / 35.3% | 92.0% |
| The computer attacks when it has the advantage | 41.5 / 45.6 / 12.9% | 57.9% |
| Soldiers hit buildings harder, town centers hit softer | 42.9 / 47.5 / 9.6% | 29.9% |
| All-out assault before the fire | 44.9 / 48.5 / 6.6% | 29.2% |
| Cheaper and earlier second age (kept) | 48.4 / 46.2 / 5.4% | 28.2% |

## Games played in real browsers

Played by a script driving the real page with mouse and keyboard, not by a person.

The full path, on the English version with counters running locally: tutorial to its last step, game to the end, **Play again** (the tutorial stays closed), **Tutorial**, **Skip**. No console message in any of the three.

| Browser | Seed | Result |
|---|---|---|
| Firefox 162.0.2 | 4 | victory in 3:46 |
| Chrome 159.0.8154.112 | 5 | victory in 4:05 |
| Edge 159.0.4402.78 | 4 | victory in 4:35 |

Four earlier runs of the same path gave one victory (Edge, 2:55), two draws at 4:45 (Chrome, Firefox) and one defeat at 4:12 (Firefox). In both Firefox runs the script never finished the tutorial. The likely cause is that after a refused house it stayed in placement mode, so it no longer selected its soldiers. Fixing the script was enough; the game did not change.

Earlier, in Edge:

- Before the computer went easy on humans, the script lost three games out of three: 2:08 doing nothing, 2:36 and 2:52. That is why it now goes easy.
- After that change and before the tutorial existed, it won three (3:00, 3:05, 4:15) and lost two (3:22, 3:51).
- Simulated players on the wasm, 200 games each: 1 win when sending soldiers one by one, 40 when attacking in groups of 8, 131 in groups of 10 with the second age.

## What was good

- Compiling to wasm worked the first time, with no extra tooling: one command, and nothing to provide from JavaScript.
- Sharing memory is simple: JavaScript lends a `@repr(C)` struct to every call (`mut g: Game`) and reads it back as an `Int32Array`.
- The seeded test (`test "..." (seed: u64)`) found a real bug on its first run. A soldier kept its old target when switching from a unit to a building. The out-of-range access was stopped and located:

  ```
  fail cases=1 seed=0: blood trap: bounds_check in mini:mini.Game.act at sim/step.blood:162: index 40 out of bounds for len 32
  ```

- Spreading games across all cores takes one line: `provide { std.tasks.PoolTasks } { std.tasks.par_map_dynamic(seeds, 8, play) }`.
- `SKILL.md` and the docs in the Blood repository were enough to write the game without guessing the syntax. The code was accepted after fixing a single refusal.

## What got in the way

- An `@export` function can't be called from Blood, so neither the headless mode nor the tests can use it. That took a bridge file, `sim/bridge.blood`:

  ```
  [check] rejected service_wiring: an `@export` function is a native library root: calling it from Blood would reach capabilities only a root may hold; call a plain Blood helper with explicit `needs` instead (mini.play) at sim/main.blood:9:5 (expr 3)
  ```

- `blood test` fails when there are no tests, which stops a build script:

  ```
  refused : no matching tests
  ```

- `blood lint` flagged the implicit copy of the game state and a test that could pass without checking anything. It was right both times:

  ```
  mini.Game: advice lint[large_copy_struct] (mini.Game): `@derive(Copy)` struct `mini.Game` is 6848 bytes (limit 64 bytes)
  ```

- Blood needs clang and wasm-ld. Without admin rights that means the full LLVM archive: a 2,015,234,364-byte download for a few binaries.
- JavaScript reads the state through hand-written field numbers. `game.js` only checks the total size at startup, so swapping two fields would go unnoticed.

## Screenshots

- `docs/tutorial.png`: the second step of the tutorial
- `docs/economy.png`: both sides growing
- `docs/battle.png`: the assault on the red side
- `docs/victory.png`: the end screen
