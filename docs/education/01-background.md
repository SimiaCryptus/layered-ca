# Background & Learning Guide: Binary Coded Layered Automata

> **What this guide gives you:** Plain-language intuition, a complete visual and control-panel decoder, gentle mathematics, and five hands-on browser labs for exploring **Binary Coded Layered Automata (`layered-ca`)**. For the full code-grounded specification and exact transition equations, see [algorithm-and-math.md](../algorithm-and-math.md).

---

## 1. Big Picture & Mental Model

Think of **Binary Coded Layered Automata** as **stacking coupled cellular automaton layers that modulate each other's rules and activation** on the same 2D toroidal grid.

If you have ever seen **Langton's Ant** or **Conway's Game of Life** on their own, you already know both ingredients:

- **Langton's Ant** is a tiny walker on a grid. It reads the color of the tile beneath its feet, turns left or right according to a rule, repaints that tile to the next color, and steps forward. Even on two colors, it wanders chaotically for ~10,000 steps before abruptly locking into a diagonal "highway."
- **Conway's Game of Life** is a grid of living and dead cells updated simultaneously by counting live neighbors.

**The core twist:** Instead of running these two systems in separate worlds, this lab stacks them onto a shared canvas with **2 to 8 substrate colors** and a **binary activation mask**:

1. **Ants paint the terrain.** Up to 8 ants roam a multi-color substrate, turning Left (`0`) or Right (`1`) based on their binary **Ant Rule** and cycling each visited tile's color forward ($0 \to 1 \to \dots \to K-1 \to 0$).
2. **The terrain gates where Life is allowed to exist.** A binary **Life Activation Mask** decides which substrate colors are fertile (`1`) and which are barren (`0`). Life cells can only survive or be born on fertile colors.
3. **Ants actively seed or suppress Life in two competing modes.** Each color also carries an **Activation Mode** (`+` Positive or `-` Negative). When an ant steps on an activated `+` color, it scatters living cells around itself; when it steps on an activated `-` color, it kills nearby Life and leaves a temporary red **inhibition zone** that heals slowly (10% chance per generation). Even better, `+` and `-` Life domains are **mutually isolated**—they cannot count each other as neighbors, creating sharp ecological borders.

### Prerequisites

No programming or advanced math is required—just comfort with binary strings (`0`s and `1`s) and counting neighbors on a grid. Any specialized terminology (such as *cellular automaton*, *toroidal topology*, *emergence*, or *von Neumann neighborhood*) is defined inline and collected in the [Mathematical Glossary](../../../../glossary/index.html).

---

## 2. Visual Vocabulary ("What Am I Looking At?")

| Visual Element | Meaning | What Changes to Watch For |
| :--- | :--- | :--- |
| **Dark / colored background tiles** | **Substrate color** $C_t(x,y)$ on visited (`marked`) cells, using the active palette (`#000000` through `#cccc33`) | Expanding symmetric carpets, chaotic scribble cores, or straight diagonal ant highways |
| **Blank unvisited background** | Cells not yet stepped on by any ant (`markedGrid = 0`, substrate color `0`) | How fast the ant trails carve new territory across the torus |
| **Bright mint-green inner squares** (`#00ff88`) | **Live Game of Life cells** $L_t(x,y) = 1$, inset inside each grid tile | Blinking oscillators, traveling waves, or dense colonies blooming along fertile color bands |
| **Dark red tinted overlay** | **Inhibited cells** $I_t(x,y) = 1$ stamped by negative-mode (`-`) ant pulses | Red scars trailing behind ants that flicker and fade away over ~10 generations |
| **Glowing colored squares with yellow dot** | **Ants** (up to 8, numbered `0`–`7` when `Ants > 1`); the yellow dot shows the current heading | Ants colliding with each other's trails, breaking symmetry, or escaping into periodic highways |
| **Faint yellow circle around Ant 0** *(when paused)* | **Ant Activation Radius** ($r_a$) preview ring | Shows the exact Euclidean disk where the ant seeds or inhibits Life on each step |
| **Top HUD Telemetry** (`gen N · life M`) | Current generation count and live Life cell count | Sudden spikes when an ant enters a fertile color patch, or flatlines during extinction |
| **Binary Rule & Mask Editors** | Clickable `0`/`1` and `+`/`-` rows paired with color swatches | Matching a color swatch on the canvas to its turn direction (`L`/`R`), Life gate (`1`/`0`), and mode (`+`/`-`) |

