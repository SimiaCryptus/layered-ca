#!/usr/bin/env node
/**
 * Layered Cellular Automata (layered-ca) — Headless Node.js CLI
 *
 * Subcommands:
 *   run      --config <file.json | url> [--preset <name>] [--steps N] [--seed S] [--out dir]
 *   sweep    [--steps N] [--seed S] [--out dir]
 *   discover [--steps N] [--seed S] [--out dir]
 *   verify   [--recipes <path>] [--steps N]
 */

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RECIPES_SCHEMA_URI,
  buildConfigEnvelope,
  buildShareUrl,
  loadConfigInput,
  loadRecipesFile,
} from '../../../scripts/lib/experiment-cli-kit.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_ROOT = path.resolve(__dirname, '..');
const SLUG = 'layered-ca';

const DEFAULTS = {
  speed: 30,
  gridSize: 150,
  numColors: 4,
  numAnts: 1,
  antSpawnMode: 'center',
  antSync: 'synchronized',
  antRule: [0, 1, 0, 1],
  activationMask: [1, 0, 1, 0],
  activationMode: [1, 0, 1, 0],
  lifeRadius: 2,
  birthRule: 3,
  survivalMin: 2,
  survivalMax: 3,
  antActivationRadius: 2,
  activationProbability: 0.4,
};

const URL_KEYS = {
  speed: 'spd',
  gridSize: 'grid',
  numColors: 'colors',
  numAnts: 'ants',
  antSpawnMode: 'spawn',
  antSync: 'sync',
  antRule: 'rule',
  activationMask: 'mask',
  activationMode: 'mode',
  lifeRadius: 'lr',
  birthRule: 'b',
  survivalMin: 'smin',
  survivalMax: 'smax',
  antActivationRadius: 'ar',
  activationProbability: 'ap',
};

const KEY_TO_PROP = Object.fromEntries(Object.entries(URL_KEYS).map(([p, k]) => [k, p]));

