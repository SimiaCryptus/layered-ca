import { createServer, type Server } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import type { Page } from "@playwright/test";
import { DemoReport } from "../demoReport";
import { DemoNarrator } from "../narrator";
import { createSplashHelpers } from "./splash";
import {
  demoClick,
  demoSelect,
  demoType,
  installDemoCursor,
} from "./uiMotion";

export { demoClick, demoSelect, demoType, installDemoCursor };

const PROJECT_NAME = "layered-ca";
const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..");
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
    let filePath = path.resolve(REPO_ROOT, rel);

    if (!filePath.startsWith(REPO_ROOT)) {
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
  const url = `http://127.0.0.1:${addr.port}/`;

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

/**
 * Smoothly scroll the page so the buttons, canvas, and stats bar are framed.
 */
export async function scrollToCanvas(page: Page, paced: boolean): Promise<void> {
  await page.evaluate((smooth) => {
    const buttons = document.querySelector(".buttons");
    if (buttons) {
      const top = buttons.getBoundingClientRect().top + window.scrollY - 16;
      window.scrollTo({ top: Math.max(0, top), behavior: smooth ? "smooth" : "instant" });
    }
  }, paced);
  if (paced) {
    await page.waitForTimeout(450);
  }
  await waitForRender(page);
}

/**
 * Smoothly scroll back to the top controls grid.
 */
export async function scrollToControls(page: Page, paced: boolean): Promise<void> {
  await page.evaluate((smooth) => {
    window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "instant" });
  }, paced);
  if (paced) {
    await page.waitForTimeout(450);
  }
  await waitForRender(page);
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
  const slider = page.locator(selector);
  await slider.scrollIntoViewIfNeeded();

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
  const input = page.locator(selector);
  await input.scrollIntoViewIfNeeded();
  if (paced) {
    await demoClick(page, input, paced, 120);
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
  const bits = page.locator(`${editorSelector} .rule-bit`);
  const count = await bits.count();
  for (let i = 0; i < Math.min(count, targetBits.length); i++) {
    const bitEl = bits.nth(i);
    const current = (await bitEl.textContent())?.trim();
    if (current !== targetBits[i]) {
      await demoClick(page, bitEl, paced, pauseBetweenMs);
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
  const buttons = page.locator("#activationModeEditor .rule-bit");
  const count = await buttons.count();
  for (let i = 0; i < Math.min(count, targetModes.length); i++) {
    const btn = buttons.nth(i);
    const current = (await btn.textContent())?.trim();
    if (current !== targetModes[i]) {
      await demoClick(page, btn, paced, pauseBetweenMs);
    }
  }
  await waitForRender(page);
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
  const label = (await startStopBtn.textContent())?.trim();
  if (label === "Start") {
    await demoClick(page, startStopBtn, paced, 150);
  }
  await page.waitForTimeout(paced ? durationMs : fastMs);
  if (stopAfter) {
    const curLabel = (await startStopBtn.textContent())?.trim();
    if (curLabel === "Stop") {
      await demoClick(page, startStopBtn, paced, 200);
    }
  }
  await waitForRender(page);
}

/**
 * Read current numeric stats from the stats bar.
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
  });
  const narrator = new DemoNarrator();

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