---

## 3. Control Panel Decoder

Open **`⚙ Settings`** (or press `S` / `,`) to inspect all five tabs of `.exp-settings-popup`:

### Tab 1: `Simulation`

- **Presets:** Four one-click starting configurations (**Classic 4-Color**, **Quad Swarm**, **Inhibitor Garden**, **Crystal Lattice**) plus **★ Favorites** to save your own discoveries.
- **Core & Grid → `Speed` (`1–2000 ms`, default `30 ms`):** Milliseconds between ticks. Push **low** (`1–15 ms`) to race toward long-term highways; push **high** (`200–500 ms`) to watch individual ant turns and Life births step by step.
- **Core & Grid → `Colors` (`2–8`, default `4`):** Number of substrate states $K$. Low (`2`) gives classic Langton's Ant; high (`6–8`) creates richer color cycles and multi-band ecological niches.
- **Core & Grid → `Grid Size` (`50x50`–`500x500`, default `150x150`):** Toroidal lattice dimensions (changing this resets the grid). Small grids (`50–75`) wrap quickly so ant highways collide with themselves; large grids (`300–500`) give colonies room to grow.
- **Ant Swarm → `Ants` (`1–8`, default `1`):** Number of concurrent walkers.
- **Ant Swarm → `Spawn Mode` (`Center`, `Corners`, `Edges`, `Random`, `Grid Pattern`):** Where ants start on reset. `Corners` and `Grid Pattern` produce dramatic symmetric collisions when their trails meet.
- **Ant Swarm → `Sync Mode` (`Synchronized`, `Independent Rules`, `Offset Rules`):** Whether all ants obey the same turning rule, get their own random rules, or use cyclically shifted versions of your `Ant Rule`.
- **Randomizers:** **Randomize All**, **Random Rule**, and **Random Mask** for fast exploratory discovery.

### Tab 2: `Rules & Layers`

- **Ant Rule (L=0, R=1):** Click any color's bit to toggle Left (`0`) vs. Right (`1`). *Tip:* After editing individual Ant Rule bits, click **Reset** so active ants reload the updated rule table.
- **Life Activation Mask:** Click each color's bit to toggle whether that color hosts Life (`1` = Activate) or blocks it (`0` = No Effect). Directly underneath, **Activation Mode (+/-)** toggles each color between **Positive (`+`, Normal)** and **Negative (`-`, Isolated / Inhibitory)**. Mask and Mode edits take effect immediately.
- **Life & Activation Rules → `Life Radius` (`1–5`, default `2`):** Euclidean disk radius $r_L$ for counting live neighbors. At `1` each cell checks only 4 orthogonal neighbors (von Neumann); at `2` it checks 12 neighbors; at `3`–`5` it checks 28–80 neighbors, producing slower, coral-like growth when paired with higher birth/survival thresholds.
- **Life & Activation Rules → `Birth Rule` (`1–12`, default `3`), `Survival Min` (`1–12`, default `2`), `Survival Max` (`1–12`, default `3`):** Generalized Conway birth/survival thresholds for `+` mode (automatically shifted down by 1 on `-` mode tiles).
- **Life & Activation Rules → `Ant Radius` (`0–5`, default `2`):** Euclidean radius around each ant where substrate pulses seed or inhibit Life (`0` disables ant seeding completely).
- **Life & Activation Rules → `Act. Prob` (`0%–100%`, default `40%`):** Base probability of seeding or inhibiting cells within `Ant Radius`. Push low (`10%`) for sparse sparks; push high (`80%–100%`) for dense trails and heavy red inhibition scars.

