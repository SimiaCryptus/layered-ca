import { test, expect } from "@playwright/test";
import {
  closeSettings,
  demoClick,
  demoSelect,
  demoSweepSlider,
  dockSettings,
  installDemoCursor,
  readStats,
  runSimulation,
  seedDeterministicRandom,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForAppReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "A single ant is hypnotic, but up to eight ants can share the same substrate, colliding and rewriting each other's trails.",
  offsetCorners:
    "Let's deploy four ants in the corners using Offset Rules. Each ant rotates the base turning rule by one bit, producing symmetric kaleidoscopic interference.",
  watchCorners:
    "Notice the numbered ants advancing from all four corners, weaving distinct patches that soon collide and cross-pollinate Life.",
  gridIndependent:
    "Now let's scale up to six ants in a Grid Pattern with Independent Rules, where every ant improvises its own binary turning table.",
  closing:
    "Six independent agents turn the canvas into a living tapestry of competing highways and interlocking colonies.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "04-multi-ant-choreography",
    title: "Episode 4 — Multi-Ant Swarms & Synchronization",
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

test("Episode 4: Multi-ant spawn modes and synchronization strategies", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await seedDeterministicRandom(page, 404);
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 4",
    title: "Multi-Ant Swarms",
    subtitle: "Coordinate up to eight ants with spawn geometries and rule sync modes.",
    commands: ["4 Ants / Corners", "Offset Rules", "6 Ants / Grid"],
  });

  await page.goto(appUrl);
  await waitForAppReady(page);
  await demoSelect(page, page.locator("#gridSize"), "100", false);
  await demoSweepSlider(page, "#speed", 1, false);
  await closeSettings(page, false);

  await narrator.say(page, NARRATION.intro);

  await narrator.speakDuring(page, NARRATION.offsetCorners, async () => {
    await dockSettings(page, paced);
    await demoSweepSlider(page, "#numAnts", 4, paced, { steps: 10, durationMs: 450, pauseAfterMs: 150 });
    await demoSelect(page, page.locator("#antSpawnMode"), "corners", paced, 250);
    await demoSelect(page, page.locator("#antSync"), "offset", paced, 250);
    await closeSettings(page, paced);
    await demoClick(page, page.locator("#reset"), paced, 200);
  });

  await expect(page.locator("#numAntsDisplay")).toHaveText("4");
  await demo.capture(page, "four-ants-corners-ready", "Four ants positioned at the corners with Offset Rules enabled.");

  await narrator.speakDuring(page, NARRATION.watchCorners, async () => {
    await runSimulation(page, {
      durationMs: 3600,
      fastMs: 280,
      stopAfter: true,
      paced,
    });
  });

  const stats1 = await readStats(page);
  expect(stats1.activeAnts).toBe(4);
  expect(stats1.antSteps).toBeGreaterThan(40);
  await demo.capture(page, "four-ants-offset-trails", "Four corner ants weaving offset-rule patterns across the grid.");

  await narrator.speakDuring(page, NARRATION.gridIndependent, async () => {
    await dockSettings(page, paced);
    await demoSweepSlider(page, "#numAnts", 6, paced, { steps: 10, durationMs: 400, pauseAfterMs: 150 });
    await demoSelect(page, page.locator("#antSpawnMode"), "grid", paced, 250);
    await demoSelect(page, page.locator("#antSync"), "independent", paced, 250);
    await closeSettings(page, paced);
    await demoClick(page, page.locator("#reset"), paced, 200);
    await runSimulation(page, {
      durationMs: 3600,
      fastMs: 280,
      stopAfter: true,
      paced,
    });
  });

  const stats2 = await readStats(page);
  expect(stats2.activeAnts).toBe(6);
  expect(stats2.antSteps).toBeGreaterThan(60);
  await demo.capture(page, "six-ants-grid-independent", "Six independent ants spawned in a grid pattern producing dense multi-agent interference.");

  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
