import { createExperimentConfig } from '../../../js/experiment-config.js';

const VALID_GRID_SIZES = [50, 75, 100, 125, 150, 175, 200, 250, 300, 400, 500];

function parseGridSize(raw) {
  const n = Number.parseInt(String(raw), 10);
  if (!Number.isFinite(n)) return 150;
  let best = VALID_GRID_SIZES[0];
  let bestDist = Math.abs(n - best);
  for (const s of VALID_GRID_SIZES) {
    const d = Math.abs(n - s);
    if (d < bestDist) {
      best = s;
      bestDist = d;
    }
  }
  return best;
}

function serializeBits(arr) {
  if (!Array.isArray(arr)) return '';
  return arr.map((b) => (b ? '1' : '0')).join('');
}

function parseBits(raw, fallback) {
  if (Array.isArray(raw)) {
    const bits = raw.slice(0, 8).map((v) => (Number(v) ? 1 : 0));
    return bits.length >= 2 ? bits : [...fallback];
  }
  if (typeof raw === 'string') {
    const clean = raw.replace(/[^01]/g, '').slice(0, 8);
    if (clean.length >= 2) {
      return [...clean].map((ch) => (ch === '1' ? 1 : 0));
    }
  }
  return [...fallback];
}

function normalizeBits(arr, length, fallback) {
  const src = Array.isArray(arr) ? arr : fallback;
  const out = [];
  for (let i = 0; i < length; i++) {
    const v = i < src.length ? src[i] : fallback[i % fallback.length];
    out.push(v ? 1 : 0);
  }
  return out;
}

const CONFIG_SCHEMA = {
  speed: { type: 'int', min: 1, max: 2000, default: 30, urlKey: 'spd' },
  gridSize: {
    type: 'int',
    min: 50,
    max: 500,
    default: 150,
    urlKey: 'grid',
    structural: true,
    parse: parseGridSize,
  },
  numColors: { type: 'int', min: 2, max: 8, default: 4, urlKey: 'colors', structural: true },
  numAnts: { type: 'int', min: 1, max: 8, default: 1, urlKey: 'ants', structural: true },
  antSpawnMode: {
    type: 'enum',
    options: ['center', 'corners', 'edges', 'random', 'grid'],
    default: 'center',
    urlKey: 'spawn',
    structural: true,
  },
  antSync: {
    type: 'enum',
    options: ['synchronized', 'independent', 'offset'],
    default: 'synchronized',
    urlKey: 'sync',
    structural: true,
  },
  antRule: {
    type: 'json',
    default: [0, 1, 0, 1],
    urlKey: 'rule',
    serialize: serializeBits,
    parse: (raw) => parseBits(raw, [0, 1, 0, 1]),
  },
  activationMask: {
    type: 'json',
    default: [1, 0, 1, 0],
    urlKey: 'mask',
    serialize: serializeBits,
    parse: (raw) => parseBits(raw, [1, 0, 1, 0]),
  },
  activationMode: {
    type: 'json',
    default: [1, 0, 1, 0],
    urlKey: 'mode',
    serialize: serializeBits,
    parse: (raw) => parseBits(raw, [1, 0, 1, 0]),
  },
  lifeRadius: { type: 'int', min: 1, max: 5, default: 2, urlKey: 'lr' },
  birthRule: { type: 'int', min: 1, max: 12, default: 3, urlKey: 'b' },
  survivalMin: { type: 'int', min: 1, max: 12, default: 2, urlKey: 'smin' },
  survivalMax: { type: 'int', min: 1, max: 12, default: 3, urlKey: 'smax' },
  antActivationRadius: { type: 'int', min: 0, max: 5, default: 2, urlKey: 'ar' },
  activationProbability: { type: 'float', min: 0, max: 1, precision: 2, default: 0.4, urlKey: 'ap' },
};