### Tab 3: `Analysis`

- **Live Metrics:** Displays `Generation`, `Ant Steps`, `Marked Cells` (total area explored by ants), `Live Cells`, `Inhibited Cells`, `Active Ants`, and `Current Mask`.

### Tab 4: `Visuals`

- **Substrate Color Palette:** Shows the $K$ active substrate colors (`Color 0` through `Color K-1`) so you can read the terrain at a glance.
- **Color Theme:** Switches the surrounding UI theme (light/dark/high-contrast).

### Tab 5: `About`

- Concise system summary, keyboard shortcuts (`Space` start/stop, `S`/`,` settings, `H` hide HUD, `Esc` exit zoom, click canvas to toggle fullscreen zoom), and **Further Reading** links.

---

## 4. Gentle Math Behind the Coupling

Each generation $t \to t+1$ runs two crisp rules in sequence:

1. **Ant turn and color cycle:** Standing on color $c = C_t(x, y)$, ant $a$ turns right if $R^{(a)}_c = 1$ or left if $R^{(a)}_c = 0$, then repaints the tile to the next color modulo $K$:
   $$C_{t+1}(x, y) = (c + 1) \bmod K.$$
2. **Distance-faded activation pulse:** If $\mu_c = 1$, every eligible neighbor at Euclidean distance $d \le r_a$ receives a pulse with probability
   $$p(d) = \max\!\left(0,\; 1 - \frac{d}{r_a + 1}\right) \cdot p_{\text{act}}.$$
   Positive mode ($\sigma_c = 1$) births Life and clears inhibition; Negative mode ($\sigma_c = 0$) kills Life and sets an inhibition flag that decays with $10\%$ probability per generation (lasting ~10 steps on average).
