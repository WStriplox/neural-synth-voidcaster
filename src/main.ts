// NEURAL_SYNTH_OS_V3.0 // MAIN LOGIC

// --- Types & Interfaces ---
type Waveform = 'sine' | 'square' | 'sawtooth' | 'triangle';
type TrackType = 'arp' | 'drone' | 'impact' | 'pulse';

interface SynthParams {
  bpm: number;
  volume: number;
  baseFreq: number;
  wave: Waveform;
  drive: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  cutoff: number;
  resonance: number;
  modDepth: number;
  delayTime: number;
  delayFeedback: number;
  delayMix: number;
}

// --- State ---
const NUM_STEPS = 16;
const scaleRatios = [1, 1.05946, 1.1892, 1.4983, 1.5874, 2.0, 2.1189, 2.3784, 2.9966, 3.1748, 4.0, 4.2378, 4.7568, 5.9932, 6.3496, 8.0];

let sequences: Record<TrackType, boolean[]> = {
  arp: [true, false, true, false, true, false, true, false, true, false, true, false, true, false, true, false],
  drone:  [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false],
  impact:  [true, false, false, false, false, false, false, false, true, false, false, false, false, false, false, false],
  pulse:   [false, false, true, false, false, false, true, false, false, false, true, false, false, true, true, false]
};

const presets: Record<string, Partial<SynthParams>> = {
  abyss_watcher: { wave: 'sawtooth', baseFreq: 55, cutoff: 800, resonance: 12, attack: 50, decay: 150, sustain: 40, release: 200, delayMix: 40, drive: 30 },
  doom_bringer: { wave: 'square', baseFreq: 36.71, cutoff: 400, resonance: 20, attack: 5, decay: 80, sustain: 10, release: 100, delayMix: 20, drive: 80 },
  void_echoes: { wave: 'sine', baseFreq: 110, cutoff: 2000, resonance: 2, attack: 300, decay: 400, sustain: 80, release: 600, delayMix: 80, drive: 10 },
  blood_moon: { wave: 'triangle', baseFreq: 73.42, cutoff: 1500, resonance: 8, attack: 20, decay: 100, sustain: 50, release: 150, delayMix: 50, drive: 40 },
  shadow_realm: { wave: 'square', baseFreq: 41.2, cutoff: 300, resonance: 25, attack: 1, decay: 40, sustain: 0, release: 20, delayMix: 60, drive: 90 },
  final_boss: { wave: 'sawtooth', baseFreq: 32.7, cutoff: 3000, resonance: 15, attack: 100, decay: 200, sustain: 60, release: 300, delayMix: 50, drive: 100 },
  gothic_club: { bpm: 115, wave: 'square', baseFreq: 43.65, cutoff: 500, resonance: 22, attack: 1, decay: 60, sustain: 20, release: 50, delayMix: 30, drive: 50 },
  cyber_dystopia: { bpm: 105, wave: 'sawtooth', baseFreq: 55, cutoff: 1200, resonance: 18, attack: 10, decay: 150, sustain: 40, release: 200, delayMix: 50, drive: 40 },
  lost_memories: { bpm: 75, wave: 'triangle', baseFreq: 65.41, cutoff: 600, resonance: 5, attack: 200, decay: 400, sustain: 60, release: 500, delayMix: 80, drive: 20 }
};

let params: SynthParams = {
  bpm: 120, volume: 80, baseFreq: 110, wave: 'sawtooth', drive: 0,
  attack: 10, decay: 40, sustain: 50, release: 30,
  cutoff: 1500, resonance: 8, modDepth: 50,
  delayTime: 3, delayFeedback: 40, delayMix: 30
};

let isPlaying = false;
let currentMode: 'normal' | 'prechorus' | 'chorus' | 'climax' = 'normal';
let preModeState: { params: SynthParams, sequences: Record<TrackType, boolean[]> } | null = null;
let currentStep = 0;
let nextNoteTime = 0;
let stepSpeed = 1.0;
let timerID: number | null = null;
const lookahead = 25.0; // ms
const scheduleAheadTime = 0.1; // s

interface MemoryLayer {
  id: number;
  active: boolean;
  sequences: Record<TrackType, boolean[]>;
}
let memoryLayers: MemoryLayer[] = [];
let layerCounter = 1;

// --- Web Audio API ---
let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let analyser: AnalyserNode | null = null;
let delayNode: DelayNode | null = null;
let delayFeedback: GainNode | null = null;
let delayMixNode: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let distortionCurve: Float32Array | null = null;

// --- DOM Elements ---
const btnInit = document.getElementById('btn-init') as HTMLButtonElement;
const btnHalt = document.getElementById('btn-halt') as HTMLButtonElement;
const btnChorus = document.getElementById('btn-chorus') as HTMLButtonElement;
const btnPreChorus = document.getElementById('btn-prechorus') as HTMLButtonElement;
const btnClimax = document.getElementById('btn-climax') as HTMLButtonElement;
const btnStoreLoop = document.getElementById('btn-store-loop') as HTMLButtonElement;
const btnClearLoops = document.getElementById('btn-clear-loops') as HTMLButtonElement;
const memorySlotsContainer = document.getElementById('memory-slots') as HTMLDivElement;
const coreStatus = document.getElementById('core-status') as HTMLSpanElement;
const coreLed = document.getElementById('core-led') as HTMLDivElement;
const seqTracks = document.getElementById('sequencer-tracks') as HTMLDivElement;
const stepDisplay = document.getElementById('current-step-display') as HTMLSpanElement;
const canvas = document.getElementById('visualizer') as HTMLCanvasElement;
const canvasCtx = canvas.getContext('2d')!;
const sysLogs = document.getElementById('sys-logs') as HTMLDivElement;
const cliInput = document.getElementById('cli-input') as HTMLInputElement;
const cliOutput = document.getElementById('cli-output') as HTMLDivElement;
const routerGrid = document.getElementById('router-grid') as HTMLDivElement;
const hexGrid = document.getElementById('hex-grid') as HTMLDivElement;