const PRESETS = {
  default: {},
  'quad-swarm': {
    numAnts: 4,
    antSpawnMode: 'corners',
    antSync: 'offset',
    numColors: 4,
    antRule: [0, 1, 1, 0],
    activationMask: [1, 0, 1, 1],
    activationMode: [1, 0, 1, 0],
    speed: 15,
  },
  'inhibitor-garden': {
    numColors: 6,
    numAnts: 2,
    antSpawnMode: 'center',
    antSync: 'synchronized',
    antRule: [0, 1, 1, 0, 1, 0],
    activationMask: [1, 1, 0, 1, 1, 0],
    activationMode: [1, 0, 0, 1, 0, 0],
    lifeRadius: 3,
    birthRule: 4,
    survivalMin: 3,
    survivalMax: 5,
    antActivationRadius: 3,
    activationProbability: 0.55,
    speed: 20,
  },
  'crystal-lattice': {
    numColors: 8,
    numAnts: 4,
    antSpawnMode: 'grid',
    antSync: 'synchronized',
    antRule: [0, 1, 0, 1, 1, 0, 1, 0],
    activationMask: [1, 0, 1, 0, 1, 0, 1, 0],
    activationMode: [1, 1, 0, 0, 1, 1, 0, 0],
    lifeRadius: 1,
    birthRule: 3,
    survivalMin: 2,
    survivalMax: 3,
    antActivationRadius: 2,
    activationProbability: 0.35,
    speed: 15,
  },
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function parseBits(raw, length, fallback) {
  let arr = fallback;
  if (Array.isArray(raw)) {
    arr = raw.map((v) => (Number(v) ? 1 : 0));
  } else if (typeof raw === 'string' || typeof raw === 'number') {
    const clean = String(raw).replace(/[^01]/g, '');
    if (clean.length >= 2) arr = [...clean].map((c) => (c === '1' ? 1 : 0));
  }
  const out = [];
  for (let i = 0; i < length; i++) {
    out.push(i < arr.length ? arr[i] : fallback[i % fallback.length]);
  }
  return out;
}

function serializeBits(arr) {
  return arr.map((b) => (b ? '1' : '0')).join('');
}

function normalizeParams(raw = {}) {
  const mapped = {};
  for (const [k, v] of Object.entries(raw)) {
    const prop = KEY_TO_PROP[k] || k;
    mapped[prop] = v;
  }
  const merged = { ...DEFAULTS, ...mapped };
  merged.gridSize = Number(merged.gridSize);
  merged.numColors = Math.max(2, Math.min(8, Number(merged.numColors)));
  merged.numAnts = Math.max(1, Math.min(8, Number(merged.numAnts)));
  merged.lifeRadius = Math.max(1, Math.min(5, Number(merged.lifeRadius)));
  merged.birthRule = Number(merged.birthRule);
  merged.survivalMin = Number(merged.survivalMin);
  merged.survivalMax = Number(merged.survivalMax);
  merged.antActivationRadius = Math.max(0, Math.min(5, Number(merged.antActivationRadius)));
  merged.activationProbability = Math.max(0, Math.min(1, Number(merged.activationProbability)));
  merged.speed = Number(merged.speed);
  merged.antRule = parseBits(merged.antRule, merged.numColors, DEFAULTS.antRule);
  merged.activationMask = parseBits(merged.activationMask, merged.numColors, DEFAULTS.activationMask);
  merged.activationMode = parseBits(merged.activationMode, merged.numColors, DEFAULTS.activationMode);
  return merged;
}

function diffFromDefaults(params) {
  const diff = {};
  for (const [k, defVal] of Object.entries(DEFAULTS)) {
    const val = params[k];
    if (Array.isArray(defVal)) {
      if (serializeBits(val) !== serializeBits(defVal)) diff[k] = val;
    } else if (val !== defVal) {
      diff[k] = val;
    }
  }
  return diff;
}

function toUrlParams(diff) {
  const out = {};
  for (const [k, v] of Object.entries(diff)) {
    const uk = URL_KEYS[k] || k;
    out[uk] = Array.isArray(v) ? serializeBits(v) : v;
  }
  return out;
}

function getAntSpawnPositions(gridSize, numAnts, mode, rng) {
  const positions = [];
  const cx = Math.floor(gridSize / 2);
  const cy = Math.floor(gridSize / 2);
  if (mode === 'center') {
    for (let i = 0; i < numAnts; i++) {
      const ang = (i / numAnts) * 2 * Math.PI;
      const r = Math.min(5, i * 2);
      positions.push({ x: Math.floor(cx + Math.cos(ang) * r), y: Math.floor(cy + Math.sin(ang) * r) });
    }
  } else if (mode === 'corners') {
    const corners = [
      { x: 10, y: 10 },
      { x: gridSize - 10, y: 10 },
      { x: gridSize - 10, y: gridSize - 10 },
      { x: 10, y: gridSize - 10 },
      { x: cx, y: 10 },
      { x: gridSize - 10, y: cy },
      { x: cx, y: gridSize - 10 },
      { x: 10, y: cy },
    ];
    for (let i = 0; i < numAnts; i++) positions.push(corners[i % corners.length]);
  } else if (mode === 'grid') {
    const gs = Math.ceil(Math.sqrt(numAnts));
    const spacing = Math.floor(gridSize / (gs + 1));
    for (let i = 0; i < numAnts; i++) {
      positions.push({ x: spacing * ((i % gs) + 1), y: spacing * (Math.floor(i / gs) + 1) });
    }
  } else if (mode === 'edges') {
    for (let i = 0; i < numAnts; i++) {
      const edge = i % 4;
      const p = (i / numAnts) * 0.8 + 0.1;
      if (edge === 0) positions.push({ x: Math.floor(gridSize * p), y: 10 });
      else if (edge === 1) positions.push({ x: gridSize - 10, y: Math.floor(gridSize * p) });
      else if (edge === 2) positions.push({ x: Math.floor(gridSize * (1 - p)), y: gridSize - 10 });
      else positions.push({ x: 10, y: Math.floor(gridSize * (1 - p)) });
    }
  } else {
    for (let i = 0; i < numAnts; i++) {
      positions.push({
        x: Math.floor(rng() * (gridSize - 20)) + 10,
        y: Math.floor(rng() * (gridSize - 20)) + 10,
      });
    }
  }
  return positions;
}

function getAntTable(base, numColors, sync, idx, rng) {
  if (sync === 'independent') {
    return Array.from({ length: numColors }, () => Math.floor(rng() * 2));
  }
  if (sync === 'offset') {
    const arr = [...base];
    for (let i = 0; i < idx; i++) arr.push(arr.shift());
    return arr;
  }
  return [...base];
}

export function simulateConfig(rawParams, { steps = 300, seed = 42, recordSeries = false } = {}) {
  const params = normalizeParams(rawParams);
  const rng = mulberry32(seed);
  const N = params.gridSize;
  const sub = new Uint8Array(N * N);
  let life = new Uint8Array(N * N);
  const marked = new Uint8Array(N * N);
  const inhib = new Uint8Array(N * N);

  const pos = getAntSpawnPositions(N, params.numAnts, params.antSpawnMode, rng);
  const ants = [];
  for (let i = 0; i < params.numAnts; i++) {
    ants.push({
      id: i,
      x: pos[i].x,
      y: pos[i].y,
      dir: Math.floor(rng() * 4),
      steps: 0,
      rule: getAntTable(params.antRule, params.numColors, params.antSync, i, rng),
    });
  }

  const dxDir = [0, 1, 0, -1];
  const dyDir = [-1, 0, 1, 0];

  // Precompute Euclidean offsets for ant activation and Life
  const antOffsets = [];
  if (params.antActivationRadius > 0) {
    const r = params.antActivationRadius;
    const r2 = r * r;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx === 0 && dy === 0) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 <= r2) {
          const chance = Math.max(0, 1 - Math.sqrt(d2) / (r + 1)) * params.activationProbability;
          antOffsets.push([dx, dy, chance]);
        }
      }
    }
  }

  const lifeOffsets = [];
  {
    const r = params.lifeRadius;
    const r2 = r * r;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx === 0 && dy === 0) continue;
        if (dx * dx + dy * dy <= r2) lifeOffsets.push([dx, dy]);
      }
    }
  }

  const series = [];
  let peakLive = 0;
  let peakInhib = 0;
  let liveSum = 0;

  for (let gen = 1; gen <= steps; gen++) {
    // 1. Move all ants
    for (const ant of ants) {
      const idx = ant.y * N + ant.x;
      const curColor = sub[idx];
      ant.dir = ant.rule[curColor] ? (ant.dir + 1) % 4 : (ant.dir + 3) % 4;
      const shouldActivate = params.activationMask[curColor];
      const isPos = params.activationMode[curColor];
      sub[idx] = (curColor + 1) % params.numColors;
      marked[idx] = 1;

      if (shouldActivate && antOffsets.length > 0) {
        for (let k = 0; k < antOffsets.length; k++) {
          const [dx, dy, p] = antOffsets[k];
          const nx = (ant.x + dx + N) % N;
          const ny = (ant.y + dy + N) % N;
          const nidx = ny * N + nx;
          const tc = sub[nidx];
          if (!params.activationMask[tc]) continue;
          if (tc !== 0 && !marked[nidx]) continue;
          if (rng() < p) {
            if (isPos) {
              life[nidx] = 1;
              inhib[nidx] = 0;
            } else {
              life[nidx] = 0;
              inhib[nidx] = 1;
            }
          }
        }
      }

      ant.x = (ant.x + dxDir[ant.dir] + N) % N;
      ant.y = (ant.y + dyDir[ant.dir] + N) % N;
      ant.steps++;
    }

    // 2. Update Life
    const nextLife = new Uint8Array(N * N);
    let liveCount = 0;
    let inhibCount = 0;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const idx = y * N + x;
        const sc = sub[idx];
        if (!params.activationMask[sc]) continue;
        if (sc !== 0 && !marked[idx]) continue;
        if (inhib[idx] === 1) {
          if (rng() < 0.1) inhib[idx] = 0;
          else inhibCount++;
          continue;
        }
        const cellMode = params.activationMode[sc];
        let neighbors = 0;
        for (let k = 0; k < lifeOffsets.length; k++) {
          const [dx, dy] = lifeOffsets[k];
          const nx = (x + dx + N) % N;
          const ny = (y + dy + N) % N;
          const nidx = ny * N + nx;
          const nsc = sub[nidx];
          if (!params.activationMask[nsc]) continue;
          if (params.activationMode[nsc] !== cellMode) continue;
          if (nsc !== 0 && !marked[nidx]) continue;
          if (life[nidx] === 1) neighbors++;
        }
        if (life[idx] === 1) {
          const smin = cellMode ? params.survivalMin : Math.max(1, params.survivalMin - 1);
          const smax = cellMode ? params.survivalMax : params.survivalMax - 1;
          if (neighbors >= smin && neighbors <= smax) {
            nextLife[idx] = 1;
            liveCount++;
          }
        } else {
          const b = cellMode ? params.birthRule : Math.max(2, params.birthRule - 1);
          if (neighbors === b) {
            nextLife[idx] = 1;
            liveCount++;
          }
        }
      }
    }
    life = nextLife;
    if (liveCount > peakLive) peakLive = liveCount;
    if (inhibCount > peakInhib) peakInhib = inhibCount;
    liveSum += liveCount;

    if (recordSeries && (gen % 25 === 0 || gen === steps)) {
      series.push({ generation: gen, liveCells: liveCount, inhibitedCells: inhibCount });
    }
  }

  // Final observables
  let markedCount = 0;
  let finalLive = 0;
  let finalInhib = 0;
  const colorHist = new Uint32Array(params.numColors);
  for (let i = 0; i < N * N; i++) {
    if (marked[i]) {
      markedCount++;
      colorHist[sub[i]]++;
    }
    if (life[i]) finalLive++;
    if (inhib[i]) finalInhib++;
  }

  let colorEntropy = 0;
  if (markedCount > 0) {
    for (let c = 0; c < params.numColors; c++) {
      if (colorHist[c] > 0) {
        const p = colorHist[c] / markedCount;
        colorEntropy -= p * Math.log2(p);
      }
    }
  }

  const diff = diffFromDefaults(params);
  const envelope = buildConfigEnvelope({
    experiment: SLUG,
    version: 1,
    params: diff,
  });
  const url = buildShareUrl({
    baseHref: '../../index.html',
    params: toUrlParams(diff),
    autoplay: true,
    warmup: steps,
  });

  return {
    experiment: SLUG,
    params: diff,
    resolvedParams: params,
    envelope,
    url,
    metrics: {
      generations: steps,
      antSteps: steps * params.numAnts,
      markedCells: markedCount,
      markedFraction: Number((markedCount / (N * N)).toFixed(4)),
      liveCells: finalLive,
      peakLiveCells: peakLive,
      meanLiveCells: Number((liveSum / steps).toFixed(2)),
      inhibitedCells: finalInhib,
      peakInhibitedCells: peakInhib,
      substrateEntropyBits: Number(colorEntropy.toFixed(4)),
    },
    series,
  };
}