3. **Mode-isolated Life update:** Every uninhibited eligible cell counts live neighbors within Euclidean radius $r_L$ that share its **same** mode ($\sigma_{c'} = \sigma_c$). If alive, it survives when $s_{\min}^{\text{eff}} \le n \le s_{\max}^{\text{eff}}$; if dead, it is born when $n = b^{\text{eff}}$.

---

## 5. Hands-On Browser Labs (Predict → Observe → Explain)

### Lab 1: Classic Trail Seeding vs. Pure Ant Motion

- **Setup:** Load preset **Classic 4-Color** (`Simulation → Presets`). Note the defaults: `Colors = 4`, `Ant Rule = 0101`, `Life Activation Mask = 1010`, `Ant Radius = 2`, `Act. Prob = 40%`.
- **Predict:** What happens to the green Life population if you drag `Act. Prob` all the way to `0%` after 300 generations? Will Life immediately vanish, or can existing colonies survive on their own?
- **Observe:** Click **▶ Start** and let it run ~300 generations (`gen 300`). Watch green Life clusters bloom along the gray/black substrate trail. Now open `Rules & Layers → Life & Activation Rules` and slide `Act. Prob` to `0%`. Watch `Live Cells` in `Analysis → Live Metrics`.
- **Explain:** Setting `Act. Prob = 0%` turns off new seeding from the ant, but the Game of Life layer continues evolving autonomously on fertile (`mask = 1`) tiles! Still-lifes and oscillators survive until the ant later walks back over them and flips their substrate to a barren (`mask = 0`) color.

### Lab 2: Sculpting Ecological Borders with Positive & Negative Modes

- **Setup:** Load preset **Inhibitor Garden** (`Colors = 6`, `Ants = 2`, `Life Radius = 3`, `Birth Rule = 4`, `Survival = 3–5`).
- **Predict:** With `Activation Mode = 100100` (four colors in Negative `-` mode), where will you see red flashes, and why do green colonies stop abruptly at certain color boundaries?
- **Observe:** Run for ~250 generations at `Speed = 20 ms`. Pause (`Space`) and inspect the red-tinted inhibition pockets trailing the ants alongside stable green colonies. Watch `Inhibited Cells` fluctuate in the `Analysis` tab.
- **Explain:** Negative-mode colors act as a double brake: ants stepping on them actively kill nearby Life and stamp red inhibition zones (~10-generation half-life), and even after inhibition fades, `+` and `-` domains cannot count each other as neighbors, isolating colonies into distinct ecological islands.

### Lab 3: Symmetry & Interference in Multi-Ant Swarms

- **Setup:** Load preset **Quad Swarm** (`Ants = 4`, `Spawn Mode = Corners`, `Sync Mode = Offset Rules`).
- **Predict:** All four ants share the same base rule `0110`, rotated by 0, 1, 2, and 3 positions. Will the four corner patterns look identical, or will each corner develop its own signature texture before colliding?
- **Observe:** Press **▶ Start** and watch the four numbered ants (`0`–`3`) expand from the corners. Notice how each corner weaves a distinct texture until their trails intersect in the center. Now switch `Sync Mode` to `Synchronized`, click **Reset**, and compare.
- **Explain:** Under `Offset Rules`, rotating `0110` gives four different turn tables (`0110`, `1100`, `1001`, `0011`), each with its own geometric symmetry. Under `Synchronized`, all four ants obey identical local rules (differing only in their random starting heading).

### Lab 4: Von Neumann (`r=1`) vs. Extended Disk (`r=2, 3`) Life

- **Setup:** Load **Crystal Lattice** (`Colors = 8`, `Ants = 4`, `Spawn Mode = Grid Pattern`, `Life Radius = 1`).
- **Predict:** At `Life Radius = 1` with `Birth = 3` and `Survival = 2–3`, each cell only has **4** orthogonal neighbors (top, bottom, left, right). Will Life explode across the lattice or stay tightly pinned to the ants' wakes?
- **Observe:** Run for ~200 generations and check `Live Cells` in `Analysis`. Then increase `Life Radius` from `1` to `2` (12 neighbors) without resetting.
- **Explain:** Because `countLifeNeighbors()` uses a Euclidean disk ($\Delta x^2 + \Delta y^2 \le r_L^2$), `r=1` excludes diagonals and yields only 4 neighbors, making B3/S23 very fragile. Stepping up to `r=2` triples the neighborhood to 12 cells, letting colonies bridge across ant corridors and self-sustain.

### Lab 5: Inventing Your Own Ecosystem (Rule Composer)

- **Setup:** Set `Grid Size = 100x100`, `Colors = 4`, `Ants = 2`, `Spawn Mode = Center`, `Sync Mode = Synchronized`.
- **Predict:** If you set `Ant Rule` to a symmetric palindrome like `1100` (toggle bits in `Rules & Layers → Ant Rule`, then click **Reset**), what global shape will the substrate form?
- **Observe:** Run for ~400 generations. Toggle individual bits in `Life Activation Mask` (e.g., flip Color 0 from `1` to `0`) *while the simulation is running* and watch how the green Life layer reacts instantly to the live mask change.
- **Explain:** Palindromic/balanced rules like `1100` (known in Langton's ant generalizations as `RRLL`) generate symmetric expanding blobs rather than chaotic scribbles. Live mask edits immediately gate which substrate colors remain habitable, letting you "filter" the living layer in real time.

---

## Next Steps

- **Watch the narrated walkthroughs:** Open the [5-Episode Demo Video Series](../../demo/series/index.html) for guided visual tours of rules, inhibition masks, multi-ant choreography, and Life tuning.
- **Verify the exact equations:** Read [algorithm-and-math.md](../algorithm-and-math.md) for the complete parameter schema, update-loop pseudocode, and code-vs.-prose audit.
- **Look up terms:** Browse the [Mathematical Glossary](../../../../glossary/index.html) for definitions of cellular automata, toroidal lattices, and emergence.
