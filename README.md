# Binary Coded Layered Automata

An interactive cellular automaton playground where **multi-color Langton's ants** paint a 2–8 color toroidal substrate whose binary **activation mask** gates, seeds, and inhibits an extended **Conway's Game of Life** evolving on top of their trails.

---

## What You're Seeing (Quick Visual Guide)

- **Colored grid tiles (substrate):** A 2–8 color terrain continuously repainted modulo $K$ by wandering ants; unvisited background cells stay dark until stepped on.
- **Bright mint-green squares (`#00ff88`):** Live Game of Life cells, evolving only on substrate colors enabled by the binary **Life Activation Mask**.
- **Dark red overlays:** Temporary **inhibition zones** stamped by ants stepping on negative-mode (`-`) colors; inhibited cells kill Life and decay stochastically at 10% per generation.
- **Glowing colored squares with a yellow heading dot:** Up to 8 concurrent ants (numbered `0`–`7` when multiple ants are active). When paused, a faint yellow ring around Ant 0 previews the **Ant Radius** activation disk.
- **Top HUD & Analysis tab:** Live counters for `gen` (generation), `life` (live cells), plus `Ant Steps`, `Marked Cells`, `Inhibited Cells`, and `Current Mask` inside **⚙ Settings → Analysis**.

---

## Try These First (3 Signature Recipes)

Open **⚙ Settings** (`S` or `,`) → **Simulation → Presets** and try these three contrasting regimes:

| Recipe | Settings / Preset | What to Watch For |
| :--- | :--- | :--- |
| **1. Classic 4-Color** | Preset **Classic 4-Color** (`Colors = 4`, `Ants = 1`, `Rule = 0101`, `Mask = 1010`, `Life Radius = 2`) | A single ant weaves a chaotic 4-color core while green Life clusters ignite along fertile color bands and vanish when the ant repaints them. |
| **2. Inhibitor Garden** | Preset **Inhibitor Garden** (`Colors = 6`, `Ants = 2`, `Rule = 011010`, `Mask = 110110`, `Mode = 100100`, `Life Radius = 3`) | Red inhibition scars trail behind the ants and carve shifting ecological borders between mutually isolated `+` and `-` Life domains. |
| **3. Quad Swarm** | Preset **Quad Swarm** (`Ants = 4`, `Spawn = Corners`, `Sync = Offset Rules`, `Rule = 0110`, `Mask = 1011`) | Four corner ants run cyclically rotated rules, generating four distinct textures that collide and weave intersecting Life corridors across the torus. |

---

## How It Works (Intuition & Core Math)

Every generation $t \to t+1$ couples two classical discrete dynamical systems on an $N \times N$ toroidal lattice $\Lambda_N = (\mathbb{Z}/N\mathbb{Z})^2$:

1. **Multi-color ant turn & repaint:** Each ant $a$ reads the substrate color $c = C_t(x, y) \in \{0, \dots, K-1\}$, turns Left (`0`) or Right (`1`) according to its binary rule $R^{(a)}_c$, repaints the tile cyclically, and marks it visited:
   $$C_{t+1}(x, y) = (c + 1) \bmod K, \qquad M_{t+1}(x, y) = 1.$$
2. **Distance-faded activation or inhibition:** If the global activation mask $\mu_c = 1$, every eligible cell within Euclidean radius $r_a$ of the ant receives a stochastic pulse with probability
   $$p(d) = \max\!\left(0,\; 1 - \frac{d}{r_a + 1}\right) \cdot p_{\text{act}},$$
   seeding Life and clearing inhibition in Positive (`+`) mode ($\sigma_c = 1$), or killing Life and setting a decaying inhibition zone ($p_{\text{decay}} = 0.1$/gen) in Negative (`-`) mode ($\sigma_c = 0$).
3. **Selective, mode-isolated Game of Life:** Every uninhibited eligible cell counts live neighbors within Euclidean disk radius $r_L$ that share its **same** activation mode ($\sigma_{c'} = \sigma_c$), then applies generalized birth/survival thresholds $(b, s_{\min}, s_{\max})$ (shifted down by 1 on `-` mode tiles).

For step-by-step intuition, a full control-panel decoder, and five guided browser labs, read the [Background & Learning Guide](docs/education/01-background.md). For exact equations, parameter tables, pseudocode, and a code-vs.-prose audit, see [Algorithm & Mathematical Formulation](docs/algorithm-and-math.md).

---

## Documentation & Exploration Map

| Resource | Purpose |
| :--- | :--- |
| [Background & Learning Guide](docs/education/01-background.md) | Accessible intuition, visual & control-panel decoder, gentle math, and 5 Predict → Observe → Explain browser labs |
| [Algorithm & Mathematical Formulation](docs/algorithm-and-math.md) | Code-grounded formal state space, transition equations, complete parameter/default table, pseudocode, and determinism notes |
| [Narrated Demo Video Series](demo/series/index.html) | 5-episode narrated walkthrough covering layered architecture, binary rules, inhibition masks, multi-ant choreography, and Life tuning |
| [Mathematical Glossary](../../glossary/index.html) | Definitions of cellular automata, toroidal topology, neighborhoods, and emergence across the collection |

---

## Running Locally

Serve the `Math/` directory over any static HTTP server (ES modules require HTTP rather than `file://`):

```bash
cd Math
npx http-server -p 8080
```

Then open `http://localhost:8080/experiments/layered_ca/index.html`. Click the canvas to toggle fullscreen zoom, press `Space` to start/stop, and press `S` or `,` to open **Settings**.
