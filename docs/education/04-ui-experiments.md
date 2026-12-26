# Layered Cellular Automata: Hands-On UI Experiments

> **Purpose:** Four structured **Predict → Observe → Explain → Go Further** browser labs with one-click starting configurations from [`recipes.json`](recipes.json).

---

## Experiment 1 — Trail Seeding vs. Autonomous Life

- **Start Lab:** [Launch R1 (Classic 4-Color)](../../index.html?autoplay=1&warmup=300#grid=100) | [Compare R6 (Zero Seeding)](../../index.html?autoplay=1&warmup=300#grid=100&ar=0&ap=0)
- **Predict:** Once green Life colonies have bloomed around the ant in `R1`, what happens if you drag `Act. Prob` down to `0%` without resetting?
- **Observe:** Open **Settings → Rules & Layers → Life & Activation Rules** and slide `Act. Prob` to `0%`. Watch `Live Cells` in the HUD: colonies keep evolving autonomously on fertile tiles, whereas `R6` (started at `0%`) stays at `0` live cells forever.
- **Explain:** The ant provides the initial spark, while the Life layer maintains itself on `mask = 1` tiles until the ant repaints them to a barren (`mask = 0`) color.
- **Go Further:** Toggle Color 0's bit in **Life Activation Mask** from `1` to `0` while running and watch the entire background Life sea vanish in one generation.

---

## Experiment 2 — Ecological Walls with Negative Inhibition

- **Start Lab:** [Launch R3 (Inhibitor Garden)](../../index.html?autoplay=1&warmup=300#grid=100&colors=6&ants=2&rule=011010&mask=110110&mode=100100&lr=3&b=4&smin=3&smax=5&ar=3&ap=0.55&spd=20)
- **Predict:** With 4 of 6 colors set to Negative (`-`) mode, will green Life colonies cross red-scarred borders?
- **Observe:** Pause (`Space`) after 200 generations and inspect the red inhibition pockets in **Settings → Analysis → Live Metrics**. Notice `Inhibited Cells` hovering around `15–30` while green colonies remain compartmentalized.
- **Explain:** Negative-mode tiles both suppress Life directly (`10%` decay/gen) and refuse neighbor counting across `+`/`-` boundaries.
- **Go Further:** Flip all 6 bits of **Activation Mode** to `+` and watch the quarantined colonies merge.

---

## Experiment 3 — Crossing the Von Neumann Percolation Cliff

- **Start Lab:** [Launch R4 (Crystal Lattice, `lr = 1`)](../../index.html?autoplay=1&warmup=300#grid=100&colors=8&ants=4&spawn=grid&rule=01011010&mask=10101010&mode=11001100&lr=1&ap=0.35&spd=15)
- **Predict:** At `Life Radius = 1` (only 4 orthogonal neighbors), can B3/S23 Life survive? What changes the moment you step `Life Radius` from `1` to `2`?
- **Observe:** Watch `life` stay near `0–2` while the four ants build 8-color crystals. Now open **Rules & Layers** and drag `Life Radius` from `1` to `2`.
- **Explain:** Tripling the Euclidean neighborhood from 4 to 12 cells crosses the birth/survival threshold, instantly igniting sustained colonies across the crystal corridors.
- **Go Further:** Compare with [R5 (Botanical `r = 3`, B5/S3–6)](../../index.html?autoplay=1&warmup=300#grid=100&ants=4&lr=3&b=5&smin=3&smax=6&ap=0.6&spd=15) to see how raising `Birth Rule` restores tight trail-hugging growth.

---

## Experiment 4 — Multi-Ant Symmetry Breaking

- **Start Lab:** [Launch R2 (Quad Swarm Offset)](../../index.html?autoplay=1&warmup=300#grid=100&ants=4&spawn=corners&sync=offset&rule=0110&mask=1011&mode=1010&spd=15)
- **Predict:** Do all four corners generate identical shapes under `Offset Rules`, or does each corner weave a different texture before they collide?
- **Observe:** Watch the four numbered ants (`0`–`3`) expand from the corners with distinct textures until their trails intersect near the center. Then switch **Sync Mode** to `Synchronized`, click **Reset**, and compare.
- **Explain:** `Offset Rules` rotates `0110` by `0, 1, 2, 3` bits per ant, assigning each corner a distinct turning rule on the shared substrate.
- **Go Further:** Switch **Spawn Mode** to `Grid Pattern` with `6` ants and `Independent Rules` to explore chaotic multi-agent ecosystems.
