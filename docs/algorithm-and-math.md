# Algorithm & Mathematical Formulation — Binary Coded Layered Automata

> **Scope:** Complete, code-grounded specification of the coupled multi-color Langton's ant and selective Game of Life system implemented in [js/experiments-layered_ca-index.js](../js/experiments-layered_ca-index.js) (`class BinaryCodedAutomata`). Every equation, threshold, and constant below is verified directly against the live source code.

---

## 1. State Space & Toroidal Lattice

The simulation evolves in discrete time $t \in \mathbb{Z}_{\ge 0}$ on a square toroidal lattice of side length $N$ (`gridSize`):

$$\Lambda_N = (\mathbb{Z}/N\mathbb{Z})^2, \qquad N \in \{50, 75, 100, 125, 150, 175, 200, 250, 300, 400, 500\}, \quad N_{\text{default}} = 150.$$

All spatial offsets $(x + \Delta x, y + \Delta y)$ wrap with periodic (toroidal) boundary conditions via `(coord + delta + gridSize) % gridSize` (`moveAnt()`, `activateLifeAroundAnt()`, `countLifeNeighbors()`).

### 1.1 Four Coupled Grid Layers

At each generation $t$, the spatial state consists of four $N \times N$ integer arrays (`reset()`, lines 922–931):

| Layer | Symbol | Domain | Code Array | Initial Value | Role |
| :--- | :---: | :---: | :--- | :---: | :--- |
| **Substrate color** | $C_t(x, y)$ | $\{0, 1, \dots, K-1\}$ | `substrateGrid[y][x]` | `0` | Multi-color terrain repainted cyclically by ants ($K = \text{numColors} \in \{2,\dots,8\}$) |
| **Life state** | $L_t(x, y)$ | $\{0, 1\}$ | `lifeGrid[y][x]` | `0` | Binary Game of Life occupancy (`1` = alive, `0` = dead) |
| **Visited trail** | $M_t(x, y)$ | $\{0, 1\}$ | `markedGrid[y][x]` | `0` | Monotone indicator (`1` once any ant has stepped on $(x,y)$) |
| **Inhibition zone** | $I_t(x, y)$ | $\{0, 1\}$ | `inhibitionGrid[y][x]` | `0` | Temporary suppression field set by negative-mode ant pulses; decays stochastically |

### 1.2 Ant Swarm State

Alongside the four grids, $A = \text{numAnts} \in \{1, \dots, 8\}$ mobile agents (`this.ants`, initialized in `initializeAnts()`, lines 399–417) occupy the lattice. Each ant $a \in \{0, \dots, A-1\}$ holds:

$$\alpha_t^{(a)} = \big(x_t^{(a)},\; y_t^{(a)},\; d_t^{(a)},\; \text{steps}_t^{(a)},\; R^{(a)}\big)$$

where:

- $(x_t^{(a)}, y_t^{(a)}) \in \Lambda_N$ is the ant's lattice coordinate.
- $d_t^{(a)} \in \{0, 1, 2, 3\}$ is its cardinal heading, mapping to unit step vectors:
  $$\Delta(0) = (0, -1)\;\text{(North)}, \quad \Delta(1) = (1, 0)\;\text{(East)}, \quad \Delta(2) = (0, 1)\;\text{(South)}, \quad \Delta(3) = (-1, 0)\;\text{(West)}$$
  (`dx = [0, 1, 0, -1]`, `dy = [-1, 0, 1, 0]`, lines 1073–1074). Initial headings are drawn uniformly at random: $d_0^{(a)} \sim \text{Uniform}\{0,1,2,3\}$ (line 408).
- $R^{(a)} \in \{0, 1\}^K$ is the ant's binary turning rule table.

### 1.3 Binary Rule Tables & Bitmask Composition

Three $K$-bit vectors govern the coupling between substrate colors $c \in \{0, \dots, K-1\}$ and the automaton layers:

1. **Ant Movement Rule** $R \in \{0, 1\}^K$ (`antRule`, default `[0, 1, 0, 1]`): $R_c = 0$ encodes a $90^\circ$ left turn (`L`), and $R_c = 1$ encodes a $90^\circ$ right turn (`R`).
2. **Life Activation Mask** $\mu \in \{0, 1\}^K$ (`activationMask`, default `[1, 0, 1, 0]`): $\mu_c = 1$ permits substrate color $c$ to host Life cells and trigger ant activation pulses; $\mu_c = 0$ blocks Life on color $c$.
3. **Activation Mode** $\sigma \in \{0, 1\}^K$ (`activationMode`, default `[1, 0, 1, 0]`): $\sigma_c = 1$ designates Positive (`+`, Normal) mode; $\sigma_c = 0$ designates Negative (`-`, Isolated / Inhibitory) mode.