// Controls mapping
const controls = {
  speed: document.getElementById('ctrl-speed') as HTMLSelectElement,
  bpm: document.getElementById('ctrl-bpm') as HTMLInputElement,
  vol: document.getElementById('ctrl-vol') as HTMLInputElement,
  freq: document.getElementById('ctrl-freq') as HTMLInputElement,
  wave: document.getElementById('ctrl-wave') as HTMLSelectElement,
  drive: document.getElementById('ctrl-drive') as HTMLInputElement,
  att: document.getElementById('ctrl-att') as HTMLInputElement,
  dec: document.getElementById('ctrl-dec') as HTMLInputElement,
  sus: document.getElementById('ctrl-sus') as HTMLInputElement,
  rel: document.getElementById('ctrl-rel') as HTMLInputElement,
  cut: document.getElementById('ctrl-cut') as HTMLInputElement,
  res: document.getElementById('ctrl-res') as HTMLInputElement,
  mod: document.getElementById('ctrl-mod') as HTMLInputElement,
  dtime: document.getElementById('ctrl-dtime') as HTMLInputElement,
  dfb: document.getElementById('ctrl-dfb') as HTMLInputElement,
  dmix: document.getElementById('ctrl-dmix') as HTMLInputElement,
};

const vals = {
  speed: document.getElementById('val-speed') as HTMLSpanElement,
  bpm: document.getElementById('val-bpm') as HTMLSpanElement,
  vol: document.getElementById('val-vol') as HTMLSpanElement,
  freq: document.getElementById('val-freq') as HTMLSpanElement,
  drive: document.getElementById('val-drive') as HTMLSpanElement,
  att: document.getElementById('val-att') as HTMLSpanElement,
  dec: document.getElementById('val-dec') as HTMLSpanElement,
  sus: document.getElementById('val-sus') as HTMLSpanElement,
  rel: document.getElementById('val-rel') as HTMLSpanElement,
  cut: document.getElementById('val-cut') as HTMLSpanElement,
  res: document.getElementById('val-res') as HTMLSpanElement,
  mod: document.getElementById('val-mod') as HTMLSpanElement,
  dtime: document.getElementById('val-dtime') as HTMLSpanElement,
  dfb: document.getElementById('val-dfb') as HTMLSpanElement,
  dmix: document.getElementById('val-dmix') as HTMLSpanElement,
};

const noteQueue: { step: number, time: number }[] = [];

// --- Initialization ---
function initUI() {
  // Generate sequencer tracks
  const tracks: TrackType[] = ['arp', 'drone', 'impact', 'pulse'];
  tracks.forEach(track => {
    const row = document.createElement('div');
    row.className = 'track-row';
    row.dataset.track = track;
    
    const label = document.createElement('div');
    label.className = `track-label ${track}`;
    label.textContent = track.toUpperCase();
    
    const stepsContainer = document.createElement('div');
    stepsContainer.className = 'track-steps';
    
    for (let i = 0; i < NUM_STEPS; i++) {
      const stepDiv = document.createElement('div');
      stepDiv.className = `step ${sequences[track][i] ? 'active' : ''}`;
      stepDiv.dataset.step = i.toString();
      stepDiv.dataset.track = track;
      stepDiv.addEventListener('click', () => toggleStep(track, i, stepDiv));
      stepsContainer.appendChild(stepDiv);
    }
    row.appendChild(label);
    row.appendChild(stepsContainer);
    seqTracks.appendChild(row);
  });

  // Generate Fake Router Nodes
  for(let i=0; i<16; i++) {
    const node = document.createElement('div');
    node.className = 'router-node';
    node.textContent = `N${i.toString(16).toUpperCase()}`;
    routerGrid.appendChild(node);
  }

  // Generate Fake Hex Matrix
  for(let i=0; i<24; i++) {
    const cell = document.createElement('div');
    cell.className = 'hex-cell';
    cell.textContent = '00';
    hexGrid.appendChild(cell);
  }

  // Event Listeners
  btnInit.addEventListener('click', startAudio);
  btnHalt.addEventListener('click', stopAudio);
  btnChorus.addEventListener('click', () => toggleMode('chorus'));
  btnPreChorus.addEventListener('click', () => toggleMode('prechorus'));
  btnClimax.addEventListener('click', () => toggleMode('climax'));
  btnStoreLoop.addEventListener('click', storeLoop);
  btnClearLoops.addEventListener('click', clearLoops);

  controls.speed.addEventListener('change', (e) => {
    stepSpeed = parseFloat((e.target as HTMLSelectElement).value);
    vals.speed.textContent = `${stepSpeed}x`;
    logSystem(`STEP_SPEED_MOD: ${stepSpeed}x`);
  });

  // Bind all controls
  Object.keys(controls).forEach(key => {
    if (key === 'speed') return;
    const k = key as keyof typeof controls;
    controls[k].addEventListener('input', (e) => {
      const val = (e.target as HTMLInputElement).value;
      updateParam(k, val);
    });
  });

  // Presets
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const target = e.target as HTMLButtonElement;
      const presetName = target.dataset.preset;
      if (presetName) loadPreset(presetName);
      
      document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
      target.classList.add('active');
    });
  });

  // CLI
  cliInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      handleCommand(cliInput.value);
      cliInput.value = '';
    }
  });

  const resizeObserver = new ResizeObserver(() => {
    resizeCanvas();
  });
  if (canvas.parentElement) {
    resizeObserver.observe(canvas.parentElement);
  }
  
  resizeCanvas();
  drawVisualizer();
  initTTS();
  
  setInterval(updateFakeVisuals, 500);
  logSystem('OS_BOOT_SEQUENCE_COMPLETE');
  logSystem('AWAITING_USER_ENGAGEMENT');
}

function resizeCanvas() {
  const parent = canvas.parentElement;
  if (parent) {
    canvas.width = parent.clientWidth;
    canvas.height = parent.clientHeight;
  }
}

function toggleStep(track: TrackType, index: number, element: HTMLDivElement) {
  sequences[track][index] = !sequences[track][index];
  element.classList.toggle('active');
  logSystem(`SEQ_MOD: ${track.toUpperCase()} [${index}] -> ${sequences[track][index]}`);
}

function updateParam(key: keyof typeof controls, value: string) {
  if (key === 'wave') {
    params.wave = value as Waveform;
    logSystem(`OSC_WAVEFORM_SET: ${value.toUpperCase()}`);
    return;
  }
  
  const numVal = parseFloat(value);
  (params as any)[key] = numVal;
  
  if (vals[key as keyof typeof vals]) {
    vals[key as keyof typeof vals].textContent = value;
  }

  // Live updates
  if (key === 'vol' && masterGain && audioCtx) {
    masterGain.gain.setTargetAtTime(numVal / 100, audioCtx.currentTime, 0.05);
  }
  if (key === 'bpm') updateDelayTime();
  if (key === 'dmix' && delayMixNode && audioCtx) {
    delayMixNode.gain.setTargetAtTime(numVal / 100, audioCtx.currentTime, 0.05);
  }
  if (key === 'dtime') updateDelayTime();
}

