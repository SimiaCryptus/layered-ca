# Layered Cellular Automata — Educational Exploration

Welcome to the **Layered Cellular Automata** (`layered-ca`) educational exploration. This series unpacks how multi-color Langton's Ants, binary activation masks, positive/negative mode isolation, and extended-radius Conway's Game of Life interact on a shared 2D toroidal grid.

## Reading & Exploration Path

| Step | Document | What You'll Learn |
| :---: | :--- | :--- |
| **1** | [01-background.md](01-background.md) | Intuition, visual decoder, control-panel decoder, coupling equations, and starter browser labs. |
| **2** | [02-cli-and-discovery.md](02-cli-and-discovery.md) | Pure Node.js CLI (`tools/cli.mjs`), quantitative sweep results, and confirmed recipes. |
| **3** | [03-phenomena-catalog.md](03-phenomena-catalog.md) | Field guide to all 6 confirmed phenomena (`P1`–`P6`) with clickable live launch links. |
| **4** | [04-ui-experiments.md](04-ui-experiments.md) | Four hands-on **Predict → Observe → Explain → Go Further** browser labs. |
| **5** | [05-series-plan.md](05-series-plan.md) | Five-episode narrated demo curriculum and reproduction commands. |

Machine-readable recipe catalog: [recipes.json](recipes.json).

---

## Headless CLI Quickstart

Run from `experiments/layered_ca/`:

```bash
# Verify determinism, zero-seeding invariant, inhibition activity, and all recipes
node tools/cli.mjs verify --recipes docs/education/recipes.json

# Sweep 8 multi-ant and Life regimes
node tools/cli.mjs sweep --steps 300 --seed 42
```

---

## Narrated Video & Walkthrough Series

Open the multi-episode hub at [../../demo/series/index.html](../../demo/series/index.html):

| Episode | Walkthrough Report | Core Phenomena |
| :---: | :--- | :--- |
| **1** | [Layered Architecture](../../demo/series/01-layered-architecture/index.html) | `P1` (Ant → substrate → Life coupling) |
| **2** | [Binary Rules & Substrate](../../demo/series/02-binary-rules-and-substrate/index.html) | Symmetric `1100` crystals & 6-color expansion |
| **3** | [Activation Mask & Inhibition](../../demo/series/03-activation-mask-and-inhibition/index.html) | `P3` (Positive vs. negative inhibition borders) |
| **4** | [Multi-Ant Choreography](../../demo/series/04-multi-ant-choreography/index.html) | `P2` (Offset corners) & `P4` (Grid swarms) |
| **5** | [Life Tuning & Exploration](../../demo/series/05-life-tuning-and-exploration/index.html) | `P5` (Radius-3 botanical bloom) & fullscreen zoom |