Across multiple ants, `antSync` determines each ant's rule vector $R^{(a)}$ (`getAntRule()`, lines 526–541):

- **`synchronized`**: $R^{(a)}_c = R_c$ (all ants share the global rule).
- **`independent`**: $R^{(a)}_c \stackrel{\text{i.i.d.}}{\sim} \text{Bernoulli}(0.5)$ at initialization.
- **`offset`**: cyclic left rotation by $a$ positions:
  $$R^{(a)}_c = R_{(c + a) \bmod K}.$$

*(See Section 5 for an important discrepancy regarding per-ant vs. global `activationMask` and `activationMode`.)*

---

## 2. Transition Dynamics

Each call to `step()` (lines 1037–1044) executes two sequential phases: (1) all ants move and trigger local activation/inhibition pulses, and (2) the selective Game of Life updates synchronously across $\Lambda_N$.

```mermaid
flowchart LR
  S0["State at gen t\n(C, L, M, I, ants)"] --> A1["1. moveAllAnts()\nSequential over a = 0..A-1"]
  A1 --> A2["Turn via R^(a)[c]\nFlip C <- (c+1) mod K\nSet M <- 1"]
  A2 --> A3{"mu[c] == 1?"}
  A3 -- Yes --> A4["activateLifeAroundAnt()\nStochastic +Life / -Inhibit\nin Euclidean disk r_a"]
  A3 -- No --> A5["Advance ant (x, y) mod N"]
  A4 --> A5
  A5 --> L1["2. updateLife()\nSynchronous double-buffered"]
  L1 --> L2["Decay I with p = 0.1\nMode-isolated disk count r_L\nMode-dependent B/S rules"]
  L2 --> S1["Commit L_(t+1), gen <- t+1\nupdateStats() & draw()"]
```

### 2.1 Phase 1 — Multi-Color Ant Step (`moveAnt()`, lines 1052–1080)