function updateUIFromSequences() {
  document.querySelectorAll('.step').forEach(el => {
    const track = (el as HTMLDivElement).dataset.track as TrackType;
    const step = parseInt((el as HTMLDivElement).dataset.step || '0');
    if (sequences[track] && sequences[track][step]) {
      el.classList.add('active');
    } else {
      el.classList.remove('active');
    }
  });
}

function updateUIFromParams() {
  Object.keys(params).forEach(k => {
    const key = k as keyof SynthParams;
    const ctrlKey = Object.keys(controls).find(c => {
      if (c === 'dtime') return key === 'delayTime';
      if (c === 'dfb') return key === 'delayFeedback';
      if (c === 'dmix') return key === 'delayMix';
      if (c === 'att') return key === 'attack';
      if (c === 'dec') return key === 'decay';
      if (c === 'sus') return key === 'sustain';
      if (c === 'rel') return key === 'release';
      if (c === 'cut') return key === 'cutoff';
      if (c === 'res') return key === 'resonance';
      if (c === 'mod') return key === 'modDepth';
      if (c === 'freq') return key === 'baseFreq';
      return c === key;
    }) as keyof typeof controls;

    if (ctrlKey && controls[ctrlKey]) {
      controls[ctrlKey].value = params[key].toString();
      if (vals[ctrlKey as keyof typeof vals]) {
        vals[ctrlKey as keyof typeof vals].textContent = params[key].toString();
      }
    }
  });
  updateDelayTime();
  if (delayMixNode && audioCtx) delayMixNode.gain.setTargetAtTime(params.delayMix / 100, audioCtx.currentTime, 0.05);
}

