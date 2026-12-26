# Layered Cellular Automata: Narrated Demo Series Plan

> **Purpose:** Curriculum and episode map connecting [`recipes.json`](recipes.json), [`03-phenomena-catalog.md`](03-phenomena-catalog.md), and the 5 automated Playwright walkthrough episodes under `e2e/demos/`.

---

## Episode Curriculum

| Ep | Slug & Report | Core Phenomena & Recipes | Key Visual Beats |
| :---: | :--- | :--- | :--- |
| **1** | [`01-layered-architecture`](../../demo/series/01-layered-architecture/index.html) | `P1` (`R1`) | Stepping single-generation ant motion on a `100×100` grid, ramping speed to `1 ms`, watching green Life bloom, and reading live telemetry. |
| **2** | [`02-binary-rules-and-substrate`](../../demo/series/02-binary-rules-and-substrate/index.html) | `P1`, symmetric rules | Flipping Ant Rule to symmetric `1100` (`RRLL`), expanding substrate to 6 colors, and testing `Random Rule`. |
| **3** | [`03-activation-mask-and-inhibition`](../../demo/series/03-activation-mask-and-inhibition/index.html) | `P3` (`R3`) | Enabling all 4 mask bits, alternating `+`/`-` modes, boosting activation radius/probability, and watching crimson inhibition borders isolate green colonies. |
| **4** | [`04-multi-ant-choreography`](../../demo/series/04-multi-ant-choreography/index.html) | `P2` (`R2`), `P4` (`R4`) | Deploying 4 corner ants with `Offset Rules`, then scaling to 6 grid-spawned ants with `Independent Rules`. |
| **5** | [`05-life-tuning-and-exploration`](../../demo/series/05-life-tuning-and-exploration/index.html) | `P5` (`R5`), `P6` (`R6`) | Tuning `Life Radius = 3`, `B5/S3–6` for botanical trail-hugging colonies, running `Randomize All`, and inspecting fullscreen canvas zoom. |

---

## Reproducing & Upgrading the Series

Run from `experiments/layered_ca/e2e/`:

```bash
# Fast HTML report refresh (preserves existing video.mp4, adds live config links & transcripts)
npm run demo:series:fast

# Full narrated video + subtitle + HTML report render
npm run demo:series
```