function parseArgs(argv) {
  const cmd = argv[0] && !argv[0].startsWith('-') ? argv[0] : 'help';
  const flags = {};
  for (let i = cmd === 'help' ? 0 : 1; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) flags[key] = true;
      else {
        flags[key] = next;
        i++;
      }
    }
  }
  return { cmd, flags };
}

function resolveFromFlags(flags) {
  let raw = {};
  let launchFlags = {};
  if (flags.preset) {
    if (!PRESETS[flags.preset]) throw new Error(`Unknown preset "${flags.preset}"`);
    Object.assign(raw, PRESETS[flags.preset]);
  }
  if (flags.config) {
    const loaded = loadConfigInput(flags.config);
    if (loaded.preset && PRESETS[loaded.preset]) Object.assign(raw, PRESETS[loaded.preset]);
    Object.assign(raw, loaded.params);
    launchFlags = loaded.launchFlags || {};
  }
  for (const k of Object.keys(DEFAULTS)) {
    if (flags[k] !== undefined) raw[k] = flags[k];
  }
  return { raw, launchFlags };
}

function buildSweepCandidates() {
  return [
    { label: 'classic-4-color', params: { gridSize: 100 } },
    { label: 'quad-swarm-offset', params: { ...PRESETS['quad-swarm'], gridSize: 100 } },
    { label: 'inhibitor-garden', params: { ...PRESETS['inhibitor-garden'], gridSize: 100 } },
    { label: 'crystal-lattice-von-neumann', params: { ...PRESETS['crystal-lattice'], gridSize: 100 } },
    {
      label: 'symmetric-rrll-crystal',
      params: {
        gridSize: 100,
        numColors: 4,
        antRule: [1, 1, 0, 0],
        activationMask: [1, 0, 1, 0],
        activationMode: [1, 0, 1, 0],
        speed: 10,
      },
    },
    {
      label: 'botanical-radius-3-bloom',
      params: {
        gridSize: 100,
        numAnts: 4,
        antSpawnMode: 'center',
        lifeRadius: 3,
        birthRule: 5,
        survivalMin: 3,
        survivalMax: 6,
        activationProbability: 0.6,
        speed: 15,
      },
    },
    {
      label: 'zero-seeding-barren-edge',
      params: {
        gridSize: 100,
        antActivationRadius: 0,
        activationProbability: 0,
      },
    },
    {
      label: 'full-mask-inhibition-war',
      params: {
        gridSize: 100,
        numAnts: 2,
        activationMask: [1, 1, 1, 1],
        activationMode: [1, 0, 1, 0],
        antActivationRadius: 3,
        activationProbability: 0.75,
        speed: 15,
      },
    },
  ];
}