Ants are updated sequentially in index order $a = 0, 1, \dots, A-1$ (so earlier ants' substrate flips are immediately visible to later ants in the same generation). For ant $a$ at $(x, y)$ with pre-step substrate color $c = C(x, y)$:

1. **Heading turn:**
   $$d' = \begin{cases} (d + 1) \bmod 4 & \text{if } R^{(a)}_c = 1 \text{ (Right)}, \\ (d + 3) \bmod 4 & \text{if } R^{(a)}_c = 0 \text{ (Left)}. \end{cases}$$
2. **Read global activation flags** for the *pre-flip* color $c$: $\text{act} = \mu_c$ and $\text{pos} = \sigma_c$ (lines 1063–1064).
3. **Repaint substrate and mark visited:**
   $$C(x, y) \leftarrow (c + 1) \bmod K, \qquad M(x, y) \leftarrow 1.$$
4. **Local activation pulse:** If $\mu_c = 1$, execute `activateLifeAroundAnt(ant, pos)` centered at the ant's *current* cell $(x, y)$ before moving.
5. **Toroidal advance:**
   $$(x', y') = \big((x + \Delta_x(d')) \bmod N,\; (y + \Delta_y(d')) \bmod N\big), \qquad \text{steps}_a \leftarrow \text{steps}_a + 1.$$

### 2.2 Phase 1b — Distance-Attenuated Activation & Inhibition (`activateLifeAroundAnt()`, lines 1082–1124)

When $r_a = \text{antActivationRadius} > 0$, define the punctured discrete Euclidean disk of radius $r_a$:

$$B^*_{r_a} = \big\{(\Delta x, \Delta y) \in \mathbb{Z}^2 \setminus \{(0, 0)\} : \Delta x^2 + \Delta y^2 \le r_a^2\big\}.$$

For each $(\Delta x, \Delta y) \in B^*_{r_a}$, let $(n_x, n_y) = ((x + \Delta x) \bmod N,\; (y + \Delta y) \bmod N)$ and $c' = C(n_x, n_y)$. A target cell is **eligible** iff:

$$\mathcal{E}(n_x, n_y) \iff \mu_{c'} = 1 \;\wedge\; \big(c' = 0 \;\vee\; M(n_x, n_y) = 1\big).$$

For every eligible neighbor, an independent Bernoulli trial fires with linearly distance-attenuated probability:

$$p(\Delta x, \Delta y) = \max\!\left(0,\; 1 - \frac{\sqrt{\Delta x^2 + \Delta y^2}}{r_a + 1}\right) \cdot p_{\text{act}}, \qquad p_{\text{act}} = \text{activationProbability} \in [0, 1].$$

If the trial succeeds, the ant's pre-flip mode $\sigma_c$ determines the effect:

$$\big(L(n_x, n_y),\; I(n_x, n_y)\big) \leftarrow \begin{cases} (1,\; 0) & \text{if } \sigma_c = 1 \text{ (Positive: seed Life \& clear inhibition)}, \\ (0,\; 1) & \text{if } \sigma_c = 0 \text{ (Negative: kill Life \& set inhibition)}. \end{cases}$$

### 2.3 Phase 2 — Selective, Mode-Isolated Game of Life (`updateLife()` & `countLifeNeighbors()`, lines 1126–1222)

Life updates synchronously into a fresh buffer `newLifeGrid` (initialized to `0`). For every cell $(x, y) \in \Lambda_N$ with substrate color $c = C(x, y)$:

1. **Eligibility gate:** If $\neg\mathcal{E}(x, y)$ (i.e., $\mu_c = 0$, or $c \ne 0 \wedge M(x, y) = 0$), then $L_{t+1}(x, y) = 0$.
2. **Inhibition gate & stochastic decay:** If $I(x, y) = 1$, then $L_{t+1}(x, y) = 0$, and the inhibition bit clears independently with probability $p_{\text{decay}} = 0.1$:
   $$I_{t+1}(x, y) = \begin{cases} 0 & \text{with probability } 0.1, \\ 1 & \text{with probability } 0.9. \end{cases}$$
   Inhibition lifetime is therefore geometrically distributed with mean $\mathbb{E}[\tau_I] = 1 / 0.1 = 10$ generations (in the absence of re-inhibition).
3. **Mode-isolated Euclidean neighborhood count:** Let $r_L = \text{lifeRadius} \in \{1, \dots, 5\}$. The neighbor count only sums live, eligible cells sharing the **same activation mode** $\sigma_{c'} = \sigma_c$ (mutual isolation between `+` and `-` domains):
   $$n_t(x, y) = \sum_{(\Delta x, \Delta y) \in B^*_{r_L}} \mathbf{1}\Big[\mathcal{E}(n_x, n_y) \;\wedge\; \sigma_{C(n_x, n_y)} = \sigma_c \;\wedge\; L_t(n_x, n_y) = 1\Big].$$
   Because `countLifeNeighbors()` uses strict Euclidean distance $\Delta x^2 + \Delta y^2 \le r_L^2$, the neighborhood cardinality $|B^*_{r_L}|$ is:

   | `lifeRadius` ($r_L$) | Geometry | Neighbor Count $\|B^*_{r_L}\|$ |
   | :---: | :--- | :---: |
   | `1` | 4-neighbor von Neumann cross (diagonals excluded: $1^2 + 1^2 = 2 > 1$) | 4 |
   | `2` *(default)* | Punctured radius-2 Euclidean disk | 12 |
   | `3` | Punctured radius-3 Euclidean disk | 28 |
   | `4` | Punctured radius-4 Euclidean disk | 48 |
   | `5` | Punctured radius-5 Euclidean disk | 80 |

4. **Mode-dependent Birth / Survival transition:** Let $(b, s_{\min}, s_{\max}) = (\text{birthRule}, \text{survivalMin}, \text{survivalMax})$. Effective thresholds shift downward by 1 on Negative-mode substrates ($\sigma_c = 0$):
   $$b^{\text{eff}}(\sigma_c) = \begin{cases} b & \sigma_c = 1, \\ \max(2,\; b - 1) & \sigma_c = 0, \end{cases}$$
   $$s_{\min}^{\text{eff}}(\sigma_c) = \begin{cases} s_{\min} & \sigma_c = 1, \\ \max(1,\; s_{\min} - 1) & \sigma_c = 0, \end{cases} \qquad s_{\max}^{\text{eff}}(\sigma_c) = \begin{cases} s_{\max} & \sigma_c = 1, \\ s_{\max} - 1 & \sigma_c = 0. \end{cases}$$
   The next Life state is:
   $$L_{t+1}(x, y) = \begin{cases} \mathbf{1}\!\left[s_{\min}^{\text{eff}}(\sigma_c) \le n_t(x, y) \le s_{\max}^{\text{eff}}(\sigma_c)\right] & \text{if } L_t(x, y) = 1, \\ \mathbf{1}\!\left[n_t(x, y) = b^{\text{eff}}(\sigma_c)\right] & \text{if } L_t(x, y) = 0. \end{cases}$$

---

## 3. Observables, Densities & Analytical Metrics

`updateStats()` (lines 1224–1256) computes and publishes seven live observables in the **Analysis → Live Metrics** panel and the top HUD (`gen <t> · life <L>`):

| Metric | Code / DOM ID | Exact Formula |
| :--- | :--- | :--- |
| Generation | `this.generation` (`#generation`) | $t$ |
| Ant Steps | `totalSteps` (`#antSteps`) | $\sum_{a=0}^{A-1} \text{steps}_t^{(a)} = A \cdot t$ (between resets) |
| Marked Cells | `markedCount` (`#markedCells`) | $N_M(t) = \sum_{(x,y) \in \Lambda_N} M_t(x, y)$ |
| Live Cells | `liveCells` (`#liveCells`) | $N_L(t) = \sum_{(x,y) \in \Lambda_N} L_t(x, y)$ |
| Inhibited Cells | `inhibitedCells` (`#inhibitedCells`) | $N_I(t) = \sum_{(x,y) \in \Lambda_N} I_t(x, y)$ |
| Active Ants | `this.numAnts` (`#numAntsDisplay`) | $A$ |
| Current Mask | `this.activationMask.join('')` (`#currentMask`) | Binary string $\mu_0 \mu_1 \dots \mu_{K-1}$ |

### Derived Analytical Metrics (Not Computed in UI)

For offline analysis or future headless sweeps, three normalized densities and the substrate Shannon entropy follow directly from the grid state:

$$\rho_M(t) = \frac{N_M(t)}{N^2}, \qquad \rho_L(t) = \frac{N_L(t)}{N^2}, \qquad \rho_I(t) = \frac{N_I(t)}{N^2},$$

$$H_{\text{sub}}(t) = -\sum_{c=0}^{K-1} p_c(t) \log_2 p_c(t), \qquad p_c(t) = \frac{1}{N^2}\sum_{(x,y) \in \Lambda_N} \mathbf{1}[C_t(x,y) = c].$$

Because $C_0 \equiv 0$, $H_{\text{sub}}(0) = 0$ bits and rises toward $\log_2 K$ bits as ants mix colors across the torus.

---

## 4. Complete Symbol & Parameter Reference

All configurable parameters are registered in `CONFIG_SCHEMA` (`js/experiments-layered_ca-index.js`, lines 49–103) and serialized to URL query parameters via `experiment-config.js`.

| Symbol | Code Key | URL Key | UI Tab → Section → Label | Default | Valid Range / Options | Meaning |
| :---: | :--- | :---: | :--- | :---: | :--- | :--- |
| $\Delta t$ | `speed` | `spd` | Simulation → Core & Grid → **Speed** | `30` ms | `1`–`2000` ms | `setTimeout` delay between steps |
| $K$ | `numColors` | `colors` | Simulation → Core & Grid → **Colors** | `4` | `2`–`8` (int) | Number of substrate color states |
| $N$ | `gridSize` | `grid` | Simulation → Core & Grid → **Grid Size** | `150` | `{50, 75, 100, 125, 150, 175, 200, 250, 300, 400, 500}` | Toroidal lattice side length (resets grid) |
| $A$ | `numAnts` | `ants` | Simulation → Ant Swarm → **Ants** | `1` | `1`–`8` (int) | Number of concurrent ants |
| — | `antSpawnMode` | `spawn` | Simulation → Ant Swarm → **Spawn Mode** | `center` | `center`, `corners`, `edges`, `random`, `grid` | Initial spatial placement of ants |
| — | `antSync` | `sync` | Simulation → Ant Swarm → **Sync Mode** | `synchronized` | `synchronized`, `independent`, `offset` | How `antRule` is shared across ants |
| $R$ | `antRule` | `rule` | Rules & Layers → **Ant Rule (L=0, R=1)** | `0101` | $\{0,1\}^K$ | Per-color turn bit (`0` = Left, `1` = Right) |
| $\mu$ | `activationMask` | `mask` | Rules & Layers → **Life Activation Mask** | `1010` | $\{0,1\}^K$ | Per-color Life eligibility & pulse trigger |
| $\sigma$ | `activationMode` | `mode` | Rules & Layers → Life Activation Mask → **Activation Mode (+/-)** | `1010` | $\{0,1\}^K$ (`1`=`+`, `0`=`-`) | Per-color Positive vs. Negative/Inhibitory mode |
| $r_L$ | `lifeRadius` | `lr` | Rules & Layers → Life & Activation Rules → **Life Radius** | `2` | `1`–`5` (int) | Euclidean disk radius for Life neighbor count |
| $b$ | `birthRule` | `b` | Rules & Layers → Life & Activation Rules → **Birth Rule** | `3` | `1`–`12` (int) | Exact live neighbors needed for birth (`+` mode) |
| $s_{\min}$ | `survivalMin` | `smin` | Rules & Layers → Life & Activation Rules → **Survival Min** | `2` | `1`–`12` (int) | Minimum live neighbors for survival (`+` mode) |
| $s_{\max}$ | `survivalMax` | `smax` | Rules & Layers → Life & Activation Rules → **Survival Max** | `3` | `1`–`12` (int) | Maximum live neighbors for survival (`+` mode) |
| $r_a$ | `antActivationRadius` | `ar` | Rules & Layers → Life & Activation Rules → **Ant Radius** | `2` | `0`–`5` (int) | Euclidean disk radius for ant activation/inhibition |
| $p_{\text{act}}$ | `activationProbability` | `ap` | Rules & Layers → Life & Activation Rules → **Act. Prob** | `0.4` (`40%`) | `0`–`1` (`0%`–`100%`) | Base probability multiplier for ant pulses |

### Built-in Presets (`PRESETS`, lines 105–165)

| Preset Key | Label | Key Parameter Overrides |
| :--- | :--- | :--- |
| `default` | **Classic 4-Color** | All defaults ($K=4, A=1, R=\texttt{0101}, \mu=\texttt{1010}, \sigma=\texttt{1010}, r_L=2$) |
| `quad-swarm` | **Quad Swarm** | $A=4$, `corners`, `offset`, $K=4$, $R=\texttt{0110}$, $\mu=\texttt{1011}$, $\sigma=\texttt{1010}$, `speed=15` |
| `inhibitor-garden` | **Inhibitor Garden** | $K=6, A=2$, `center`, `synchronized`, $R=\texttt{011010}$, $\mu=\texttt{110110}$, $\sigma=\texttt{100100}$, $r_L=3, b=4, s\in[3,5], r_a=3, p_{\text{act}}=0.55$ |
| `crystal-lattice` | **Crystal Lattice** | $K=8, A=4$, `grid`, `synchronized`, $R=\texttt{01011010}$, $\mu=\texttt{10101010}$, $\sigma=\texttt{11001100}$, $r_L=1, b=3, s\in[2,3], r_a=2, p_{\text{act}}=0.35$ |

---

## 5. Update Loop Pseudocode, Complexity & Discrepancy Audit

### 5.1 Step Pseudocode

```text
function STEP():
  // Phase 1: Sequential ant updates
  for ant in ants:
    c <- substrateGrid[ant.y][ant.x]
    ant.dir <- (ant.dir + (ant.rule[c] ? 1 : 3)) mod 4
    act <- activationMask[c]         // global mask
    pos <- activationMode[c]         // global mode
    substrateGrid[ant.y][ant.x] <- (c + 1) mod numColors
    markedGrid[ant.y][ant.x] <- 1
    if act == 1 and antActivationRadius > 0:
      for (dx, dy) in puncturedDisk(antActivationRadius):
        (nx, ny) <- ((ant.x + dx) mod N, (ant.y + dy) mod N)
        c2 <- substrateGrid[ny][nx]
        if activationMask[c2] == 0: continue
        if c2 != 0 and markedGrid[ny][nx] == 0: continue
        p <- max(0, 1 - hypot(dx, dy) / (antActivationRadius + 1)) * activationProbability
        if random() < p:
          lifeGrid[ny][nx] <- pos ? 1 : 0
          inhibitionGrid[ny][nx] <- pos ? 0 : 1
    (ant.x, ant.y) <- ((ant.x + dx[ant.dir]) mod N, (ant.y + dy[ant.dir]) mod N)
    ant.steps <- ant.steps + 1

  // Phase 2: Synchronous Life update
  newLifeGrid <- zeros(N, N)
  for y in 0..N-1, x in 0..N-1:
    c <- substrateGrid[y][x]
    if activationMask[c] == 0: continue
    if c != 0 and markedGrid[y][x] == 0: continue
    if inhibitionGrid[y][x] == 1:
      if random() < 0.1: inhibitionGrid[y][x] <- 0
      continue
    n <- countModeMatchedLiveNeighbors(x, y, lifeRadius)
    mode <- activationMode[c]
    if lifeGrid[y][x] == 1:
      sMin <- mode ? survivalMin : max(1, survivalMin - 1)
      sMax <- mode ? survivalMax : survivalMax - 1
      if sMin <= n <= sMax: newLifeGrid[y][x] <- 1
    else:
      bEff <- mode ? birthRule : max(2, birthRule - 1)
      if n == bEff: newLifeGrid[y][x] <- 1

  lifeGrid <- newLifeGrid
  generation <- generation + 1
```

### 5.2 Time & Space Complexity

- **Space:** $\mathcal{O}(N^2)$ for the four $N \times N$ grids plus $\mathcal{O}((N \cdot \text{cellSize})^2)$ for the `ImageData` RGBA pixel buffer.
- **Time per step:**
  - `moveAllAnts()`: $\mathcal{O}(A \cdot r_a^2)$ (negligible for $A \le 8, r_a \le 5$).
  - `updateLife()`: $\mathcal{O}(N^2 \cdot r_L^2)$ worst-case when all cells pass the mask/mark gates (e.g., at $N=500, r_L=5$, up to $250{,}000 \times 80 = 2 \times 10^7$ inner iterations per tick).
  - `draw()`: $\mathcal{O}((N \cdot \text{cellSize})^2)$ pixel writes into `ImageData`, followed by $\mathcal{O}(A)$ Canvas 2D vector calls for ant markers.

### 5.3 Code-vs.-Prose Discrepancy Audit

1. **Feedforward coupling (no Life → Substrate back-action):** Informal descriptions sometimes write `ants → substrate → life → substrate → ants`, but in the live code `lifeGrid` and `inhibitionGrid` never modify `substrateGrid` and are never read by `moveAnt()`. The true causal graph is `ants ↔ substrate → (marked, Life, inhibition)`.
2. **Per-ant vs. global activation mask/mode:** `initializeAnts()` computes per-ant `ant.activationMask` and `ant.activationMode` under `independent` and `offset` sync modes (lines 412–413, 543–574), but `moveAnt()` (lines 1063–1064) and `activateLifeAroundAnt()` (line 1099) read the global `this.activationMask` and `this.activationMode`. Only `ant.rule` varies per ant.
3. **Unvisited color-0 cells can host Life:** Because the mark check is `if (substrateColor !== 0 && !isMarked) continue;` (lines 1104, 1143, 1211) and all unvisited cells start at color `0`, Life can spread onto untouched background cells whenever `activationMask[0] === 1` (true in the default mask `1010`).
4. **Live clicks on Ant Rule bits require re-initialization:** Clicking individual bits in **Rules & Layers → Ant Rule** mutates `this.antRule[i]` (line 635) without propagating into existing `this.ants[k].rule` arrays (which are copies created in `getAntRule()`). Clicking **Reset**, changing **Ants** / **Sync Mode** / **Colors**, or loading a preset applies the edited ant rule. By contrast, edits to **Life Activation Mask** and **Activation Mode** take effect on the very next step.
5. **Rendering of inhibited unmarked cells:** In `draw()` (lines 1307–1323), inhibition blends `(+80, -40, -40)` into RGB without setting alpha (`pixelData[index + 3]`), so an inhibited cell with `markedGrid === 0` remains transparent unless a Life cell or ant mark previously set its alpha.

### 5.4 Determinism & Stochasticity

The engine uses unseeded `Math.random()` in six places:

1. Initial ant headings $d_0^{(a)}$ (`initializeAnts()`, line 408).
2. `random` spawn coordinates (`getAntSpawnPositions()`, lines 502–503).
3. `independent` sync rule/mask/mode bits (`getAntRule/Mask/Mode()`, lines 531, 548, 564).
4. Randomizer buttons and rule resizing (`resizeRules()`, `randomize*()`, lines 578–584, 942–992).
5. Ant activation/inhibition pulses (`activateLifeAroundAnt()`, line 1111).
6. Inhibition decay at $p = 0.1$ per generation (`updateLife()`, line 1149).

Consequently, two runs with identical URL configurations produce statistically similar regimes rather than bit-identical trajectories. Setting `activationProbability = 0` eliminates all mid-run stochasticity in the Life layer, leaving only the random initial ant heading at `reset()`.
