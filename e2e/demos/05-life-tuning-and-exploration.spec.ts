import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoSelect,
  demoSetNumber,
  demoSweepSlider,
  installDemoCursor,
  readStats,
  runSimulation,
  scrollToCanvas,
  seedDeterministicRandom,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForRender,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Beyond Conway's classic thresholds, you can widen the Life search radius and customize birth and survival ranges for organic, botanical growth.",
  tuneLife:
    "Let's raise the search radius to three, set birth to five neighbors, widen survival from three to six, and launch four ants from the center.",
  watchBotanical:
    "With a wider neighborhood, Life forms slower, denser clusters that cling to the ants' freshly painted trails.",
  randomize:
    "For serendipitous discovery, click Randomize All to scramble rules, masks, and thresholds at once, then reset and start a brand-new world.",
  zoom:
    "Clicking the canvas expands the simulation to fullscreen zoom so you can inspect every pixel up close, and pressing Escape brings you right back.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "05-life-tuning-and-exploration",
    title: "Episode 5 — Generalized Life, Randomizer & Zoom",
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

test("Episode 5: Generalized Life rules, Randomize All, and fullscreen zoom", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await seedDeterministicRandom(page, 505);
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 5",
    title: "Generalized Life & Zoom",
    subtitle: "Tune extended Life neighborhoods, randomize worlds, and zoom fullscreen.",
    commands: ["Radius 3", "Randomize All", "Fullscreen Zoom"],
  });

  await page.goto(appUrl);
  await expect(page.locator("#canvas")).toBeVisible();
  await demoSelect(page, page.locator("#gridSize"), "100", false);
  await demoSweepSlider(page, "#speed", 1, false);
  await waitForRender(page);

  await narrator.say(page, NARRATION.intro);

  await narrator.speakDuring(page, NARRATION.tuneLife, async () => {
    await demoSweepSlider(page, "#numAnts", 4, paced, { steps: 8, durationMs: 350, pauseAfterMs: 120 });
    await demoSweepSlider(page, "#lifeRadius", 3, paced, { steps: 6, durationMs: 300, pauseAfterMs: 120 });
    await demoSetNumber(page, "#birthRule", 5, paced, 150);
    await demoSetNumber(page, "#survivalMin", 3, paced, 150);
    await demoSetNumber(page, "#survivalMax", 6, paced, 150);
    await scrollToCanvas(page, paced);
    await demoClick(page, page.locator("#reset"), paced, 180);
  });

  await expect(page.locator("#radiusValue")).toHaveText("3");
  await expect(page.locator("#birthRule")).toHaveValue("5");

  await narrator.speakDuring(page, NARRATION.watchBotanical, async () => {
    await runSimulation(page, {
      durationMs: 3200,
      fastMs: 260,
      stopAfter: true,
      paced,
    });
  });

  const stats1 = await readStats(page);
  expect(stats1.generation).toBeGreaterThan(10);
  await demo.capture(page, "generalized-life-bloom", "Generalized Life with radius 3, birth 5, and survival 3–6.");

  await narrator.speakDuring(page, NARRATION.randomize, async () => {
    await demoClick(page, page.locator("#randomize"), paced, 240);
    await demoSweepSlider(page, "#speed", 1, false);
    await scrollToCanvas(page, paced);
    await demoClick(page, page.locator("#reset"), paced, 200);
    await runSimulation(page, {
      durationMs: 3000,
      fastMs: 260,
      stopAfter: false,
      paced,
    });
  });

  await demo.capture(page, "randomized-world", "Fresh emergent world generated via Randomize All.");

  await narrator.speakDuring(page, NARRATION.zoom, async () => {
    await demoClick(page, page.locator("#canvas"), paced, 400);
    await expect(page.locator(".canvas-container")).toHaveClass(/zoomed/);
    if (paced) {
      await page.waitForTimeout(2200);
    } else {
      await page.waitForTimeout(150);
    }
    await demo.capture(page, "fullscreen-zoom", "Fullscreen zoomed canvas view of the live simulation.");
    await page.keyboard.press("Escape");
    await expect(page.locator(".canvas-container")).not.toHaveClass(/zoomed/);
    await waitForRender(page);
    const startStopBtn = page.locator("#startStop");
    if ((await startStopBtn.textContent())?.trim() === "Stop") {
      await demoClick(page, startStopBtn, paced, 200);
    }
  });

  await showOutroSplash(page, narrator);
});