function loadPreset(name: string) {
  const preset = presets[name];
  if (!preset) return;
  
  logSystem(`LOADING_PRESET: ${name.toUpperCase()}`, 'warn');
  printCLI(`> Loading preset: ${name}...`);
  
  if (name === 'gothic_club') {
    document.body.className = 'theme-dark-house';
    sequences.impact = [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false];
    sequences.pulse = [false, false, true, false, false, false, true, false, false, false, true, false, false, false, true, false];
    sequences.drone = [false, false, true, true, false, false, true, false, false, false, true, true, false, false, true, false];
    sequences.arp = [true, false, false, false, false, false, false, true, false, false, false, false, false, true, false, false];
  } else if (name === 'cyber_dystopia') {
    document.body.className = 'theme-tron';
    sequences.impact = [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false];
    sequences.pulse = [false, false, true, false, false, false, true, false, false, false, true, false, false, false, true, false];
    sequences.drone = [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
    sequences.arp = [true, false, false, true, false, false, true, false, true, false, false, true, false, false, true, false];
  } else if (name === 'lost_memories') {
    document.body.className = 'theme-vapor';
    sequences.impact = [true, false, false, false, false, false, false, false, true, false, false, false, false, false, false, false];
    sequences.pulse = [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false];
    sequences.drone = [true, false, false, false, false, false, false, false, true, false, false, false, false, false, false, false];
    sequences.arp = [true, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false];
  } else {
    document.body.className = '';
  }

  Object.keys(preset).forEach(k => {
    const key = k as keyof SynthParams;
    params[key] = preset[key] as never;
  });

  updateUIFromSequences();
  updateUIFromParams();
  
  printCLI(`> Preset ${name} loaded successfully.`, 'info');
}

// --- CLI & Logs ---
function logSystem(msg: string, type: 'info' | 'warn' | 'err' | 'cmd' = 'info') {
  const logLine = document.createElement('div');
  logLine.className = `log-line ${type}`;
  const timestamp = new Date().toISOString().split('T')[1].slice(0, 12);
  logLine.textContent = `[${timestamp}] ${msg}`;
  sysLogs.appendChild(logLine);
  if (sysLogs.children.length > 20) sysLogs.removeChild(sysLogs.firstChild!);
  sysLogs.scrollTop = sysLogs.scrollHeight;
}

function printCLI(msg: string, type: 'info' | 'warn' | 'err' = 'info') {
  const div = document.createElement('div');
  div.textContent = msg;
  if (type === 'warn') div.style.color = 'var(--neon-yellow)';
  if (type === 'err') div.style.color = 'var(--neon-red)';
  cliOutput.appendChild(div);
  if (cliOutput.children.length > 30) cliOutput.removeChild(cliOutput.firstChild!);
  cliOutput.scrollTop = cliOutput.scrollHeight;
}

function handleCommand(cmd: string) {
  const input = cmd.trim().toLowerCase();
  if (!input) return;
  
  printCLI(`> ${input}`, 'info');
  logSystem(`CLI_EXEC: ${input}`, 'cmd');

  const parts = input.split(' ');
  const action = parts[0];

  switch(action) {
    case 'help':
      printCLI('Commands: preset [name], bpm [val], speed [0.5|1|2], wave [type], engage reactor, clear pulse, boost drone, mode ghost, mode gothic, mode chorus');
      break;
    case 'preset':
      if (presets[parts[1]]) loadPreset(parts[1]);
      else printCLI(`Error: Preset '${parts[1]}' not found.`, 'err');
      break;
    case 'bpm':
      if (parts[1] && !isNaN(parseInt(parts[1]))) {
        controls.bpm.value = parts[1];
        controls.bpm.dispatchEvent(new Event('input'));
        printCLI(`BPM set to ${parts[1]}`);
      }
      break;
    case 'speed':
      if (parts[1] && ['0.5', '1', '2'].includes(parts[1])) {
        controls.speed.value = parts[1];
        controls.speed.dispatchEvent(new Event('change'));
        printCLI(`Step speed set to ${parts[1]}x`);
      }
      break;
    case 'wave':
      if (['sine', 'square', 'sawtooth', 'triangle'].includes(parts[1])) {
        controls.wave.value = parts[1];
        controls.wave.dispatchEvent(new Event('change'));
        printCLI(`Waveform set to ${parts[1]}`);
      }
      break;
    case 'engage':
      if (parts[1] === 'reactor') {
        loadPreset('doom_bringer');
        document.body.style.boxShadow = 'inset 0 0 100px rgba(255,0,0,0.2)';
        setTimeout(() => document.body.style.boxShadow = 'none', 1000);
        printCLI('REACTOR ENGAGED. DRONE BOOSTED.', 'warn');
      }
      break;
    case 'clear':
      if (parts[1] === 'pulse') {
        sequences.pulse = new Array(16).fill(false);
        document.querySelectorAll('.step[data-track="pulse"]').forEach(el => el.classList.remove('active'));
        printCLI('Pulse channel cleared.');
      }
      break;
    case 'boost':
      if (parts[1] === 'drone') {
        controls.drive.value = '80';
        controls.drive.dispatchEvent(new Event('input'));
        printCLI('Drone drive boosted to 80%');
      }
      break;
    case 'mode':
      if (parts[1] === 'ghost') {
        loadPreset('void_echoes');
        printCLI('GHOST MODE ACTIVATED.', 'warn');
      } else if (parts[1] === 'gothic' || (parts[1] === 'dark' && parts[2] === 'house')) {
        loadPreset('gothic_club');
        printCLI('GOTHIC CLUB MODE ACTIVATED.', 'warn');
      } else if (parts[1] === 'tron' || parts[1] === 'cyber') {
        loadPreset('cyber_dystopia');
        printCLI('CYBER DYSTOPIA MODE ACTIVATED.', 'warn');
      } else if (parts[1] === 'slowed' || parts[1] === 'vapor') {
        loadPreset('lost_memories');
        printCLI('LOST MEMORIES MODE ACTIVATED.', 'warn');
      } else if (parts[1] === 'chorus') {
        toggleMode('chorus');
      } else if (parts[1] === 'prechorus') {
        toggleMode('prechorus');
      } else if (parts[1] === 'climax') {
        toggleMode('climax');
      }
      break;
    default:
      printCLI(`Command not recognized: ${action}`, 'err');
  }
}

// --- Fake Visuals ---
function updateFakeVisuals() {
  if (!isPlaying) return;
  
  // CPU / MEM
  document.getElementById('cpu-load')!.textContent = `${Math.floor(Math.random() * 40 + 10)}%`;
  document.getElementById('cpu-bar')!.style.width = `${Math.floor(Math.random() * 40 + 10)}%`;
  document.getElementById('mem-load')!.textContent = `0x${Math.floor(Math.random() * 0xFFFF).toString(16).toUpperCase()}`;

  // Router Nodes
  const nodes = document.querySelectorAll('.router-node');
  nodes.forEach(n => {
    n.classList.remove('active', 'warn');
    if (Math.random() > 0.8) n.classList.add('active');
    else if (Math.random() > 0.95) n.classList.add('warn');
  });

  // Hex Matrix
  const cells = document.querySelectorAll('.hex-cell');
  cells.forEach(c => {
    c.classList.remove('highlight');
    if (Math.random() > 0.7) {
      c.textContent = Math.floor(Math.random() * 255).toString(16).padStart(2, '0').toUpperCase();
      if (Math.random() > 0.5) c.classList.add('highlight');
    }
  });
}

function storeLoop() {
  if (memoryLayers.length >= 8) {
    printCLI('Error: Memory banks full (Max 8).', 'err');
    return;
  }

  // Check if current sequence is completely empty
  const isEmpty = Object.values(sequences).every(track => track.every(step => !step));
  if (isEmpty) {
    printCLI('Warning: Cannot store empty sequence.', 'warn');
    return;
  }

  const newLayer: MemoryLayer = {
    id: layerCounter++,
    active: true,
    sequences: JSON.parse(JSON.stringify(sequences))
  };

  memoryLayers.push(newLayer);
  
  // Clear current sequencer
  Object.keys(sequences).forEach(k => {
    sequences[k as TrackType].fill(false);
  });
  updateUIFromSequences();
  
  renderMemorySlots();
  logSystem(`LOOP_STORED: ID_${newLayer.id}`);
  printCLI(`> Loop saved to memory slot ${newLayer.id} and sequencer cleared.`);
}

function clearLoops() {
  memoryLayers = [];
  layerCounter = 1;
  renderMemorySlots();
  logSystem('MEMORY_WIPED');
  printCLI('> All memory loops cleared.', 'warn');
}

function renderMemorySlots() {
  memorySlotsContainer.innerHTML = '';
  memoryLayers.forEach((layer, index) => {
    const slot = document.createElement('div');
    slot.className = `memory-slot ${layer.active ? '' : 'muted'}`;
    slot.textContent = layer.id.toString();
    slot.title = `Loop ${layer.id} (Click to toggle)`;
    
    slot.addEventListener('click', () => {
      layer.active = !layer.active;
      slot.classList.toggle('muted', !layer.active);
      logSystem(`LOOP_${layer.id}: ${layer.active ? 'ACTIVE' : 'MUTED'}`);
    });

    memorySlotsContainer.appendChild(slot);
  });
}

// --- Audio System ---
function makeDistortionCurve(amount: number) {
  const k = typeof amount === 'number' ? amount : 50;
  const n_samples = 44100;
  const curve = new Float32Array(n_samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < n_samples; ++i) {
    const x = i * 2 / n_samples - 1;
    curve[i] = (3 + k) * x * 20 * deg / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

function createNoiseBuffer() {
  if (!audioCtx) return;
  const bufferSize = audioCtx.sampleRate * 2; 
  noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = Math.random() * 2 - 1;
  }
}

async function startAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    masterGain = audioCtx.createGain();
    masterGain.gain.value = params.volume / 100;

    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;

    delayNode = audioCtx.createDelay(5.0);
    delayFeedback = audioCtx.createGain();
    delayMixNode = audioCtx.createGain();
    
    delayFeedback.gain.value = params.delayFeedback / 100;
    delayMixNode.gain.value = params.delayMix / 100;
    
    delayNode.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayNode.connect(delayMixNode);
    delayMixNode.connect(masterGain);

    masterGain.connect(analyser);
    analyser.connect(audioCtx.destination);
    
    distortionCurve = makeDistortionCurve(400);
    createNoiseBuffer();
    updateDelayTime();
  }

  if (audioCtx.state === 'suspended') await audioCtx.resume();

  isPlaying = true;
  currentStep = 0;
  nextNoteTime = audioCtx.currentTime + 0.1;
  
  btnInit.disabled = true;
  btnHalt.disabled = false;
  btnChorus.disabled = false;
  btnPreChorus.disabled = false;
  btnClimax.disabled = false;
  coreStatus.textContent = 'CORE_ONLINE';
  coreStatus.className = 'online';
  coreLed.classList.add('online');
  
  logSystem('AUDIO_CONTEXT_RESUMED', 'info');
  printCLI('System engaged. Audio core online.', 'info');

  scheduler();
  requestAnimationFrame(syncUI);
}