const PRESETS = {
  default: {
    label: 'Classic 4-Color',
    description: 'Single Langton ant on 4-color substrate gating Conway Life with alternating +/- activation.',
    params: {},
  },
  'quad-swarm': {
    label: 'Quad Swarm',
    description: 'Four corner-spawned ants with offset rules weaving intersecting life corridors.',
    params: {
      numAnts: 4,
      antSpawnMode: 'corners',
      antSync: 'offset',
      numColors: 4,
      antRule: [0, 1, 1, 0],
      activationMask: [1, 0, 1, 1],
      activationMode: [1, 0, 1, 0],
      speed: 15,
    },
  },
  'inhibitor-garden': {
    label: 'Inhibitor Garden',
    description: '6-color substrate with strong negative inhibition zones and extended radius-3 Life.',
    params: {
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
  },
  'crystal-lattice': {
    label: 'Crystal Lattice',
    description: 'Grid of 4 synchronized ants carving symmetric 8-color geometric highways.',
    params: {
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
  },
};

class BinaryCodedAutomata {
  constructor() {
    this.canvas = document.getElementById('canvas');
    this.stage = document.getElementById('stage');
    this.telemetry = document.getElementById('telemetry');
    this.ctx = this.canvas.getContext('2d');
    this.imageData = null;
    this.pixelData = null;
    this.gridSize = 150;
    this.cellSize = 4;
    this.running = false;
    this._runTimer = null;
    this.expConfig = null;
    this.generation = 0;
    this.isZoomed = false;
    // Multi-ant system
    this.numAnts = 1;
    this.antSpawnMode = 'center';
    this.antSync = 'synchronized';
    this.ants = [];

    // Binary system parameters
    this.numColors = 4;
    this.antRule = [0, 1, 0, 1];
    this.activationMask = [1, 0, 1, 0];
    this.activationMode = [1, 0, 1, 0]; // 1 = positive activation, 0 = negative activation
    this.colorPalette = [
      '#000000',
      '#333333',
      '#666666',
      '#999999',
      '#cc3333',
      '#3333cc',
      '#33cc33',
      '#cccc33',
    ];
    this.colorPaletteRGB = this.colorPalette.map((hex) => this.hexToRgb(hex));

    // Grid states
    this.substrateGrid = [];
    this.lifeGrid = [];
    this.markedGrid = [];
    this.inhibitionGrid = []; // Track cells that have been negatively activated

    // Parameters
    this.lifeRadius = 2;
    this.birthRule = 3;
    this.survivalMin = 2;
    this.survivalMax = 3;
    this.antActivationRadius = 2;
    this.activationProbability = 0.4;
    this.speed = 30;

    this.setupEventListeners();
    this.updateCanvasSize();
    this.updateColorGrid();
    this.updateRuleEditors();
    this.initializeAnts();
    this.reset();

    this.expConfig = createExperimentConfig({
      slug: 'layered-ca',
      version: 1,
      schema: CONFIG_SCHEMA,
      presets: PRESETS,
      getState: () => this.getConfigState(),
      applyState: (state, meta) => this.applyConfigState(state, meta),
      isRunning: () => this.running,
      onVisibilityPause: () => this.stopRun(),
      onVisibilityResume: () => this.startRun(),
      onLaunchFlags: ({ autoplay, warmup }) => {
        if (warmup > 0) {
          const steps = Math.min(warmup, 2000);
          for (let i = 0; i < steps; i++) {
            this.moveAllAnts();
            this.updateLife();
            this.generation++;
          }
          this.updateStats();
          this.draw();
        }
        if (autoplay === true) {
          this.startRun();
        } else if (autoplay === false) {
          this.stopRun();
        }
      },
    });
  }
  hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? {
          r: parseInt(result[1], 16),
          g: parseInt(result[2], 16),
          b: parseInt(result[3], 16),
        }
      : { r: 0, g: 0, b: 0 };
  }

  setupEventListeners() {
    document.getElementById('startStop').addEventListener('click', () => this.toggleSimulation());
    document.getElementById('step').addEventListener('click', () => this.step());
    document.getElementById('reset').addEventListener('click', () => this.reset());
    document.getElementById('randomize').addEventListener('click', () => this.randomize());
    document.getElementById('randomizeRule').addEventListener('click', () => this.randomizeRule());
    document.getElementById('randomizeMask').addEventListener('click', () => this.randomizeMask());
    // Canvas zoom functionality
    this.canvas.addEventListener('click', (e) => {
      e.preventDefault();
      this.toggleZoom();
    });
    // Keyboard shortcuts: ESC to exit zoom, Space to start/stop
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isZoomed) {
        this.toggleZoom();
        return;
      }
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        this.toggleSimulation();
      }
    });
    // Reflow canvas whenever the stage resizes (docking, undocking, splitter drag, viewport resize)
    const handleStageResize = () => {
      const prevW = this.canvas.width;
      const prevH = this.canvas.height;
      this.updateCanvasSize();
      if (
        this.substrateGrid.length === this.gridSize &&
        (this.canvas.width !== prevW || this.canvas.height !== prevH)
      ) {
        this.draw();
      }
    };
    if (typeof ResizeObserver === 'function' && this.stage) {
      new ResizeObserver(handleStageResize).observe(this.stage);
    }
    window.addEventListener('resize', handleStageResize);

    const resetDefaultsBtn = document.getElementById('btn-reset-defaults');
    if (resetDefaultsBtn) {
      resetDefaultsBtn.addEventListener('click', () => {
        if (this.expConfig) this.expConfig.resetDefaults({ push: true });
        else this.resetDefaults();
      });
    }

    document.getElementById('speed').addEventListener('input', (e) => {
      this.speed = parseInt(e.target.value, 10);
      const speedText =
        this.speed >= 1000 ? (this.speed / 1000).toFixed(1) + ' s' : this.speed + ' ms';
      document.getElementById('speedValue').textContent = speedText;
      this.expConfig?.notifyChange();
    });

    document.getElementById('numColors').addEventListener('input', (e) => {
      this.numColors = parseInt(e.target.value, 10);
      document.getElementById('numColorsValue').textContent = this.numColors;
      this.resizeRules();
      this.updateColorGrid();
      this.updateRuleEditors();
      this.updateRuleDisplay();
      this.expConfig?.notifyChange();
    });

    document.getElementById('numAnts').addEventListener('input', (e) => {
      this.numAnts = parseInt(e.target.value, 10);
      document.getElementById('numAntsValue').textContent = this.numAnts;
      this.initializeAnts();
      this.expConfig?.notifyChange();
    });

    document.getElementById('antSpawnMode').addEventListener('change', (e) => {
      this.antSpawnMode = e.target.value;
      this.initializeAnts();
      this.expConfig?.notifyChange();
    });

    document.getElementById('antSync').addEventListener('change', (e) => {
      this.antSync = e.target.value;
      this.initializeAnts();
      this.expConfig?.notifyChange();
    });

    document.getElementById('lifeRadius').addEventListener('input', (e) => {
      this.lifeRadius = parseInt(e.target.value, 10);
      document.getElementById('radiusValue').textContent = this.lifeRadius;
      this.expConfig?.notifyChange();
    });

    document.getElementById('birthRule').addEventListener('input', (e) => {
      this.birthRule = parseInt(e.target.value, 10);
      this.expConfig?.notifyChange();
    });

    document.getElementById('survivalMin').addEventListener('input', (e) => {
      this.survivalMin = parseInt(e.target.value, 10);
      this.expConfig?.notifyChange();
    });

    document.getElementById('survivalMax').addEventListener('input', (e) => {
      this.survivalMax = parseInt(e.target.value, 10);
      this.expConfig?.notifyChange();
    });

    document.getElementById('antActivationRadius').addEventListener('input', (e) => {
      this.antActivationRadius = parseInt(e.target.value, 10);
      document.getElementById('antRadiusValue').textContent = this.antActivationRadius;
      this.expConfig?.notifyChange();
    });

    document.getElementById('activationProbability').addEventListener('input', (e) => {
      this.activationProbability = parseInt(e.target.value, 10) / 100;
      document.getElementById('activationProbValue').textContent =
        parseInt(e.target.value, 10) + '%';
      this.expConfig?.notifyChange();
    });

    document.getElementById('gridSize').addEventListener('change', (e) => {
      this.gridSize = parseInt(e.target.value, 10);
      this.updateCanvasSize();
      this.initializeAnts();
      this.reset();
      this.expConfig?.notifyChange();
    });
  }

  initializeAnts() {
    this.ants = [];
    const positions = this.getAntSpawnPositions();

    for (let i = 0; i < this.numAnts; i++) {
      const ant = {
        id: i,
        x: positions[i].x,
        y: positions[i].y,
        dir: Math.floor(Math.random() * 4),
        steps: 0,
        color: this.getAntColor(i),
        rule: this.getAntRule(i),
        activationMask: this.getAntActivationMask(i),
        activationMode: this.getAntActivationMode(i),
      };
      this.ants.push(ant);
    }
  }

  getAntSpawnPositions() {
    const positions = [];
    const centerX = Math.floor(this.gridSize / 2);
    const centerY = Math.floor(this.gridSize / 2);

    switch (this.antSpawnMode) {
      case 'center':
        for (let i = 0; i < this.numAnts; i++) {
          const angle = (i / this.numAnts) * 2 * Math.PI;
          const radius = Math.min(5, i * 2);
          positions.push({
            x: Math.floor(centerX + Math.cos(angle) * radius),
            y: Math.floor(centerY + Math.sin(angle) * radius),
          });
        }
        break;

      case 'corners':
        const corners = [
          { x: 10, y: 10 },
          { x: this.gridSize - 10, y: 10 },
          { x: this.gridSize - 10, y: this.gridSize - 10 },
          { x: 10, y: this.gridSize - 10 },
          { x: centerX, y: 10 },
          { x: this.gridSize - 10, y: centerY },
          { x: centerX, y: this.gridSize - 10 },
          { x: 10, y: centerY },
        ];
        for (let i = 0; i < this.numAnts; i++) {
          positions.push(corners[i % corners.length]);
        }
        break;

      case 'edges':
        for (let i = 0; i < this.numAnts; i++) {
          const edge = i % 4;
          const progress = (i / this.numAnts) * 0.8 + 0.1;
          switch (edge) {
            case 0:
              positions.push({
                x: Math.floor(this.gridSize * progress),
                y: 10,
              });
              break;
            case 1:
              positions.push({
                x: this.gridSize - 10,
                y: Math.floor(this.gridSize * progress),
              });
              break;
            case 2:
              positions.push({
                x: Math.floor(this.gridSize * (1 - progress)),
                y: this.gridSize - 10,
              });
              break;
            case 3:
              positions.push({
                x: 10,
                y: Math.floor(this.gridSize * (1 - progress)),
              });
              break;
          }
        }
        break;

      case 'grid':
        const gridSize = Math.ceil(Math.sqrt(this.numAnts));
        const spacing = Math.floor(this.gridSize / (gridSize + 1));
        for (let i = 0; i < this.numAnts; i++) {
          const row = Math.floor(i / gridSize);
          const col = i % gridSize;
          positions.push({
            x: spacing * (col + 1),
            y: spacing * (row + 1),
          });
        }
        break;

      case 'random':
      default:
        for (let i = 0; i < this.numAnts; i++) {
          positions.push({
            x: Math.floor(Math.random() * (this.gridSize - 20)) + 10,
            y: Math.floor(Math.random() * (this.gridSize - 20)) + 10,
          });
        }
        break;
    }

    return positions;
  }

  getAntColor(index) {
    const colors = [
      '#ff3333',
      '#33ff33',
      '#3333ff',
      '#ffff33',
      '#ff33ff',
      '#33ffff',
      '#ff8833',
      '#8833ff',
    ];
    return colors[index % colors.length];
  }

  getAntRule(index) {
    switch (this.antSync) {
      case 'synchronized':
        return [...this.antRule];
      case 'independent':
        return Array.from({ length: this.numColors }, () => Math.floor(Math.random() * 2));
      case 'offset':
        const offsetRule = [...this.antRule];
        for (let i = 0; i < index; i++) {
          offsetRule.push(offsetRule.shift());
        }
        return offsetRule;
      default:
        return [...this.antRule];
    }
  }

  getAntActivationMask(index) {
    switch (this.antSync) {
      case 'synchronized':
        return [...this.activationMask];
      case 'independent':
        return Array.from({ length: this.numColors }, () => Math.floor(Math.random() * 2));
      case 'offset':
        const offsetMask = [...this.activationMask];
        for (let i = 0; i < index; i++) {
          offsetMask.push(offsetMask.shift());
        }
        return offsetMask;
      default:
        return [...this.activationMask];
    }
  }
  getAntActivationMode(index) {
    switch (this.antSync) {
      case 'synchronized':
        return [...this.activationMode];
      case 'independent':
        return Array.from({ length: this.numColors }, () => Math.floor(Math.random() * 2));
      case 'offset':
        const offsetMode = [...this.activationMode];
        for (let i = 0; i < index; i++) {
          offsetMode.push(offsetMode.shift());
        }
        return offsetMode;
      default:
        return [...this.activationMode];
    }
  }

  resizeRules() {
    while (this.antRule.length < this.numColors) {
      this.antRule.push(Math.floor(Math.random() * 2));
    }
    while (this.activationMask.length < this.numColors) {
      this.activationMask.push(Math.floor(Math.random() * 2));
    }
    while (this.activationMode.length < this.numColors) {
      this.activationMode.push(Math.floor(Math.random() * 2));
    }
    this.antRule = this.antRule.slice(0, this.numColors);
    this.activationMask = this.activationMask.slice(0, this.numColors);
    this.activationMode = this.activationMode.slice(0, this.numColors);

    if (this.ants && this.ants.length > 0) {
      this.initializeAnts();
    }
  }

  updateColorGrid() {
    const grid = document.getElementById('colorGrid');
    grid.innerHTML = '';

    for (let i = 0; i < this.numColors; i++) {
      const cell = document.createElement('div');
      cell.className = 'color-cell';
      cell.style.backgroundColor = this.colorPalette[i];
      cell.title = `Color ${i}`;
      grid.appendChild(cell);
    }
  }

  updateRuleEditors() {
    this.updateRuleEditor('antRuleEditor', 'antRuleDisplay', this.antRule);
    this.updateRuleEditor('activationMaskEditor', 'activationMaskDisplay', this.activationMask);
    this.updateActivationModeEditor();
  }

  updateRuleEditor(editorId, displayId, rule) {
    const editor = document.getElementById(editorId);
    editor.innerHTML = '';

    for (let i = 0; i < this.numColors; i++) {
      const row = document.createElement('div');
      row.className = 'rule-row';

      const colorIndicator = document.createElement('div');
      colorIndicator.className = 'rule-swatch';
      colorIndicator.style.backgroundColor = this.colorPalette[i];

      const bit = document.createElement('div');
      bit.className = `rule-bit ${rule[i] ? 'active' : ''}`;
      bit.textContent = rule[i];
      bit.addEventListener('click', () => {
        rule[i] = 1 - rule[i];
        bit.textContent = rule[i];
        bit.className = `rule-bit ${rule[i] ? 'active' : ''}`;

        if (editorId === 'antRuleEditor') {
          this.antRule[i] = rule[i];
        } else if (editorId === 'activationMaskEditor') {
          this.activationMask[i] = rule[i];
        }
        this.updateRuleDisplay();

        label.textContent = `Color ${i}: ${editorId.includes('antRule') ? (rule[i] ? 'Right' : 'Left') : rule[i] ? 'Activate' : 'No Effect'}`;
        this.expConfig?.notifyChange();
      });

      const label = document.createElement('span');
      label.textContent = `Color ${i}: ${editorId.includes('antRule') ? (rule[i] ? 'Right' : 'Left') : rule[i] ? 'Activate' : 'No Effect'}`;

      row.appendChild(colorIndicator);
      row.appendChild(bit);
      row.appendChild(label);
      editor.appendChild(row);
    }
  }
  updateActivationModeEditor() {
    const container = document.getElementById('activationMaskEditor').parentElement;
    let modeEditor = document.getElementById('activationModeEditor');
    if (!modeEditor) {
      const modeGroup = document.createElement('div');
      modeGroup.className = 'rule-mode-group';
      const modeLabel = document.createElement('div');
      modeLabel.className = 'rule-sublabel';
      modeLabel.textContent = 'Activation Mode (+/-)';
      modeEditor = document.createElement('div');
      modeEditor.id = 'activationModeEditor';
      modeEditor.className = 'rule-editor';
      modeGroup.appendChild(modeLabel);
      modeGroup.appendChild(modeEditor);
      container.appendChild(modeGroup);
    }
    modeEditor.innerHTML = '';
    for (let i = 0; i < this.numColors; i++) {
      const row = document.createElement('div');
      row.className = 'rule-row';
      const colorIndicator = document.createElement('div');
      colorIndicator.className = 'rule-swatch';
      colorIndicator.style.backgroundColor = this.colorPalette[i];
      const modeButton = document.createElement('div');
      modeButton.className = `rule-bit ${this.activationMode[i] ? 'mode-pos' : 'mode-neg'}`;
      modeButton.textContent = this.activationMode[i] ? '+' : '-';
      modeButton.addEventListener('click', () => {
        this.activationMode[i] = 1 - this.activationMode[i];
        modeButton.textContent = this.activationMode[i] ? '+' : '-';
        modeButton.className = `rule-bit ${this.activationMode[i] ? 'mode-pos' : 'mode-neg'}`;
        label.textContent = `Color ${i}: ${this.activationMode[i] ? 'Positive (Normal)' : 'Negative (Isolated)'}`;
        this.expConfig?.notifyChange();
      });
      const label = document.createElement('span');
      label.textContent = `Color ${i}: ${this.activationMode[i] ? 'Positive (Normal)' : 'Negative (Isolated)'}`;
      row.appendChild(colorIndicator);
      row.appendChild(modeButton);
      row.appendChild(label);
      modeEditor.appendChild(row);
    }
  }

  updateRuleDisplay() {
    document.getElementById('antRuleDisplay').textContent = this.antRule.join('');
    document.getElementById('activationMaskDisplay').textContent = this.activationMask.join('');
    document.getElementById('currentMask').textContent = this.activationMask.join('');
  }

  updateCanvasSize() {
    if (this.isZoomed) {
      this.updateZoomedCanvasSize();
    } else {
      this.updateNormalCanvasSize();
    }
  }

  updateNormalCanvasSize() {
    const rect = this.stage ? this.stage.getBoundingClientRect() : null;
    const availW = rect && rect.width > 0 ? rect.width - 28 : window.innerWidth - 28;
    const availH = rect && rect.height > 0 ? rect.height - 102 : window.innerHeight - 102;
    const maxCanvasSize = Math.max(this.gridSize, Math.min(availW, availH));
    this.cellSize = Math.max(1, Math.floor(maxCanvasSize / this.gridSize));
    const actualCanvasSize = this.gridSize * this.cellSize;
    if (this.canvas.width !== actualCanvasSize || this.canvas.height !== actualCanvasSize) {
      this.canvas.width = actualCanvasSize;
      this.canvas.height = actualCanvasSize;
      this.imageData = this.ctx.createImageData(actualCanvasSize, actualCanvasSize);
      this.pixelData = this.imageData.data;
    } else if (!this.imageData) {
      this.imageData = this.ctx.createImageData(actualCanvasSize, actualCanvasSize);
      this.pixelData = this.imageData.data;
    }
  }

  updateZoomedCanvasSize() {
    const rect = this.stage ? this.stage.getBoundingClientRect() : null;
    const availW = rect && rect.width > 0 ? rect.width : window.innerWidth;
    const availH = rect && rect.height > 0 ? rect.height : window.innerHeight;
    const maxCanvasSize = Math.max(this.gridSize, Math.min(availW, availH));
    this.cellSize = Math.max(1, Math.floor(maxCanvasSize / this.gridSize));
    const actualCanvasSize = this.gridSize * this.cellSize;
    if (this.canvas.width !== actualCanvasSize || this.canvas.height !== actualCanvasSize) {
      this.canvas.width = actualCanvasSize;
      this.canvas.height = actualCanvasSize;
      this.imageData = this.ctx.createImageData(actualCanvasSize, actualCanvasSize);
      this.pixelData = this.imageData.data;
    } else if (!this.imageData) {
      this.imageData = this.ctx.createImageData(actualCanvasSize, actualCanvasSize);
      this.pixelData = this.imageData.data;
    }
  }

  toggleZoom() {
    this.isZoomed = !this.isZoomed;
    const container = this.stage || document.querySelector('.canvas-container');
    const hint = document.getElementById('stage-hint') || document.querySelector('.zoom-hint');
    if (this.isZoomed) {
      if (container) container.classList.add('zoomed');
      if (hint) {
        hint.innerHTML =
          'Click canvas or press <kbd class="exp-kbd">Esc</kbd> to exit zoom';
      }
      this.updateZoomedCanvasSize();
    } else {
      if (container) container.classList.remove('zoomed');
      if (hint) {
        hint.innerHTML =
          'Click canvas to toggle zoom · <kbd class="exp-kbd">Space</kbd> start/stop · <kbd class="exp-kbd">S</kbd> settings';
      }
      this.updateNormalCanvasSize();
    }
    this.draw();
  }

  syncStartStopBtn() {
    const btn = document.getElementById('startStop');
    if (!btn) return;
    btn.innerHTML = this.running
      ? '⏸ <span class="exp-hide-mobile">Stop</span>'
      : '▶ <span class="exp-hide-mobile">Start</span>';
  }

  getConfigState() {
    return {
      speed: this.speed,
      gridSize: this.gridSize,
      numColors: this.numColors,
      numAnts: this.numAnts,
      antSpawnMode: this.antSpawnMode,
      antSync: this.antSync,
      antRule: [...this.antRule],
      activationMask: [...this.activationMask],
      activationMode: [...this.activationMode],
      lifeRadius: this.lifeRadius,
      birthRule: this.birthRule,
      survivalMin: this.survivalMin,
      survivalMax: this.survivalMax,
      antActivationRadius: this.antActivationRadius,
      activationProbability: Math.round(this.activationProbability * 100) / 100,
    };
  }

  applyConfigState(s, { structural = false } = {}) {
    this.speed = s.speed;
    this.gridSize = s.gridSize;
    this.numColors = s.numColors;
    this.numAnts = s.numAnts;
    this.antSpawnMode = s.antSpawnMode;
    this.antSync = s.antSync;
    this.antRule = normalizeBits(s.antRule, this.numColors, [0, 1, 0, 1]);
    this.activationMask = normalizeBits(s.activationMask, this.numColors, [1, 0, 1, 0]);
    this.activationMode = normalizeBits(s.activationMode, this.numColors, [1, 0, 1, 0]);
    this.lifeRadius = s.lifeRadius;
    this.birthRule = s.birthRule;
    this.survivalMin = s.survivalMin;
    this.survivalMax = s.survivalMax;
    this.antActivationRadius = s.antActivationRadius;
    this.activationProbability = s.activationProbability;

    const speedEl = document.getElementById('speed');
    if (speedEl) speedEl.value = String(this.speed);
    const speedValEl = document.getElementById('speedValue');
    if (speedValEl) {
      speedValEl.textContent =
        this.speed >= 1000 ? (this.speed / 1000).toFixed(1) + ' s' : this.speed + ' ms';
    }
    const gridEl = document.getElementById('gridSize');
    if (gridEl) gridEl.value = String(this.gridSize);
    const colorsEl = document.getElementById('numColors');
    if (colorsEl) colorsEl.value = String(this.numColors);
    const colorsValEl = document.getElementById('numColorsValue');
    if (colorsValEl) colorsValEl.textContent = String(this.numColors);
    const antsEl = document.getElementById('numAnts');
    if (antsEl) antsEl.value = String(this.numAnts);
    const antsValEl = document.getElementById('numAntsValue');
    if (antsValEl) antsValEl.textContent = String(this.numAnts);
    const spawnEl = document.getElementById('antSpawnMode');
    if (spawnEl) spawnEl.value = this.antSpawnMode;
    const syncEl = document.getElementById('antSync');
    if (syncEl) syncEl.value = this.antSync;
    const lrEl = document.getElementById('lifeRadius');
    if (lrEl) lrEl.value = String(this.lifeRadius);
    const lrValEl = document.getElementById('radiusValue');
    if (lrValEl) lrValEl.textContent = String(this.lifeRadius);
    const bEl = document.getElementById('birthRule');
    if (bEl) bEl.value = String(this.birthRule);
    const sminEl = document.getElementById('survivalMin');
    if (sminEl) sminEl.value = String(this.survivalMin);
    const smaxEl = document.getElementById('survivalMax');
    if (smaxEl) smaxEl.value = String(this.survivalMax);
    const arEl = document.getElementById('antActivationRadius');
    if (arEl) arEl.value = String(this.antActivationRadius);
    const arValEl = document.getElementById('antRadiusValue');
    if (arValEl) arValEl.textContent = String(this.antActivationRadius);
    const apPct = Math.round(this.activationProbability * 100);
    const apEl = document.getElementById('activationProbability');
    if (apEl) apEl.value = String(apPct);
    const apValEl = document.getElementById('activationProbValue');
    if (apValEl) apValEl.textContent = `${apPct}%`;

    this.updateColorGrid();
    this.updateRuleEditors();
    this.updateRuleDisplay();

    if (structural || !this.substrateGrid.length || this.substrateGrid.length !== this.gridSize) {
      this.updateCanvasSize();
      this.reset();
    } else {
      for (let i = 0; i < this.ants.length; i++) {
        this.ants[i].rule = this.getAntRule(i);
        this.ants[i].activationMask = this.getAntActivationMask(i);
        this.ants[i].activationMode = this.getAntActivationMode(i);
      }
      this.updateStats();
      this.draw();
    }
  }

  resetDefaults() {
    this.speed = 30;
    this.gridSize = 150;
    this.numColors = 4;
    this.numAnts = 1;
    this.antSpawnMode = 'center';
    this.antSync = 'synchronized';
    this.antRule = [0, 1, 0, 1];
    this.activationMask = [1, 0, 1, 0];
    this.activationMode = [1, 0, 1, 0];
    this.lifeRadius = 2;
    this.birthRule = 3;
    this.survivalMin = 2;
    this.survivalMax = 3;
    this.antActivationRadius = 2;
    this.activationProbability = 0.4;

    document.getElementById('speed').value = '30';
    document.getElementById('speedValue').textContent = '30 ms';
    document.getElementById('gridSize').value = '150';
    document.getElementById('numColors').value = '4';
    document.getElementById('numColorsValue').textContent = '4';
    document.getElementById('numAnts').value = '1';
    document.getElementById('numAntsValue').textContent = '1';
    document.getElementById('antSpawnMode').value = 'center';
    document.getElementById('antSync').value = 'synchronized';
    document.getElementById('lifeRadius').value = '2';
    document.getElementById('radiusValue').textContent = '2';
    document.getElementById('birthRule').value = '3';
    document.getElementById('survivalMin').value = '2';
    document.getElementById('survivalMax').value = '3';
    document.getElementById('antActivationRadius').value = '2';
    document.getElementById('antRadiusValue').textContent = '2';
    document.getElementById('activationProbability').value = '40';
    document.getElementById('activationProbValue').textContent = '40%';

    this.updateCanvasSize();
    this.updateColorGrid();
    this.updateRuleEditors();
    this.updateRuleDisplay();
    this.reset();
    window.ExperimentUI?.toast('Defaults restored');
  }

  reset() {
    this.stopRun();
    this.generation = 0;

    this.initializeAnts();

    this.substrateGrid = new Array(this.gridSize)
      .fill(null)
      .map(() => new Array(this.gridSize).fill(0));
    this.lifeGrid = new Array(this.gridSize).fill(null).map(() => new Array(this.gridSize).fill(0));
    this.markedGrid = new Array(this.gridSize)
      .fill(null)
      .map(() => new Array(this.gridSize).fill(0));
    this.inhibitionGrid = new Array(this.gridSize)
      .fill(null)
      .map(() => new Array(this.gridSize).fill(0));

    this.syncStartStopBtn();
    this.updateStats();
    this.draw();
  }

  randomize() {
    this.randomizeRule({ push: false });
    this.randomizeMask({ push: false });

    this.lifeRadius = Math.floor(Math.random() * 5) + 1;
    document.getElementById('lifeRadius').value = this.lifeRadius;
    document.getElementById('radiusValue').textContent = this.lifeRadius;

    this.birthRule = Math.floor(Math.random() * 8) + 1;
    document.getElementById('birthRule').value = this.birthRule;

    this.survivalMin = Math.floor(Math.random() * 4) + 1;
    document.getElementById('survivalMin').value = this.survivalMin;

    this.survivalMax = this.survivalMin + Math.floor(Math.random() * (8 - this.survivalMin));
    document.getElementById('survivalMax').value = this.survivalMax;

    this.antActivationRadius = Math.floor(Math.random() * 4) + 1;
    document.getElementById('antActivationRadius').value = this.antActivationRadius;
    document.getElementById('antRadiusValue').textContent = this.antActivationRadius;

    this.activationProbability = Math.random() * 0.8 + 0.1;
    document.getElementById('activationProbability').value = Math.floor(
      this.activationProbability * 100
    );
    document.getElementById('activationProbValue').textContent =
      Math.floor(this.activationProbability * 100) + '%';

    this.speed = Math.floor(Math.random() * 500) + 10;
    document.getElementById('speed').value = this.speed;
    const speedText =
      this.speed >= 1000 ? (this.speed / 1000).toFixed(1) + ' s' : this.speed + ' ms';
    document.getElementById('speedValue').textContent = speedText;
    this.expConfig?.notifyChange({ push: true });
  }

  randomizeRule({ push = true } = {}) {
    for (let i = 0; i < this.numColors; i++) {
      this.antRule[i] = Math.floor(Math.random() * 2);
    }
    this.updateRuleEditors();
    this.updateRuleDisplay();

    if (this.ants && this.ants.length > 0) {
      this.initializeAnts();
    }
    if (push) this.expConfig?.notifyChange({ push: true });
  }

  randomizeMask({ push = true } = {}) {
    for (let i = 0; i < this.numColors; i++) {
      this.activationMask[i] = Math.floor(Math.random() * 2);
    }
    for (let i = 0; i < this.numColors; i++) {
      this.activationMode[i] = Math.floor(Math.random() * 2);
    }
    this.updateRuleEditors();
    this.updateRuleDisplay();

    if (this.ants && this.ants.length > 0) {
      this.initializeAnts();
    }
    if (push) this.expConfig?.notifyChange({ push: true });
  }

  startRun() {
    if (this.running) return;
    this.running = true;
    this.syncStartStopBtn();
    this.run();
  }

  stopRun() {
    this.running = false;
    if (this._runTimer) {
      clearTimeout(this._runTimer);
      this._runTimer = null;
    }
    this.syncStartStopBtn();
  }

  toggleSimulation() {
    if (this.running) {
      this.stopRun();
    } else {
      this.startRun();
    }
  }

  run() {
    if (!this.running) return;

    this.step();
    this._runTimer = setTimeout(() => {
      this._runTimer = null;
      this.run();
    }, this.speed);
  }

  step() {
    this.moveAllAnts();
    this.updateLife();

    this.generation++;
    this.updateStats();
    this.draw();
  }

  moveAllAnts() {
    for (let ant of this.ants) {
      this.moveAnt(ant);
    }
  }

  moveAnt(ant) {
    const currentColor = this.substrateGrid[ant.y][ant.x];
    const turnRight = ant.rule[currentColor];

    if (turnRight) {
      ant.dir = (ant.dir + 1) % 4;
    } else {
      ant.dir = (ant.dir + 3) % 4;
    }

    // Check if this color should activate life using the global activation mask
    const shouldActivate = this.activationMask[currentColor];
    const isPositiveMode = this.activationMode[currentColor];

    this.substrateGrid[ant.y][ant.x] = (this.substrateGrid[ant.y][ant.x] + 1) % this.numColors;
    this.markedGrid[ant.y][ant.x] = 1;

    if (shouldActivate) {
      this.activateLifeAroundAnt(ant, isPositiveMode);
    }

    const dx = [0, 1, 0, -1][ant.dir];
    const dy = [-1, 0, 1, 0][ant.dir];

    ant.x = (ant.x + dx + this.gridSize) % this.gridSize;
    ant.y = (ant.y + dy + this.gridSize) % this.gridSize;

    ant.steps++;
  }

  activateLifeAroundAnt(ant, isPositiveMode) {
    if (this.antActivationRadius === 0) return;

    const radius = this.antActivationRadius;
    const radiusSquared = radius * radius;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx === 0 && dy === 0) continue;
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared > radiusSquared) continue;

        const nx = (ant.x + dx + this.gridSize) % this.gridSize;
        const ny = (ant.y + dy + this.gridSize) % this.gridSize;

        const targetSubstrateColor = this.substrateGrid[ny][nx];

        // Use the global activation mask to determine if this substrate can host life
        if (!this.activationMask[targetSubstrateColor]) {
          continue;
        }

        const isMarked = this.markedGrid[ny][nx];
        if (targetSubstrateColor !== 0 && !isMarked) {
          continue;
        }

        const distance = Math.sqrt(distanceSquared);
        const activationChance = Math.max(0, 1 - distance / (radius + 1));

        if (Math.random() < activationChance * this.activationProbability) {
          if (isPositiveMode) {
            // Positive activation: create life and remove inhibition
            this.lifeGrid[ny][nx] = 1;
            this.inhibitionGrid[ny][nx] = 0;
          } else {
            // Negative activation: kill life and add inhibition
            this.lifeGrid[ny][nx] = 0;
            this.inhibitionGrid[ny][nx] = 1;
          }
        }
      }
    }
  }

  updateLife() {
    const newLifeGrid = new Array(this.gridSize)
      .fill(null)
      .map(() => new Array(this.gridSize).fill(0));
    const radius = this.lifeRadius;
    const radiusSquared = radius * radius;

    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        const substrateColor = this.substrateGrid[y][x];

        // Check if this substrate color can host life according to the global activation mask
        if (!this.activationMask[substrateColor]) {
          continue; // Skip cells with substrate colors that can't host life
        }

        const isMarked = this.markedGrid[y][x];
        if (substrateColor !== 0 && !isMarked) {
          continue;
        }
        // Skip cells that are inhibited
        if (this.inhibitionGrid[y][x] === 1) {
          // Decay inhibition over time
          if (Math.random() < 0.1) {
            this.inhibitionGrid[y][x] = 0;
          }
          continue;
        }

        const neighbors = this.countLifeNeighbors(x, y, radius, radiusSquared);
        const isAlive = this.lifeGrid[y][x] === 1;
        // Get the activation mode for this cell's substrate
        const cellMode = this.activationMode[substrateColor];

        if (isAlive) {
          // For negative mode cells, they might need different survival rules
          // or be more fragile
          const survivalMin = cellMode ? this.survivalMin : Math.max(1, this.survivalMin - 1);
          const survivalMax = cellMode ? this.survivalMax : this.survivalMax - 1;

          if (neighbors >= survivalMin && neighbors <= survivalMax) {
            newLifeGrid[y][x] = 1;
          }
        } else {
          // Birth rules might also differ based on mode
          const birthRule = cellMode ? this.birthRule : Math.max(2, this.birthRule - 1);

          if (neighbors === birthRule) {
            newLifeGrid[y][x] = 1;
          }
        }
      }
    }

    this.lifeGrid = newLifeGrid;
  }

  countLifeNeighbors(x, y, radius, radiusSquared) {
    let count = 0;

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx === 0 && dy === 0) continue;
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared > radiusSquared) continue;

        const nx = (x + dx + this.gridSize) % this.gridSize;
        const ny = (y + dy + this.gridSize) % this.gridSize;

        const neighborSubstrateColor = this.substrateGrid[ny][nx];

        // Check against the global activation mask
        if (!this.activationMask[neighborSubstrateColor]) {
          continue; // Skip neighbors on non-life-compatible substrate
        }
        // Check if the neighbor's substrate has the same activation mode as the current cell
        const currentSubstrateColor = this.substrateGrid[y][x];
        const currentMode = this.activationMode[currentSubstrateColor];
        const neighborMode = this.activationMode[neighborSubstrateColor];
        // Mutual inhibition: only count neighbors with the same activation mode
        if (currentMode !== neighborMode) {
          continue;
        }

        const isMarked = this.markedGrid[ny][nx];
        if (neighborSubstrateColor !== 0 && !isMarked) {
          continue;
        }

        if (this.lifeGrid[ny][nx] === 1) {
          count++;
        }
      }
    }

    return count;
  }

  updateStats() {
    document.getElementById('generation').textContent = this.generation;

    const totalSteps = this.ants.reduce((sum, ant) => sum + ant.steps, 0);
    document.getElementById('antSteps').textContent = totalSteps;

    let markedCount = 0;
    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        if (this.markedGrid[y][x]) markedCount++;
      }
    }
    document.getElementById('markedCells').textContent = markedCount;

    let liveCells = 0;
    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        if (this.lifeGrid[y][x] === 1) liveCells++;
      }
    }
    document.getElementById('liveCells').textContent = liveCells;
    document.getElementById('numAntsDisplay').textContent = this.numAnts;
    let inhibitedCells = 0;
    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        if (this.inhibitionGrid[y][x] === 1) inhibitedCells++;
      }
    }
    document.getElementById('inhibitedCells').textContent = inhibitedCells;
    if (this.telemetry) {
      this.telemetry.textContent = `gen ${this.generation} · life ${liveCells}`;
    }
  }

  draw() {
    // Clear pixel data
    this.pixelData.fill(0);

    // Draw substrate using ImageData for better performance
    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        if (this.markedGrid[y][x]) {
          const colorIndex = this.substrateGrid[y][x];
          const color = this.colorPaletteRGB[colorIndex];

          for (let py = 0; py < this.cellSize; py++) {
            for (let px = 0; px < this.cellSize; px++) {
              const pixelX = x * this.cellSize + px;
              const pixelY = y * this.cellSize + py;
              const index = (pixelY * this.canvas.width + pixelX) * 4;

              this.pixelData[index] = color.r; // R
              this.pixelData[index + 1] = color.g; // G
              this.pixelData[index + 2] = color.b; // B
              this.pixelData[index + 3] = 255; // A
            }
          }
        }
      }
    }

    // Draw life cells using ImageData
    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        if (this.lifeGrid[y][x] === 1) {
          const startX = Math.floor(x * this.cellSize + this.cellSize * 0.1);
          const startY = Math.floor(y * this.cellSize + this.cellSize * 0.1);
          const endX = Math.floor(x * this.cellSize + this.cellSize * 0.9);
          const endY = Math.floor(y * this.cellSize + this.cellSize * 0.9);

          for (let py = startY; py < endY; py++) {
            for (let px = startX; px < endX; px++) {
              const index = (py * this.canvas.width + px) * 4;
              this.pixelData[index] = 0; // R
              this.pixelData[index + 1] = 255; // G
              this.pixelData[index + 2] = 136; // B
              this.pixelData[index + 3] = 255; // A
            }
          }
        }
      }
    }
    // Draw inhibited cells with a dark red overlay
    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        if (this.inhibitionGrid[y][x] === 1) {
          for (let py = 0; py < this.cellSize; py++) {
            for (let px = 0; px < this.cellSize; px++) {
              const pixelX = x * this.cellSize + px;
              const pixelY = y * this.cellSize + py;
              const index = (pixelY * this.canvas.width + pixelX) * 4;
              // Blend with existing color
              this.pixelData[index] = Math.min(255, this.pixelData[index] + 80); // R
              this.pixelData[index + 1] = Math.max(0, this.pixelData[index + 1] - 40); // G
              this.pixelData[index + 2] = Math.max(0, this.pixelData[index + 2] - 40); // B
            }
          }
        }
      }
    }

    // Put the image data to canvas
    this.ctx.putImageData(this.imageData, 0, 0);

    // Draw ants using traditional canvas methods (they're few and need special effects)
    for (let ant of this.ants) {
      this.ctx.fillStyle = ant.color;
      this.ctx.shadowColor = ant.color;
      this.ctx.shadowBlur = 3;
      this.ctx.fillRect(
        ant.x * this.cellSize + this.cellSize * 0.2,
        ant.y * this.cellSize + this.cellSize * 0.2,
        this.cellSize * 0.6,
        this.cellSize * 0.6
      );

      this.ctx.fillStyle = '#ffff00';
      this.ctx.shadowColor = '#ffff00';
      const centerX = ant.x * this.cellSize + this.cellSize * 0.5;
      const centerY = ant.y * this.cellSize + this.cellSize * 0.5;
      const dx = [0, 1, 0, -1][ant.dir] * this.cellSize * 0.3;
      const dy = [-1, 0, 1, 0][ant.dir] * this.cellSize * 0.3;

      this.ctx.beginPath();
      this.ctx.arc(centerX + dx, centerY + dy, this.cellSize * 0.1, 0, 2 * Math.PI);
      this.ctx.fill();

      if (this.numAnts > 1) {
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = `${Math.max(8, this.cellSize * 0.4)}px monospace`;
        this.ctx.textAlign = 'center';
        this.ctx.fillText(ant.id.toString(), centerX, centerY + this.cellSize * 0.15);
      }
    }
    this.ctx.shadowBlur = 0;

    if (!this.running && this.antActivationRadius > 0 && this.ants.length > 0) {
      const firstAnt = this.ants[0];
      const centerX = firstAnt.x * this.cellSize + this.cellSize * 0.5;
      const centerY = firstAnt.y * this.cellSize + this.cellSize * 0.5;

      this.ctx.strokeStyle = 'rgba(255, 255, 0, 0.3)';
      this.ctx.lineWidth = 1;
      this.ctx.beginPath();
      this.ctx.arc(centerX, centerY, this.antActivationRadius * this.cellSize, 0, 2 * Math.PI);
      this.ctx.stroke();
    }
  }
}
new BinaryCodedAutomata();
