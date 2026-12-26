# Layered Cellular Automata: Phenomena Catalog

> **Purpose:** Field guide linking each empirically confirmed emergent phenomenon (`P1`–`P6`) to its recipe (`R1`–`R6`), clickable live launch URL, quantitative signature, and cellular automaton mechanism.

---

## P1 — Trail-Seeded Life Bloom (`R1-classic-4-color`)

- **Launch Live:** [Open R1 in Layered CA](../../index.html?autoplay=1&warmup=300#grid=100)
- **Regime:** `active-life-corridor` (`colors=4`, `rule=0101`, `mask=1010`, `lr=2`)
- **Quantitative Signature:** `88` marked cells, `2147` live cells (`peak 2237`), `0` inhibited cells, `H_sub = 1.9074 bits`.
- **What You See:** One ant paints a compact 4-color patch at the center while mint-green Life cells ignite around its wake and spread outward across the unvisited fertile (`color 0`) plane.
- **Mechanism:** Because `mask[0] = 1` and `mode[0] = +`, every positive activation pulse from the ant seeds nuclei on the surrounding fertile background, which then propagate autonomously under radius-2 B3/S23 rules.

---

## P2 — Offset-Rule Corner Interference (`R2-quad-swarm-offset`)

- **Launch Live:** [Open R2 in Layered CA](../../index.html?autoplay=1&warmup=300#grid=100&ants=4&spawn=corners&sync=offset&rule=0110&mask=1011&mode=1010&spd=15)
- **Regime:** `multi-ant-interference` (`ants=4`, `spawn=corners`, `sync=offset`, `rule=0110`)
- **Quantitative Signature:** `240` marked cells, `2095` live cells, `peakInhib = 27`, `H_sub = 1.6592 bits`.
- **What You See:** Four numbered ants expand from the corners with distinct rotated turn tables (`0110`, `1100`, `1001`, `0011`), weaving four asymmetric carpets that eventually collide and exchange Life fronts.
- **Mechanism:** Cyclic rule shifts break four-fold rotational symmetry even when all ants share the same global activation mask (`1011`) and mode table (`1010`).

---

## P3 — Mode-Isolated Inhibitor Garden (`R3-inhibitor-garden`)

- **Launch Live:** [Open R3 in Layered CA](../../index.html?autoplay=1&warmup=300#grid=100&colors=6&ants=2&rule=011010&mask=110110&mode=100100&lr=3&b=4&smin=3&smax=5&ar=3&ap=0.55&spd=20)
- **Regime:** `inhibitory-ecosystem` (`colors=6`, `mode=100100`, `lr=3`, `B4/S3–5`)
- **Quantitative Signature:** `132` marked cells, `1261` live cells, `19` inhibited cells (`peak 31`), `H_sub = 2.3695 bits`.
- **What You See:** Flickering crimson inhibition halos trail the two ants while green colonies cluster along positive colors, halting abruptly at negative-mode borders.
- **Mechanism:** Negative-mode tiles both extinguish nearby Life with a ~10-generation inhibition memory ($10\%$ decay per step) and refuse to share neighbor counts with positive-mode cells, creating sharp ecological walls.

---

## P4 — Von Neumann Neighborhood Fragility (`R4-crystal-lattice-von-neumann`)

- **Launch Live:** [Open R4 in Layered CA](../../index.html?autoplay=1&warmup=300#grid=100&colors=8&ants=4&spawn=grid&rule=01011010&mask=10101010&mode=11001100&lr=1&ap=0.35&spd=15)
- **Regime:** `starved-life-transition` (`colors=8`, `ants=4`, `spawn=grid`, `lr=1`)
- **Quantitative Signature:** `352` marked cells, `0` final live cells (`peakLive = 2`), `20` inhibited cells, `H_sub = 2.0504 bits`.
- **What You See:** Four synchronized ants carve clean, expanding 8-color geometric crystals while sporadic green sparks appear and vanish within a single tick.
- **Mechanism:** Euclidean radius $r_L = 1$ includes only the 4 orthogonal neighbors ($\Delta x^2 + \Delta y^2 \le 1$). Reaching birth threshold $B = 3$ out of 4 neighbors is rare, so Life cannot self-sustain until $r_L$ is raised to `2` (12 neighbors).

---

## P5 — Botanical Extended-Radius Colonies (`R5-botanical-radius-3-bloom`)

- **Launch Live:** [Open R5 in Layered CA](../../index.html?autoplay=1&warmup=300#grid=100&ants=4&lr=3&b=5&smin=3&smax=6&ap=0.6&spd=15)
- **Regime:** `botanical-corridor` (`ants=4`, `lr=3`, `B5/S3–6`, `ap=0.6`)
- **Quantitative Signature:** `235` marked cells, `138` live cells (`peak 190`), `0` inhibited cells, `H_sub = 1.9157 bits`.
- **What You See:** Instead of flooding the entire canvas like `R1`, dense coral-like green colonies cling tightly to the painted trails of the four central ants.
- **Mechanism:** Raising `birthRule` to `5` inside a 28-neighbor disk (`lr=3`) prevents sparse background noise from igniting, confining persistent Life to regions actively enriched by ant seeding.

---

## P6 — Pure Ant Substrate Decoupling (`R6-zero-seeding-barren-edge`)

- **Launch Live:** [Open R6 in Layered CA](../../index.html?autoplay=1&warmup=300#grid=100&ar=0&ap=0)
- **Regime:** `pure-ant-substrate` (`ar=0`, `ap=0`)
- **Quantitative Signature:** `88` marked cells, `0` live cells, `0` inhibited cells, `H_sub = 1.9074 bits`.
- **What You See:** Pure multi-color Langton's Ant dynamics with zero green Life cells or red inhibition flashes.
- **Mechanism:** Disabling ant seeding (`ar=0`) isolates the deterministic substrate layer, verifying that the ant's turn sequence is independent of the Life layer and providing a clean control baseline.
