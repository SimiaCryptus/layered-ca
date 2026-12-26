import { createServer, type Server } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import {
  DemoNarrator,
  DemoReport,
} from "../../../../packages/e2e-demo-kit/dist/index.js";
import { createSplashHelpers } from "./splash";
import {
  demoClick as rawDemoClick,
  demoSelect as rawDemoSelect,
  demoType,
  installDemoCursor,
} from "./uiMotion";

export { demoType, installDemoCursor };

const PROJECT_NAME = "layered-ca";
const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..");
const MATH_ROOT = path.resolve(REPO_ROOT, "..", "..");
export const DEMO_ROOT = path.join(REPO_ROOT, "demo");
export const SERIES_DIR = path.join(DEMO_ROOT, "series");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
};

const splash = createSplashHelpers({
  brandLabel: "Layered Cellular Automata",
  repoUrl: "https://math.cognotik.com/experiments/layered_ca/index.html",
  installCmd: "cd experiments/layered_ca && python3 -m http.server 8080",
});

export const { showIntroSplash, showOutroSplash } = splash;

interface StaticServer {
  url: string;
  stop: () => Promise<void>;
}

async function startStaticAppServer(): Promise<StaticServer> {
  const server: Server = createServer((req, res) => {
    const rawUrl = req.url ?? "/";
    const pathname = decodeURIComponent(rawUrl.split("?")[0] ?? "/");
    const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    let filePath = path.resolve(MATH_ROOT, rel);

    if (!filePath.startsWith(MATH_ROOT)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }

    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      res.writeHead(404);
      res.end(`Not found: ${pathname}`);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
    const body = readFileSync(filePath);
    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    });
    res.end(body);
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const addr = server.address() as AddressInfo;
  const url = `http://127.0.0.1:${addr.port}/experiments/layered_ca/index.html`;

  return {
    url,
    stop: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

/**
 * Install a deterministic Mulberry32 PRNG before page scripts run so ant
 * headings, probabilistic life activation, and randomizers are reproducible.
 */
export async function seedDeterministicRandom(
  page: Page,
  seed: number,
): Promise<void> {
  await page.addInitScript((initialSeed: number) => {
    let a = initialSeed >>> 0;
    Math.random = () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, seed);
}

/**
 * Wait two animation frames so the canvas has rendered the latest state.
 */
export async function waitForRender(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

export type SettingsTabId =
  | "tab-sim"
  | "tab-rules"
  | "tab-analysis"
  | "tab-vis"
  | "tab-about";

/**
 * Wait until the revamped experiment UI shell and canvas are fully booted.
 */
export async function waitForAppReady(page: Page): Promise<void> {
  await page.locator("#canvas").waitFor({ state: "visible" });
  await page.locator(".exp-hud").waitFor({ state: "visible" });
  await page.locator("#telemetry").waitFor({ state: "visible" });
  await page.waitForFunction(() => Boolean((window as any).ExperimentUI));
  await waitForRender(page);
}

/**
 * Check whether the centralized Settings popup is currently open.
 */
export async function isSettingsOpen(page: Page): Promise<boolean> {
  return page.locator("#settings-popup").isVisible();
}

/**
 * Open the centralized Settings popup if it is currently closed.
 */
export async function openSettings(page: Page, paced: boolean): Promise<void> {
  if (await isSettingsOpen(page)) return;
  await rawDemoClick(page, page.locator("#btn-settings"), paced, 200);
  await page.locator("#settings-popup").waitFor({ state: "visible" });
  await waitForRender(page);
}

/**
 * Close the centralized Settings popup if it is currently open.
 */
export async function closeSettings(page: Page, paced: boolean): Promise<void> {
  if (!(await isSettingsOpen(page))) return;
  await rawDemoClick(page, page.locator("#btn-close-settings"), paced, 200);
  await page.locator("#settings-popup").waitFor({ state: "hidden" });
  await waitForRender(page);
}

/**
 * Open and dock the Settings popup to the right split-pane so controls and
 * canvas remain visible side-by-side.
 */
export async function dockSettings(page: Page, paced: boolean): Promise<void> {
  await openSettings(page, paced);
  const dock = await page.locator("#app").getAttribute("data-dock");
  if (dock !== "right") {
    await rawDemoClick(page, page.locator("#btn-dock"), paced, 220);
    await waitForRender(page);
  }
}

/**
 * Undock the Settings popup back to a floating window (if open and docked).
 */
export async function undockSettings(page: Page, paced: boolean): Promise<void> {
  if (!(await isSettingsOpen(page))) return;
  const dock = await page.locator("#app").getAttribute("data-dock");
  if (dock !== "float") {
    await rawDemoClick(page, page.locator("#btn-dock"), paced, 220);
    await waitForRender(page);
  }
}

/**
 * Switch to a specific `[role="tab"]` inside the Settings popup.
 */
export async function switchSettingsTab(
  page: Page,
  tabId: SettingsTabId,
  paced: boolean,
): Promise<void> {
  await openSettings(page, paced);
  const tab = page.locator(`#${tabId}`);
  const selected = await tab.getAttribute("aria-selected");
  if (selected !== "true") {
    await rawDemoClick(page, tab, paced, 180);
    await waitForRender(page);
  }
}

/**
 * Expand a collapsible `<details class="exp-section">` by its `data-section-id`.
 */
export async function expandSection(
  page: Page,
  sectionId: string,
  paced: boolean,
): Promise<void> {
  const section = page.locator(`details.exp-section[data-section-id="${sectionId}"]`);
  const isOpen = await section.evaluate((el) => (el as HTMLDetailsElement).open);
  if (!isOpen) {
    await rawDemoClick(
      page,
      section.locator(":scope > summary.exp-section-summary"),
      paced,
      160,
    );
    await waitForRender(page);
  }
}

/**
 * Ensure any control (by CSS selector or Locator) is visible and interactable:
 * if it lives inside `#settings-popup`, opens the popup, switches to its owning
 * `[role="tab"]`, expands its collapsed `<details class="exp-section">` if needed,
 * and scrolls it into view.
 */
export async function ensureControlVisible(
  page: Page,
  target: string | Locator,
  paced: boolean,
): Promise<Locator> {
  const locator = typeof target === "string" ? page.locator(target) : target;
  const info = await locator.evaluate((el) => {
    const popup = el.closest("#settings-popup");
    const panel = el.closest('[role="tabpanel"]');
    const section = el.closest("details.exp-section") as HTMLDetailsElement | null;
    return {
      inPopup: Boolean(popup),
      tabId: panel?.getAttribute("aria-labelledby") ?? null,
      sectionId: section?.dataset.sectionId ?? null,
      sectionOpen: section ? section.open : true,
    };
  });

  if (info.inPopup && info.tabId) {
    await openSettings(page, paced);
    await switchSettingsTab(page, info.tabId as SettingsTabId, paced);
    if (info.sectionId && !info.sectionOpen) {
      await expandSection(page, info.sectionId, paced);
    }
  }

  await locator.scrollIntoViewIfNeeded();
  return locator;
}

/**
 * Click a locator, automatically revealing it first if it resides inside a
 * hidden Settings tab or collapsed section.
 */
export async function demoClick(
  page: Page,
  locator: Locator,
  enabled: boolean,
  postPauseMs = 340,
): Promise<void> {
  await ensureControlVisible(page, locator, enabled);
  await rawDemoClick(page, locator, enabled, postPauseMs);
}

/**
 * Select an option in a `<select>`, automatically revealing it first if it
 * resides inside a hidden Settings tab or collapsed section.
 */
export async function demoSelect(
  page: Page,
  locator: Locator,
  value: string,
  enabled: boolean,
  postPauseMs = 380,
): Promise<void> {
  await ensureControlVisible(page, locator, enabled);
  await rawDemoSelect(page, locator, value, enabled, postPauseMs);
}

/**
 * Smoothly animate an integer range slider (`<input type="range">`) to
 * `targetValue`, moving the visible cursor along the track when `paced` is true.
 */
export async function demoSweepSlider(
  page: Page,
  selector: string,
  targetValue: number,
  paced: boolean,
  options: { steps?: number; durationMs?: number; pauseAfterMs?: number } = {},
): Promise<void> {
  const { steps = 16, durationMs = 550, pauseAfterMs = 200 } = options;
  const slider = await ensureControlVisible(page, selector, paced);

  const meta = await slider.evaluate((el) => {
    const input = el as HTMLInputElement;
    return {
      min: parseFloat(input.min || "0"),
      max: parseFloat(input.max || "100"),
      cur: parseFloat(input.value || "0"),
    };
  });

  if (!paced) {
    await slider.evaluate((el, val) => {
      const input = el as HTMLInputElement;
      input.value = String(Math.round(val));
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }, targetValue);
    await waitForRender(page);
    return;
  }

  const box = await slider.boundingBox();
  const fracFor = (v: number) =>
    meta.max === meta.min
      ? 0.5
      : Math.max(0, Math.min(1, (v - meta.min) / (meta.max - meta.min)));

  if (box) {
    const startX = box.x + 8 + (box.width - 16) * fracFor(meta.cur);
    const y = box.y + box.height / 2;
    await page.mouse.move(startX, y, { steps: 10 });
    await page.waitForTimeout(60);
  }

  const stepDelay = Math.max(16, Math.round(durationMs / steps));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const val = Math.round(meta.cur + (targetValue - meta.cur) * t);
    if (box) {
      const x = box.x + 8 + (box.width - 16) * fracFor(val);
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y, { steps: 1 });
    }
    await slider.evaluate((el, v) => {
      const input = el as HTMLInputElement;
      input.value = String(v);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, val);
    await page.waitForTimeout(stepDelay);
  }

  await slider.evaluate((el, v) => {
    const input = el as HTMLInputElement;
    input.value = String(Math.round(v));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, targetValue);
  await waitForRender(page);
  await page.waitForTimeout(pauseAfterMs);
}

/**
 * Set a numeric input (`<input type="number">`) with visible cursor focus when paced.
 */
export async function demoSetNumber(
  page: Page,
  selector: string,
  value: number,
  paced: boolean,
  pauseAfterMs = 200,
): Promise<void> {
  const input = await ensureControlVisible(page, selector, paced);
  if (paced) {
    await rawDemoClick(page, input, paced, 120);
  }
  await input.fill(String(value));
  await input.dispatchEvent("input");
  await input.dispatchEvent("change");
  await waitForRender(page);
  if (paced) {
    await page.waitForTimeout(pauseAfterMs);
  }
}

/**
 * Click individual bit buttons inside `#antRuleEditor` or `#activationMaskEditor`
 * until the binary string matches `targetBits` (e.g. "1100").
 */
export async function setRuleBits(
  page: Page,
  editorSelector: "#antRuleEditor" | "#activationMaskEditor",
  targetBits: string,
  paced: boolean,
  pauseBetweenMs = 180,
): Promise<void> {
  await ensureControlVisible(page, editorSelector, paced);
  const bits = page.locator(`${editorSelector} .rule-bit`);
  const count = await bits.count();
  for (let i = 0; i < Math.min(count, targetBits.length); i++) {
    const bitEl = bits.nth(i);
    const current = (await bitEl.textContent())?.trim();
    if (current !== targetBits[i]) {
      await rawDemoClick(page, bitEl, paced, pauseBetweenMs);
    }
  }
  await waitForRender(page);
}

/**
 * Click individual mode buttons inside `#activationModeEditor` until they match
 * `targetModes` (a string of "+" and "-", e.g. "+-+-").
 */
export async function setActivationModes(
  page: Page,
  targetModes: string,
  paced: boolean,
  pauseBetweenMs = 180,
): Promise<void> {
  await ensureControlVisible(page, "#activationModeEditor", paced);
  const buttons = page.locator("#activationModeEditor .rule-bit");
  const count = await buttons.count();
  for (let i = 0; i < Math.min(count, targetModes.length); i++) {
    const btn = buttons.nth(i);
    const current = (await btn.textContent())?.trim();
    if (current !== targetModes[i]) {
      await rawDemoClick(page, btn, paced, pauseBetweenMs);
    }
  }
  await waitForRender(page);
}

/**
 * Return true if the simulation is currently running (HUD button reads "⏸ Stop").
 */
export async function isSimulationRunning(page: Page): Promise<boolean> {
  const label = (await page.locator("#startStop").textContent())?.trim() ?? "";
  return label.includes("Stop");
}

/**
 * Pause the simulation if it is currently running.
 */
export async function stopSimulation(
  page: Page,
  paced: boolean,
  postPauseMs = 200,
): Promise<void> {
  if (await isSimulationRunning(page)) {
    await rawDemoClick(page, page.locator("#startStop"), paced, postPauseMs);
    await waitForRender(page);
  }
}

/**
 * Start the simulation if stopped, let it run for `durationMs` (or `fastMs`
 * when unpaced), and optionally pause it afterward.
 */
export async function runSimulation(
  page: Page,
  options: {
    durationMs: number;
    fastMs?: number;
    stopAfter?: boolean;
    paced: boolean;
  },
): Promise<void> {
  const { durationMs, fastMs = 200, stopAfter = true, paced } = options;
  const startStopBtn = page.locator("#startStop");
  if (!(await isSimulationRunning(page))) {
    await rawDemoClick(page, startStopBtn, paced, 150);
  }
  await page.waitForTimeout(paced ? durationMs : fastMs);
  if (stopAfter) {
    await stopSimulation(page, paced, 200);
  } else {
    await waitForRender(page);
  }
}

/**
 * Read the floating HUD telemetry pill (`#telemetry`, e.g. "gen 42 · life 18").
 */
export async function readTelemetry(page: Page): Promise<{
  raw: string;
  generation: number;
  liveCells: number;
}> {
  const raw = (await page.locator("#telemetry").textContent())?.trim() ?? "";
  const genMatch = /gen\s+(\d+)/i.exec(raw);
  const lifeMatch = /life\s+(\d+)/i.exec(raw);
  return {
    raw,
    generation: genMatch ? parseInt(genMatch[1], 10) : 0,
    liveCells: lifeMatch ? parseInt(lifeMatch[1], 10) : 0,
  };
}

/**
 * Read current numeric stats from the Analysis tab metrics elements.
 */
export async function readStats(page: Page): Promise<{
  generation: number;
  antSteps: number;
  markedCells: number;
  liveCells: number;
  inhibitedCells: number;
  activeAnts: number;
  currentMask: string;
}> {
  return page.evaluate(() => ({
    generation: parseInt(document.getElementById("generation")?.textContent ?? "0", 10),
    antSteps: parseInt(document.getElementById("antSteps")?.textContent ?? "0", 10),
    markedCells: parseInt(document.getElementById("markedCells")?.textContent ?? "0", 10),
    liveCells: parseInt(document.getElementById("liveCells")?.textContent ?? "0", 10),
    inhibitedCells: parseInt(document.getElementById("inhibitedCells")?.textContent ?? "0", 10),
    activeAnts: parseInt(document.getElementById("numAntsDisplay")?.textContent ?? "0", 10),
    currentMask: (document.getElementById("currentMask")?.textContent ?? "").trim(),
  }));
}

export interface EpisodeContext {
  slug: string;
  title: string;
  appUrl: string;
  demo: DemoReport;
  narrator: DemoNarrator;
  stopAll: (passed: boolean, rawVideoPath?: string) => Promise<void>;
}

export async function setupEpisode(options: {
  slug: string;
  title: string;
  narrationLines: readonly string[];
}): Promise<EpisodeContext> {
  const episodeDir = path.join(SERIES_DIR, options.slug);
  const demo = new DemoReport({
    demoDir: episodeDir,
    demoRoot: DEMO_ROOT,
    title: options.title,
    projectName: PROJECT_NAME,
    experimentHref: "../../../index.html",
    companionHref: "../../../../../companion/layered-ca/index.html",
  });
  const narrator = new DemoNarrator({
    onSpeak: (text) => demo.logNarration(text),
  });

  demo.init();
  await narrator.prerender(options.narrationLines);

  if (process.env.DEMO_THEME?.trim()) {
    demo.setTheme(process.env.DEMO_THEME.trim());
  }

  const server = await startStaticAppServer();

  return {
    slug: options.slug,
    title: options.title,
    appUrl: server.url,
    demo,
    narrator,
    stopAll: async (passed: boolean, rawVideoPath?: string) => {
      try {
        if (passed && narrator.enabled && rawVideoPath) {
          const composed = narrator.composeVideo(
            rawVideoPath,
            demo.demoDir,
            "video",
          );
          demo.setVideo({
            videoRelPath: path.basename(composed.videoPath),
            srtRelPath: path.basename(composed.srtPath),
            vttRelPath: path.basename(composed.vttPath),
            ttsProvider: composed.provider,
            durationSec: composed.durationSec,
            cueCount: composed.cueCount,
          });
        }
      } finally {
        narrator.cleanup();
        demo.write();
        await server.stop();
      }
    },
  };
}