function cmdRun(flags) {
  const { raw, launchFlags } = resolveFromFlags(flags);
  const steps = Number(flags.steps ?? launchFlags.warmup ?? 300);
  const seed = Number(flags.seed ?? launchFlags.seed ?? 42);
  const result = simulateConfig(raw, { steps, seed, recordSeries: true });
  if (flags.out) {
    const outDir = path.resolve(flags.out);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify({ ...result, series: undefined }, null, 2) + '\n');
    writeFileSync(path.join(outDir, 'timeseries.jsonl'), result.series.map((r) => JSON.stringify(r)).join('\n') + '\n');
  }
  console.log(JSON.stringify({ ...result, series: undefined }, null, 2));
}

function cmdSweep(flags) {
  const steps = Number(flags.steps ?? 300);
  const seed = Number(flags.seed ?? 42);
  const rows = buildSweepCandidates().map((c) => ({
    label: c.label,
    ...simulateConfig(c.params, { steps, seed }),
  }));
  if (flags.out) {
    const outDir = path.resolve(flags.out);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(
      path.join(outDir, 'results.jsonl'),
      rows.map((r) => JSON.stringify({ label: r.label, params: r.params, metrics: r.metrics, url: r.url })).join('\n') + '\n'
    );
  }
  console.table(
    rows.map((r) => ({
      label: r.label,
      marked: r.metrics.markedCells,
      live: r.metrics.liveCells,
      peakLive: r.metrics.peakLiveCells,
      inhib: r.metrics.inhibitedCells,
      peakInhib: r.metrics.peakInhibitedCells,
      H_sub: r.metrics.substrateEntropyBits,
    }))
  );
}

