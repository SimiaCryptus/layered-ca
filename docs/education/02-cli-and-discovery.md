# Layered Cellular Automata: Headless CLI & Empirical Discovery

> **Purpose:** Document the Pure Node.js CLI (`tools/cli.mjs`), deterministic multi-regime sweeps across substrate colors, ant swarms, inhibition masks, and Life neighborhoods, and the **6 confirmed recipes** in [`recipes.json`](recipes.json).

---

## 1. CLI Architecture & Quickstart

### Runtime Strategy: Pure Node.js

`tools/cli.mjs` implements the exact toroidal multi-ant, multi-color substrate, distance-faded activation pulse, and mode-isolated Euclidean-disk Game of Life update loop from `js/experiments-layered_ca-index.js`, driven by a deterministic Mulberry32 PRNG (`--seed`).

### Quickstart Commands

Run from `experiments/layered_ca/`:

```bash
# 1. Verify determinism, zero-seeding invariant, inhibition activity, and all recipes
node tools/cli.mjs verify --recipes docs/education/recipes.json

# 2. Run a single preset or share URL for 300 generations
node tools/cli.mjs run --preset inhibitor-garden --gridSize 100 --steps 300 --seed 42
node tools/cli.mjs run --config "../../index.html?autoplay=1#grid=100&ants=4&lr=3&b=5&smin=3&smax=6" --steps 300

# 3. Sweep all 8 behavioral regimes
node tools/cli.mjs sweep --steps 300 --seed 42 --out /tmp/lca-sweep

# 4. Automated interestingness discovery
node tools/cli.mjs discover --steps 300 --seed 42 --out /tmp/lca-discover
```

### CLI Flag Reference (Mapped to UI Controls)

| CLI Flag | URL Key | Default | Corresponding UI Control |
| :--- | :---: | :--- | :--- |
| `--gridSize <int>` | `grid` | `150` | **Simulation → Grid Size** (`50`–`500`) |
| `--numColors <int>` | `colors` | `4` | **Simulation → Colors** (`2`–`8`) |
| `--numAnts <int>` | `ants` | `1` | **Simulation → Ant Swarm → Ants** (`1`–`8`) |
| `--antSpawnMode <str>` | `spawn` | `center` | **Spawn Mode** (`center`, `corners`, `edges`, `random`, `grid`) |
| `--antSync <str>` | `sync` | `synchronized` | **Sync Mode** (`synchronized`, `independent`, `offset`) |
| `--antRule <bits>` | `rule` | `0101` | **Rules & Layers → Ant Rule (L=0, R=1)** |
| `--activationMask <bits>` | `mask` | `1010` | **Rules & Layers → Life Activation Mask** |
| `--activationMode <bits>` | `mode` | `1010` | **Rules & Layers → Activation Mode (+/-)** |
| `--lifeRadius <int>` | `lr` | `2` | **Life Radius** (`1`–`5`) |
| `--birthRule <int>` | `b` | `3` | **Birth Rule** (`1`–`12`) |
| `--survivalMin / Max` | `smin / smax` | `2 / 3` | **Survival Min / Max** (`1`–`12`) |
| `--antActivationRadius` | `ar` | `2` | **Ant Radius** (`0`–`5`) |
| `--activationProbability` | `ap` | `0.4` | **Act. Prob** (`0`–`1`) |

---

## 2. Quantitative Sweep Results (`steps = 300`, `grid = 100`, `seed = 42`)

| Configuration | Marked Cells | Final Live | Peak Live | Final Inhib | Peak Inhib | Substrate Entropy (bits) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `classic-4-color` (`R1`) | `88` | `2147` | `2237` | `0` | `0` | `1.9074` |
| `quad-swarm-offset` (`R2`) | `240` | `2095` | `2238` | `12` | `27` | `1.6592` |
| `inhibitor-garden` (`R3`) | `132` | `1261` | `1596` | `19` | `31` | `2.3695` |
| `crystal-lattice-von-neumann` (`R4`) | `352` | `0` | `2` | `20` | `16` | `2.0504` |
| `botanical-radius-3-bloom` (`R5`) | `235` | `138` | `190` | `0` | `0` | `1.9157` |
| `zero-seeding-barren-edge` (`R6`) | `88` | `0` | `0` | `0` | `0` | `1.9074` |

### Key Empirical Findings

1. **Von Neumann Neighborhood Cliff (`R4`):** At `lifeRadius = 1`, each cell only sees 4 orthogonal neighbors, so B3/S23 Life collapses immediately (`peakLive = 2`, `finalLive = 0`) even though 4 ants carve 352 tiles. Increasing `lifeRadius` to `2` (12 neighbors) or `3` (28 neighbors) crosses the percolation threshold into sustained colonies.
2. **Mode-Isolated Inhibition (`R3`):** In `inhibitor-garden`, 6 substrate colors maximize substrate entropy (`2.3695 bits`) while four negative-mode colors keep a steady buffer of `19–31` inhibited cells that prevent Life from flooding the grid.
3. **Clean Layer Decoupling (`R6`):** Setting `ar=0, ap=0` produces identically `88` marked tiles (`H = 1.9074 bits`) as `R1` while suppressing Life and inhibition to exactly `0`, confirming one-way ant-to-Life coupling when seeding is off.

---

## 3. Confirmed Recipes (`docs/education/recipes.json`)

| Recipe | Phenomenon | Regime | Launch Live |
| :--- | :---: | :--- | :--- |
| `R1-classic-4-color` | `P1` | Active Life corridor | [Open R1](../../index.html?autoplay=1&warmup=300#grid=100) |
| `R2-quad-swarm-offset` | `P2` | Multi-ant interference | [Open R2](../../index.html?autoplay=1&warmup=300#grid=100&ants=4&spawn=corners&sync=offset&rule=0110&mask=1011&mode=1010&spd=15) |
| `R3-inhibitor-garden` | `P3` | Inhibitory ecosystem | [Open R3](../../index.html?autoplay=1&warmup=300#grid=100&colors=6&ants=2&rule=011010&mask=110110&mode=100100&lr=3&b=4&smin=3&smax=5&ar=3&ap=0.55&spd=20) |
| `R4-crystal-lattice-von-neumann` | `P4` | Von Neumann fragility | [Open R4](../../index.html?autoplay=1&warmup=300#grid=100&colors=8&ants=4&spawn=grid&rule=01011010&mask=10101010&mode=11001100&lr=1&ap=0.35&spd=15) |
| `R5-botanical-radius-3-bloom` | `P5` | Botanical corridor | [Open R5](../../index.html?autoplay=1&warmup=300#grid=100&ants=4&lr=3&b=5&smin=3&smax=6&ap=0.6&spd=15) |
| `R6-zero-seeding-barren-edge` | `P6` | Pure ant substrate | [Open R6](../../index.html?autoplay=1&warmup=300#grid=100&ar=0&ap=0) |
