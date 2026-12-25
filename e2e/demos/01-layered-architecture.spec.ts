import { test, expect } from "@playwright/test";
import {
  closeSettings,
  demoClick,
  demoSelect,
  demoSweepSlider,
  dockSettings,
  installDemoCursor,
  readStats,
  readTelemetry,
  runSimulation,
  seedDeterministicRandom,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  switchSettingsTab,
  waitForAppReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Welcome to Layered Cellular Automata. Three coupled systems share one grid: binary-coded Langton ants, a multi-color substrate, and selective Conway's Game of Life.",
  controls:
    "By default, one ant walks a four-color substrate using the binary rule zero-one-zero-one, while the activation mask one-zero-one-zero gates where Life can bloom.",
  step:
    "Let's switch to a crisp hundred-by-hundred grid, scroll to the canvas, and step forward one generation at a time to watch the ant paint its first trail.",
  run:
    "Now we crank the speed to one millisecond and press Start. As the ant turns and repaints cells, bright green Life colonies spark to life along activated colors.",
  stats:
    "Pausing the simulation, the stats bar tracks generations, ant steps, marked terrain, live cells, and the active mask in real time.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "01-layered-architecture",
    title: "Episode 1 — Three Coupled Automata",
    narrationLines: Object.values(NARRATION),
  });
});

test.beforeEach(({}, testInfo) => {
  ep?.demo.startSection(testInfo.title);
});

test.afterEach(async ({ page }, testInfo) => {
  const video = page.video();
  if (video) {
    rawVideoPath = await video.path();
  }
  passed = testInfo.status === "passed";
  ep?.demo.endSection(passed ? "passed" : "failed", testInfo.duration);
});

test.afterAll(async () => {
  await ep?.stopAll(passed, rawVideoPath);
});

test("Episode 1: Three coupled automata — ant, substrate, and selective Life", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await seedDeterministicRandom(page, 101);
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 1",
    title: "Three Coupled Automata",
    subtitle: "Langton's ant, a multi-color substrate, and selective Game of Life.",
    commands: ["Ant Rule 0101", "Step", "Live Stats"],
  });

  await page.goto(appUrl);
  await waitForAppReady(page);
  await expect(page.locator("#antRuleDisplay")).toHaveText("0101");
  await expect(page.locator("#activationMaskDisplay")).toHaveText("1010");

  await narrator.say(page, NARRATION.intro);

  await dockSettings(page, paced);
  await switchSettingsTab(page, "tab-rules", paced);
  await demo.capture(
    page,
    "controls-overview",
    "Docked Rules & Layers panel showing 4-color ant rule 0101 and activation mask 1010.",
  );

  await narrator.say(page, NARRATION.controls);

  await narrator.speakDuring(page, NARRATION.step, async () => {
    await demoSelect(page, page.locator("#gridSize"), "100", paced, 250);
    await demoSweepSlider(page, "#speed", 1, paced, { durationMs: 400, pauseAfterMs: 150 });
    await closeSettings(page, paced);
    for (let i = 0; i < 4; i++) {
      await demoClick(page, page.locator("#step"), paced, 260);
    }
  });

  const steppedStats = await readStats(page);
  expect(steppedStats.generation).toBe(4);
  expect(steppedStats.markedCells).toBeGreaterThan(0);
  await demo.capture(page, "single-step-trail", "After four single steps, the ant begins marking the substrate.");

  await narrator.speakDuring(page, NARRATION.run, async () => {
    await runSimulation(page, {
      durationMs: 3600,
      fastMs: 260,
      stopAfter: true,
      paced,
    });
  });

  const ranStats = await readStats(page);
  const telemetry = await readTelemetry(page);
  expect(ranStats.generation).toBeGreaterThan(10);
  expect(ranStats.markedCells).toBeGreaterThan(5);
  expect(telemetry.generation).toBe(ranStats.generation);
  await demo.capture(page, "classic-ant-and-life", "Emergent substrate trail with active green Game of Life cells.");

  await narrator.speakDuring(page, NARRATION.stats, async () => {
    await dockSettings(page, paced);
    await switchSettingsTab(page, "tab-analysis", paced);
  });
  await showOutroSplash(page, narrator);
});