function stopAudio() {
  isPlaying = false;
  if (timerID !== null) {
    window.clearTimeout(timerID);
    timerID = null;
  }
  
  btnInit.disabled = false;
  btnHalt.disabled = true;
  btnChorus.disabled = true;
  btnPreChorus.disabled = true;
  btnClimax.disabled = true;
  if (currentMode !== 'normal') toggleMode(currentMode); // Reset mode on stop
  
  coreStatus.textContent = 'CORE_OFFLINE';
  coreStatus.className = 'offline';
  coreLed.classList.remove('online');
  
  logSystem('EMERGENCY_HALT_EXECUTED', 'err');
  printCLI('System halted by user.', 'err');
  
  document.querySelectorAll('.step').forEach(s => s.classList.remove('playing'));
  stepDisplay.textContent = 'POS: --';
}

function toggleMode(mode: 'prechorus' | 'chorus' | 'climax') {
  if (!isPlaying && currentMode === 'normal') return;

  // If clicking the active mode, turn it off
  if (currentMode === mode) {
    currentMode = 'normal';
    btnChorus.classList.remove('active');
    btnPreChorus.classList.remove('active');
    btnClimax.classList.remove('active');
    document.body.classList.remove('chorus-active', 'prechorus-active', 'climax-active');
    logSystem('MODE: NORMAL', 'info');
    printCLI('> Returned to Normal Mode.', 'info');
    
    if (preModeState) {
      params = JSON.parse(JSON.stringify(preModeState.params));
      sequences = JSON.parse(JSON.stringify(preModeState.sequences));
      updateUIFromParams();
      updateUIFromSequences();
      preModeState = null;
    }
    return;
  }

  // If changing from normal to a special mode, save state
  if (currentMode === 'normal') {
    preModeState = {
      params: JSON.parse(JSON.stringify(params)),
      sequences: JSON.parse(JSON.stringify(sequences))
    };
  } else {
    // If switching between special modes, restore base state first before applying new one
    if (preModeState) {
      params = JSON.parse(JSON.stringify(preModeState.params));
      sequences = JSON.parse(JSON.stringify(preModeState.sequences));
    }
  }

  currentMode = mode;
  btnChorus.classList.toggle('active', mode === 'chorus');
  btnPreChorus.classList.toggle('active', mode === 'prechorus');
  btnClimax.classList.toggle('active', mode === 'climax');
  
  document.body.classList.remove('chorus-active', 'prechorus-active', 'climax-active');
  document.body.classList.add(`${mode}-active`);

  logSystem(`MODE: ${mode.toUpperCase()} ENGAGED`, 'warn');
  printCLI(`> ${mode.toUpperCase()} Mode Activated!`, 'warn');
  
  if (mode === 'prechorus') {
    // Pre-chorus: Build tension. Less bass, more pulse, higher cutoff
    params.drive = Math.max(params.drive, 40);
    params.cutoff = Math.max(params.cutoff, 4000);
    params.delayMix = Math.max(params.delayMix, 60);
    
    sequences.impact = [true, false, false, false, false, false, false, false, true, false, false, false, false, false, false, false];
    sequences.pulse = [true, false, true, false, true, false, true, false, true, false, true, false, true, true, true, true];
    sequences.drone = [true, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false];
    sequences.arp = [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
  } else if (mode === 'chorus') {
    // Chorus: Epic/Dark
    params.drive = Math.max(params.drive, 60);
    params.cutoff = Math.max(params.cutoff, 3000);
    params.delayMix = Math.max(params.delayMix, 50);
    params.resonance = Math.max(params.resonance, 15);
    
    sequences.impact = [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false];
    sequences.pulse = [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
    sequences.drone = [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
  } else if (mode === 'climax') {
    // Climax: Maximum intensity, distortion, everything hits
    params.drive = 100;
    params.cutoff = 8000;
    params.delayMix = 80;
    params.resonance = 25;
    
    sequences.impact = [true, false, true, false, true, false, true, false, true, false, true, false, true, false, true, true];
    sequences.pulse = [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
    sequences.drone = [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
    sequences.arp = [true, false, true, false, true, false, true, false, true, false, true, false, true, false, true, false];
  }

  updateUIFromParams();
  updateUIFromSequences();
}

function updateDelayTime() {
  if (delayNode && audioCtx) {
    const secondsPerBeat = 60.0 / params.bpm;
    // Delay time based on UI (1 to 8 16th notes)
    const delayTime = (params.delayTime * 0.25) * secondsPerBeat; 
    delayNode.delayTime.setTargetAtTime(delayTime, audioCtx.currentTime, 0.1);
  }
  if (delayFeedback && audioCtx) {
    delayFeedback.gain.setTargetAtTime(params.delayFeedback / 100, audioCtx.currentTime, 0.1);
  }
}

function nextNote() {
  const secondsPerBeat = 60.0 / params.bpm;
  nextNoteTime += (0.25 * secondsPerBeat) / stepSpeed;
  currentStep++;
  if (currentStep >= NUM_STEPS) currentStep = 0;
}

function scheduleNote(stepNumber: number, time: number) {
  noteQueue.push({ step: stepNumber, time: time });

  let playArpFlag = sequences.arp[stepNumber];
  let playDroneFlag = sequences.drone[stepNumber];
  let playImpactFlag = sequences.impact[stepNumber];
  let playPulseFlag = sequences.pulse[stepNumber];

  memoryLayers.forEach(layer => {
    if (!layer.active) return;
    if (layer.sequences.arp[stepNumber]) playArpFlag = true;
    if (layer.sequences.drone[stepNumber]) playDroneFlag = true;
    if (layer.sequences.impact[stepNumber]) playImpactFlag = true;
    if (layer.sequences.pulse[stepNumber]) playPulseFlag = true;
  });

  if (playArpFlag) playArp(stepNumber, time);
  if (playDroneFlag) playDrone(stepNumber, time);
  if (playImpactFlag) playImpact(time);
  if (playPulseFlag) playPulse(time);
}

// --- Synthesizers ---
function playArp(step: number, time: number) {
  if (!audioCtx || !masterGain || !delayNode) return;

  const osc = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const env = audioCtx.createGain();
  const distortion = audioCtx.createWaveShaper();

  osc.type = params.wave;
  osc.frequency.value = params.baseFreq * scaleRatios[step % scaleRatios.length];

  // ADSR
  const a = params.attack / 1000;
  const d = params.decay / 1000;
  const s = params.sustain / 100;
  const r = params.release / 1000;
  const noteDuration = a + d + 0.1; // Base duration before release

  env.gain.setValueAtTime(0, time);
  env.gain.linearRampToValueAtTime(1, time + a);
  env.gain.exponentialRampToValueAtTime(Math.max(s, 0.001), time + a + d);
  env.gain.setValueAtTime(Math.max(s, 0.001), time + noteDuration);
  env.gain.exponentialRampToValueAtTime(0.001, time + noteDuration + r);

  // Filter with Mod Depth
  filter.type = 'lowpass';
  filter.Q.value = params.resonance;
  filter.frequency.setValueAtTime(params.cutoff, time);
  const modAmount = (params.modDepth / 100) * params.cutoff;
  filter.frequency.exponentialRampToValueAtTime(Math.max(100, params.cutoff - modAmount), time + a + d);

  // Distortion
  if (params.drive > 0 && distortionCurve) {
    distortion.curve = makeDistortionCurve(params.drive * 4);
    distortion.oversample = '4x';
    osc.connect(distortion);
    distortion.connect(filter);
  } else {
    osc.connect(filter);
  }

  filter.connect(env);
  env.connect(masterGain);
  env.connect(delayNode);

  osc.start(time);
  osc.stop(time + noteDuration + r + 0.1);
}

function playDrone(step: number, time: number) {
  if (!audioCtx || !masterGain) return;

  const osc = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const env = audioCtx.createGain();
  const distortion = audioCtx.createWaveShaper();

  osc.type = 'sawtooth';
  const bassRatios = [1, 1, 1, 1.1892, 1, 1, 1.05946, 0.74915];
  osc.frequency.value = (params.baseFreq / 2) * bassRatios[step % bassRatios.length];

  filter.type = 'lowpass';
  filter.Q.value = 15;
  filter.frequency.setValueAtTime(params.cutoff * 0.2, time);
  // Drone filter sweep
  filter.frequency.linearRampToValueAtTime(params.cutoff * 0.8, time + 0.4);
  filter.frequency.exponentialRampToValueAtTime(80, time + 0.8);

  env.gain.setValueAtTime(0, time);
  env.gain.linearRampToValueAtTime(0.6, time + 0.1);
  env.gain.linearRampToValueAtTime(0.4, time + 0.4);
  env.gain.exponentialRampToValueAtTime(0.001, time + 0.8);

  if (params.drive > 0 && distortionCurve) {
    distortion.curve = makeDistortionCurve(params.drive * 3);
    distortion.oversample = '4x';
    osc.connect(distortion);
    distortion.connect(filter);
  } else {
    osc.connect(filter);
  }

  filter.connect(env);
  env.connect(masterGain);

  osc.start(time);
  osc.stop(time + 0.9);
}

function playImpact(time: number) {
  if (!audioCtx || !masterGain) return;

  // Deep sub
  const osc = audioCtx.createOscillator();
  const env = audioCtx.createGain();
  const distortion = audioCtx.createWaveShaper();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, time);
  osc.frequency.exponentialRampToValueAtTime(20, time + 0.6);

  env.gain.setValueAtTime(0, time);
  env.gain.linearRampToValueAtTime(1, time + 0.01);
  env.gain.exponentialRampToValueAtTime(0.001, time + 0.6);

  // Noise transient for the "impact"
  if (noiseBuffer) {
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuffer;
    const noiseEnv = audioCtx.createGain();
    const noiseFilter = audioCtx.createBiquadFilter();
    
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.setValueAtTime(3000, time);
    noiseFilter.frequency.exponentialRampToValueAtTime(100, time + 0.2);
    
    noiseEnv.gain.setValueAtTime(0, time);
    noiseEnv.gain.linearRampToValueAtTime(0.6, time + 0.005);
    noiseEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.2);
    
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseEnv);
    noiseEnv.connect(masterGain);
    noise.start(time);
    noise.stop(time + 0.2);
  }

  if (params.drive > 20 && distortionCurve) {
    distortion.curve = makeDistortionCurve(params.drive * 1.5);
    osc.connect(distortion);
    distortion.connect(env);
  } else {
    osc.connect(env);
  }

  env.connect(masterGain);

  osc.start(time);
  osc.stop(time + 0.6);
}

function playPulse(time: number) {
  if (!audioCtx || !masterGain || !noiseBuffer) return;

  // Synthetic data pulse / circuit click
  const osc = audioCtx.createOscillator();
  const env = audioCtx.createGain();
  const filter = audioCtx.createBiquadFilter();

  osc.type = 'square';
  osc.frequency.setValueAtTime(6000, time);
  osc.frequency.exponentialRampToValueAtTime(100, time + 0.05);

  filter.type = 'bandpass';
  filter.frequency.value = 4000;
  filter.Q.value = 10;

  env.gain.setValueAtTime(0, time);
  env.gain.linearRampToValueAtTime(0.3, time + 0.005);
  env.gain.exponentialRampToValueAtTime(0.001, time + 0.05);

  osc.connect(filter);
  filter.connect(env);
  env.connect(masterGain);
  if (delayNode) env.connect(delayNode); // Pulses feed into delay

  osc.start(time);
  osc.stop(time + 0.1);
}

// --- Scheduler Loop ---
function scheduler() {
  if (!isPlaying || !audioCtx) return;
  while (nextNoteTime < audioCtx.currentTime + scheduleAheadTime) {
    scheduleNote(currentStep, nextNoteTime);
    nextNote();
  }
  timerID = window.setTimeout(scheduler, lookahead);
}

// --- Visuals ---
let lastDrawnStep = -1;

function syncUI() {
  if (!isPlaying || !audioCtx) return;
  let currentTime = audioCtx.currentTime;

  while (noteQueue.length && noteQueue[0].time < currentTime) {
    let currentNote = noteQueue[0].step;
    
    if (currentNote !== lastDrawnStep) {
      document.querySelectorAll('.step').forEach(s => s.classList.remove('playing'));
      document.querySelectorAll(`.step[data-step="${currentNote}"]`).forEach(s => s.classList.add('playing'));
      stepDisplay.textContent = `POS: ${currentNote.toString().padStart(2, '0')}`;
      lastDrawnStep = currentNote;
    }
    noteQueue.splice(0, 1);
  }
  requestAnimationFrame(syncUI);
}

const PATH_LENGTH = 50;
const PATH_WIDTH_POINTS = 30;
let pathHistory: Uint8Array[] = [];

function drawVisualizer() {
  requestAnimationFrame(drawVisualizer);
  if (!analyser) return;

  const bufferLength = analyser.frequencyBinCount;
  const timeData = new Uint8Array(bufferLength);
  const freqData = new Uint8Array(bufferLength);
  
  analyser.getByteTimeDomainData(timeData);
  analyser.getByteFrequencyData(freqData);

  // Calculate RMS for fake dB meter
  let sum = 0;
  for(let i=0; i<bufferLength; i++) {
    const val = (timeData[i] - 128) / 128;
    sum += val * val;
  }
  const rms = Math.sqrt(sum / bufferLength);
  const db = 20 * Math.log10(Math.max(rms, 0.0001));
  
  document.getElementById('vis-rms')!.textContent = `RMS: ${db.toFixed(1)} dB`;
  document.getElementById('vis-peak')!.textContent = `PEAK: ${(db + 6).toFixed(1)} dB`;

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;

  let kickEnergy = (freqData[0] + freqData[1] + freqData[2] + freqData[3]) / (255 * 4);
  let isChorus = document.body.classList.contains('chorus-active');
  let isPreChorus = document.body.classList.contains('prechorus-active');
  let isClimax = document.body.classList.contains('climax-active');
  let intensityMultiplier = isClimax ? 3 : (isChorus ? 2 : (isPreChorus ? 1.5 : 1));

  let row = new Uint8Array(PATH_WIDTH_POINTS);
  let center = Math.floor(PATH_WIDTH_POINTS / 2);
  let usableBins = Math.floor(bufferLength * 0.4);

  for (let i = 0; i < center; i++) {
    let dataIdx = Math.floor((i / center) * usableBins);
    let val = freqData[dataIdx];
    let edgeFade = Math.sin((i / center) * (Math.PI / 2));
    val = val * edgeFade;

    row[center - 1 - i] = val;
    row[center + i] = val;
  }

  pathHistory.unshift(row);
  if (pathHistory.length > PATH_LENGTH) {
    pathHistory.pop();
  }

  canvasCtx.fillStyle = 'rgba(5, 5, 8, 0.4)';
  canvasCtx.fillRect(0, 0, WIDTH, HEIGHT);

  let shakeX = (Math.random() - 0.5) * kickEnergy * 5 * intensityMultiplier;
  let shakeY = (Math.random() - 0.5) * kickEnergy * 5 * intensityMultiplier;

  const cx = (WIDTH / 2) + shakeX;
  const cy = (HEIGHT * 0.35) + shakeY;

  let baseHue = isClimax ? 0 : (isChorus ? 330 : (isPreChorus ? 290 : 270));

  canvasCtx.lineWidth = 2;
  canvasCtx.lineJoin = 'round';

  let projectedGrid: {x: number, y: number, scale: number, zRatio: number}[][] = [];

  for (let z = 0; z < pathHistory.length; z++) {
    let currentRow = pathHistory[z];
    let zRatio = z / PATH_LENGTH;
    let scale = Math.pow(zRatio, 2.0);
    let y = cy + (HEIGHT - cy) * scale;
    
    let rowPoints = [];
    for (let x = 0; x < PATH_WIDTH_POINTS; x++) {
      let xRatio = x / (PATH_WIDTH_POINTS - 1);
      let nx = (xRatio - 0.5) * 2;
      let px = cx + nx * (WIDTH * 1.5) * scale;
      let amplitude = (currentRow[x] / 255) * (200 * scale);
      let py = y - amplitude;
      rowPoints.push({x: px, y: py, scale, zRatio});
    }
    projectedGrid.push(rowPoints);
  }

  // Draw Horizontal Lines
  for (let z = pathHistory.length - 1; z >= 0; z--) {
    let pts = projectedGrid[z];
    if (!pts || pts.length === 0) continue;
    
    let zRatio = pts[0].zRatio;
    let scale = pts[0].scale;
    let opacity = Math.max(0, 1 - Math.pow(1 - zRatio, 3));

    canvasCtx.beginPath();
    canvasCtx.strokeStyle = `hsla(${baseHue + ((1-zRatio) * 60)}, 80%, ${50 + kickEnergy * 20}%, ${opacity})`;
    canvasCtx.shadowBlur = (5 + kickEnergy * 15) * scale;
    canvasCtx.shadowColor = `hsla(${baseHue}, 100%, 50%, ${opacity})`;

    for (let x = 0; x < PATH_WIDTH_POINTS; x++) {
      let p = pts[x];
      if (x === 0) canvasCtx.moveTo(p.x, p.y);
      else canvasCtx.lineTo(p.x, p.y);
    }
    canvasCtx.stroke();
  }

  // Draw Vertical Lines
  for (let x = 0; x < PATH_WIDTH_POINTS; x++) {
    canvasCtx.beginPath();
    canvasCtx.strokeStyle = `hsla(${baseHue + 30}, 80%, 40%, 0.3)`;
    canvasCtx.shadowBlur = 0;
    
    for (let z = 0; z < pathHistory.length; z++) {
      let p = projectedGrid[z][x];
      if (z === 0) canvasCtx.moveTo(p.x, p.y);
      else canvasCtx.lineTo(p.x, p.y);
    }
    canvasCtx.stroke();
  }

  // Draw Horizon Core
  let coreRadius = 30 + (kickEnergy * 40);
  canvasCtx.beginPath();
  canvasCtx.arc(cx, cy - coreRadius/4, coreRadius, 0, Math.PI * 2);
  let coreGradient = canvasCtx.createRadialGradient(cx, cy - coreRadius/4, 0, cx, cy - coreRadius/4, coreRadius * 1.5);
  coreGradient.addColorStop(0, `hsla(${baseHue}, 100%, 90%, 1)`);
  coreGradient.addColorStop(0.2, `hsla(${baseHue}, 100%, 60%, 0.8)`);
  coreGradient.addColorStop(1, `hsla(${baseHue}, 100%, 20%, 0)`);
  canvasCtx.fillStyle = coreGradient;
  canvasCtx.shadowBlur = 50 * kickEnergy;
  canvasCtx.shadowColor = `hsla(${baseHue}, 100%, 50%, 1)`;
  canvasCtx.fill();
  
  canvasCtx.shadowBlur = 0;
}

// --- Vocal Matrix (TTS) ---
let voices: SpeechSynthesisVoice[] = [];
let vocalSynthNodes: any[] = [];

interface VocalTrack {
  id: number;
  text: string;
  voiceIdx: number;
  fx: 'none' | 'robot' | 'monster';
  loop: boolean;
}

const vocalTracks: VocalTrack[] = [
  { id: 0, text: '', voiceIdx: 0, fx: 'none', loop: false },
  { id: 1, text: '', voiceIdx: 0, fx: 'none', loop: false },
  { id: 2, text: '', voiceIdx: 0, fx: 'none', loop: false },
  { id: 3, text: '', voiceIdx: 0, fx: 'none', loop: false },
];

let isVocalPlaying = false;
const vocalQueue: number[] = [];

function initTTS() {
  const matrix = document.getElementById('vocal-matrix');
  if (!matrix) return;

  const populateVoices = () => {
    voices = speechSynthesis.getVoices();
    renderVocalMatrix();
  };

  populateVoices();
  if (speechSynthesis.onvoiceschanged !== undefined) {
    speechSynthesis.onvoiceschanged = populateVoices;
  }
}

function renderVocalMatrix() {
  const matrix = document.getElementById('vocal-matrix');
  if (!matrix) return;
  matrix.innerHTML = '';

  vocalTracks.forEach((track, i) => {
    const trackDiv = document.createElement('div');
    trackDiv.className = 'vocal-track';

    // Row 1: Loop, Play, Input
    const row1 = document.createElement('div');
    row1.className = 'vocal-row';
    
    const btnLoop = document.createElement('button');
    btnLoop.className = `cyber-btn vocal-btn loop-btn ${track.loop ? 'active' : ''}`;
    btnLoop.textContent = 'LOOP';
    btnLoop.onclick = () => {
      track.loop = !track.loop;
      btnLoop.className = `cyber-btn vocal-btn loop-btn ${track.loop ? 'active' : ''}`;
      if (track.loop && track.text) enqueueVocal(track.id);
    };

    const btnPlay = document.createElement('button');
    btnPlay.className = 'cyber-btn vocal-btn primary';
    btnPlay.textContent = 'PLAY';
    btnPlay.onclick = () => enqueueVocal(track.id);

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'vocal-text';
    input.placeholder = `Track ${i + 1} text...`;
    input.value = track.text;
    input.oninput = (e) => track.text = (e.target as HTMLInputElement).value;
    input.onkeydown = (e) => { if (e.key === 'Enter') enqueueVocal(track.id); };

    row1.appendChild(btnLoop);
    row1.appendChild(btnPlay);
    row1.appendChild(input);

    // Row 2: Voice Select, FX Select
    const row2 = document.createElement('div');
    row2.className = 'vocal-row';

    const selectVoice = document.createElement('select');
    selectVoice.className = 'cyber-select';
    selectVoice.style.flex = '1';
    voices.forEach((v, idx) => {
      const opt = document.createElement('option');
      opt.value = idx.toString();
      opt.textContent = `${v.name} (${v.lang})`;
      if (idx === track.voiceIdx) opt.selected = true;
      selectVoice.appendChild(opt);
    });
    selectVoice.onchange = (e) => track.voiceIdx = parseInt((e.target as HTMLSelectElement).value);

    const selectFx = document.createElement('select');
    selectFx.className = 'cyber-select';
    selectFx.style.width = '100px';
    ['none', 'robot', 'monster'].forEach(fx => {
      const opt = document.createElement('option');
      opt.value = fx;
      opt.textContent = fx.toUpperCase();
      if (fx === track.fx) opt.selected = true;
      selectFx.appendChild(opt);
    });
    selectFx.onchange = (e) => track.fx = (e.target as HTMLSelectElement).value as any;

    row2.appendChild(selectVoice);
    row2.appendChild(selectFx);

    trackDiv.appendChild(row1);
    trackDiv.appendChild(row2);
    matrix.appendChild(trackDiv);
  });
}

function enqueueVocal(trackId: number) {
  if (!vocalTracks[trackId].text) return;
  // If we are looping and it's already in queue, don't spam it.
  if (vocalTracks[trackId].loop && vocalQueue.includes(trackId)) return;
  
  vocalQueue.push(trackId);
  processVocalQueue();
}

async function processVocalQueue() {
  if (isVocalPlaying || vocalQueue.length === 0) return;
  
  if (!audioCtx) await startAudio();

  const trackId = vocalQueue.shift()!;
  const track = vocalTracks[trackId];

  isVocalPlaying = true;
  speechSynthesis.cancel(); // Clear stuck utterances
  stopVocalFX();

  const utterance = new SpeechSynthesisUtterance(track.text);
  if (voices[track.voiceIdx]) {
    utterance.voice = voices[track.voiceIdx];
  }

  if (track.fx === 'robot') {
    utterance.pitch = 1.0;
    utterance.rate = 0.8;
  } else if (track.fx === 'monster') {
    utterance.pitch = 0.1;
    utterance.rate = 0.5;
  } else {
    utterance.pitch = 1.0;
    utterance.rate = 1.0;
  }

  utterance.onstart = () => startVocalFX(track.fx);
  utterance.onend = () => {
    stopVocalFX();
    isVocalPlaying = false;
    if (track.loop) {
      vocalQueue.push(track.id);
    }
    setTimeout(processVocalQueue, 100);
  };
  utterance.onerror = () => {
    stopVocalFX();
    isVocalPlaying = false;
    setTimeout(processVocalQueue, 100);
  };

  speechSynthesis.speak(utterance);
  logSystem(`VOCAL_PLAY: T${track.id+1} [${track.fx.toUpperCase()}]`);
  printCLI(`> Synthesizing T${track.id+1}: "${track.text}"`);
}

function startVocalFX(fx: 'none' | 'robot' | 'monster') {
  if (!audioCtx || fx === 'none') return;
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const outGain = audioCtx.createGain();
  outGain.gain.value = 0.15; // Blend volume

  if (fx === 'robot') {
    // Metallic ring modulation
    const osc1 = audioCtx.createOscillator();
    osc1.type = 'square';
    osc1.frequency.value = 100;

    const amOsc = audioCtx.createOscillator();
    amOsc.type = 'sawtooth';
    amOsc.frequency.value = 50;

    const amGain = audioCtx.createGain();
    amGain.gain.value = 0.8;
    amOsc.connect(amGain.gain);

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1200;
    filter.Q.value = 5;

    osc1.connect(amGain);
    amGain.connect(filter);
    filter.connect(outGain);

    osc1.start();
    amOsc.start();
    vocalSynthNodes = [osc1, amOsc, amGain, filter, outGain];
  } 
  else if (fx === 'monster') {
    // Deep sub rumble + distortion
    const osc = audioCtx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 40;

    const dist = audioCtx.createWaveShaper();
    dist.curve = makeDistortionCurve(100);
    dist.oversample = '4x';

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 600;
    filter.Q.value = 2;

    osc.connect(dist);
    dist.connect(filter);
    filter.connect(outGain);

    osc.start();
    vocalSynthNodes = [osc, dist, filter, outGain];
  }

  if (masterGain) {
    outGain.connect(masterGain);
  } else {
    outGain.connect(audioCtx.destination);
  }
}

function stopVocalFX() {
  vocalSynthNodes.forEach(node => {
    if (node.stop) try { node.stop(); } catch(e) {}
    if (node.disconnect) try { node.disconnect(); } catch(e) {}
  });
  vocalSynthNodes = [];
}

initUI();
