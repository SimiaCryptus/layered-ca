import { test, expect } from "@playwright/test";
import {
  closeSettings,
  demoSelect,
  demoSweepSlider,
  dockSettings,
  installDemoCursor,
  readStats,
  runSimulation,
  seedDeterministicRandom,
  setActivationModes,
  setRuleBits,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  switchSettingsTab,
  waitForAppReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Not every substrate color welcomes Life. The Life Activation Mask chooses which colors trigger Life, while each color's mode sets positive or negative activation.",
  positiveVsNegative:
    "Positive plus colors birth green Life colonies and clear inhibition. Negative minus colors extinguish Life and stamp dark red inhibition zones that decay over time.",
  configure:
    "Let's enable all four colors in the mask, alternate positive and negative modes, boost the activation radius and probability, and spawn two ants.",
  observe:
    "Watch green Life colonies surge along positive trails while crimson inhibition halos carve competing boundaries across the grid.",
  closing:
    "Mutual inhibition keeps positive and negative regions isolated, creating restless, shifting borders tracked right in the live and inhibited cell counters.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "03-activation-mask-and-inhibition",
    title: "Episode 3 — Positive & Negative Life Activation",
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

test("Episode 3: Positive and negative life activation masks and inhibition zones", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await seedDeterministicRandom(page, 303);
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 3",
    title: "Activation & Inhibition",
    subtitle: "Gate Life with binary masks and competing positive/negative zones.",
    commands: ["Mask 1111", "Mode +-+-", "Inhibition Zones"],
  });

  await page.goto(appUrl);
  await waitForAppReady(page);
  await demoSelect(page, page.locator("#gridSize"), "100", false);
  await demoSweepSlider(page, "#speed", 1, false);
  await dockSettings(page, false);
  await switchSettingsTab(page, "tab-rules", false);

  await narrator.say(page, NARRATION.intro);
  await narrator.say(page, NARRATION.positiveVsNegative);

  await narrator.speakDuring(page, NARRATION.configure, async () => {
    await demoSweepSlider(page, "#numAnts", 2, paced, { steps: 6, durationMs: 300, pauseAfterMs: 120 });
    await setRuleBits(page, "#activationMaskEditor", "1111", paced, 160);
    await setActivationModes(page, "+-+-", paced, 160);
    await demoSweepSlider(page, "#antActivationRadius", 4, paced, { steps: 8, durationMs: 350, pauseAfterMs: 120 });
    await demoSweepSlider(page, "#activationProbability", 75, paced, { steps: 10, durationMs: 350, pauseAfterMs: 150 });
  });

  await expect(page.locator("#activationMaskDisplay")).toHaveText("1111");
  await expect(page.locator("#currentMask")).toHaveText("1111");
  await demo.capture(page, "mask-and-mode-config", "All four colors enabled in mask 1111 with alternating +/- activation modes.");

  await narrator.speakDuring(page, NARRATION.observe, async () => {
    await closeSettings(page, paced);
    await runSimulation(page, {
      durationMs: 3800,
      fastMs: 300,
      stopAfter: true,
      paced,
    });
  });

  const stats = await readStats(page);
  expect(stats.generation).toBeGreaterThan(10);
  expect(stats.markedCells).toBeGreaterThan(10);
  await demo.capture(page, "positive-negative-zones", "Competing green Life colonies and dark red inhibition zones across the substrate.");

  await narrator.speakDuring(page, NARRATION.closing, async () => {
    await dockSettings(page, paced);
    await switchSettingsTab(page, "tab-analysis", paced);
  });
  await showOutroSplash(page, narrator);
});