function cmdDiscover(flags) {
  const steps = Number(flags.steps ?? 300);
  const seed = Number(flags.seed ?? 42);
  const rows = buildSweepCandidates().map((c) => {
    const res = simulateConfig(c.params, { steps, seed });
    const m = res.metrics;
    const score = m.substrateEntropyBits + Math.log1p(m.peakLiveCells) * 0.4 + Math.log1p(m.peakInhibitedCells) * 0.3;
    return { label: c.label, ...res, score: Number(score.toFixed(3)) };
  });
  rows.sort((a, b) => b.score - a.score);
  const catalog = {
    $schema: RECIPES_SCHEMA_URI,
    experiment: SLUG,
    recipes: rows.slice(0, 6).map((r, i) => ({
      id: `R${i + 1}-${r.label}`,
      phenomenonId: `P${i + 1}`,
      title: r.label,
      regime: r.metrics.peakLiveCells === 0 ? 'pure-ant-substrate' : r.metrics.peakInhibitedCells > 0 ? 'inhibitory-ecosystem' : 'active-life-corridor',
      envelope: r.envelope,
      launchFlags: { autoplay: true, warmup: steps },
      url: r.url,
      metrics: r.metrics,
      summary: `Discovered ${r.label}: marked=${r.metrics.markedCells}, peakLive=${r.metrics.peakLiveCells}, peakInhib=${r.metrics.peakInhibitedCells}, H_sub=${r.metrics.substrateEntropyBits} bits.`,
    })),
  };
  if (flags.out) {
    const outDir = path.resolve(flags.out);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(path.join(outDir, 'recipes.json'), JSON.stringify(catalog, null, 2) + '\n');
  } else {
    console.log(JSON.stringify(catalog, null, 2));
  }
}

function cmdVerify(flags) {
  const steps = Number(flags.steps ?? 200);
  let failures = 0;
  const check = (name, ok, detail) => {
    console.log(`[verify] ${ok ? 'PASS' : 'FAIL'} ${name}: ${detail}`);
    if (!ok) failures++;
  };

  // 1. Determinism
  const a = simulateConfig({ gridSize: 100 }, { steps, seed: 42 });
  const b = simulateConfig({ gridSize: 100 }, { steps, seed: 42 });
  check('determinism', JSON.stringify(a.metrics) === JSON.stringify(b.metrics), `identical metrics (marked=${a.metrics.markedCells}, live=${a.metrics.liveCells})`);

  // 2. Zero-seeding invariant (antActivationRadius=0 => 0 live & 0 inhibited cells)
  const zero = simulateConfig({ gridSize: 100, antActivationRadius: 0 }, { steps, seed: 42 });
  check('zero-seeding-invariant', zero.metrics.peakLiveCells === 0 && zero.metrics.peakInhibitedCells === 0 && zero.metrics.markedCells > 0, `marked=${zero.metrics.markedCells}, peakLive=0, peakInhib=0`);

  // 3. Inhibition active in Inhibitor Garden
  const inh = simulateConfig({ ...PRESETS['inhibitor-garden'], gridSize: 100 }, { steps, seed: 42 });
  check('inhibition-activity', inh.metrics.peakInhibitedCells > 0, `peakInhib=${inh.metrics.peakInhibitedCells}`);

  // 4. Recipes check
  const recipesPath = flags.recipes
    ? path.resolve(flags.recipes)
    : path.join(EXP_ROOT, 'docs', 'education', 'recipes.json');
  if (flags.recipes || existsSync(recipesPath)) {
    const catalog = loadRecipesFile(recipesPath);
    check('recipes-schema', catalog.$schema === RECIPES_SCHEMA_URI && catalog.experiment === SLUG, `${catalog.recipes.length} recipes`);
    for (const r of catalog.recipes) {
      const merged = { ...(r.preset && PRESETS[r.preset] ? PRESETS[r.preset] : {}), ...(r.envelope?.params || {}) };
      const res = simulateConfig(merged, { steps: Math.min(Number(r.launchFlags?.warmup ?? steps), 300), seed: 42 });
      const urlOk = typeof r.url === 'string' && r.url.startsWith('../../index.html');
      check(`recipe:${r.id}`, urlOk && res.metrics.markedCells > 0, `marked=${res.metrics.markedCells}, peakLive=${res.metrics.peakLiveCells}, peakInhib=${res.metrics.peakInhibitedCells}, H=${res.metrics.substrateEntropyBits}`);
    }
  }

  if (failures > 0) process.exitCode = 1;
}

const { cmd, flags } = parseArgs(process.argv.slice(2));
switch (cmd) {
  case 'run': cmdRun(flags); break;
  case 'sweep': cmdSweep(flags); break;
  case 'discover': cmdDiscover(flags); break;
  case 'verify': cmdVerify(flags); break;
  default:
    console.log(`Layered CA CLI
Usage:
  node tools/cli.mjs run --config <file.json | url> [--preset <name>] [--steps N] [--seed S] [--out dir]
  node tools/cli.mjs sweep [--steps N] [--seed S] [--out dir]
  node tools/cli.mjs discover [--steps N] [--seed S] [--out dir]
  node tools/cli.mjs verify [--recipes docs/education/recipes.json] [--steps N]
`);
}
