import { makeHexCells, nextProcessSnapshot, nextSource, nextTelemetry, nextTraining, sourceLineCount } from "./terminal-data.js";

const scenarioStages = [
  { end: 8, state: "INITIALIZING", level: "advisory", code: "BOOTSTRAP", message: "WORKERS JOINING MESH", load: 0.43 },
  { end: 24, state: "NOMINAL", level: "clear", code: "STABLE", message: "TRAINING PIPELINE WITHIN ENVELOPE", load: 0.55 },
  { end: 40, state: "DEGRADED", level: "warning", code: "THERMAL", message: "SUSTAINED LOAD · THERMAL PRESSURE", load: 0.86 },
  { end: 52, state: "RECOVERING", level: "advisory", code: "THROTTLE", message: "CAPACITY SHAPING ACTIVE", load: 0.66 },
  { end: 64, state: "RECOVERED", level: "clear", code: "RESTORED", message: "LATENCY AND THERMALS NORMALIZED", load: 0.48 },
];

let simulationState = {
  tick: 0,
  stageIndex: -1,
  cpu: 43,
  gpu: 54,
  thermal: 61,
  latency: 8.4,
  memory: 67,
  io: 31,
  loadFactor: 0.43,
};
const scenarioEvents = [];

const streamConfig = [
  { name: "source", factory: nextSource, delay: 170, initial: 72, limit: 72 },
  { name: "training", factory: () => nextTraining(simulationState.loadFactor), delay: 780, initial: 7, limit: 18 },
  { name: "telemetry", factory: nextTelemetry, delay: 610, initial: 13, limit: 20 },
];

const performanceHistory = {
  cpu: [38, 44, 41, 52, 47, 58, 49, 55, 46, 61, 57, 66, 52, 59, 55, 63, 51, 60, 56, 68],
  gpu: [31, 35, 34, 42, 39, 47, 44, 48, 41, 50, 46, 54, 43, 51, 47, 56, 49, 53, 50, 58],
};

const taskFrames = [
  " ╭─╮\n╶┤▣├╴\n ╰┬╯",
  " ╭─╮\n╶┤▤├╴\n ╰┴╯",
  " ╭─╮\n╶┤▣├╴\n ╰┬╯",
  " ╭─╮\n╶┤▥├╴\n ╰┴╯",
];

const taskPhaseNames = ["PARSE GRAPH", "INDEX SYMBOLS", "RUN TESTS", "PACK ARTIFACT"];
const intervals = [];
const dashboard = document.querySelector(".dashboard");
const motionToggle = document.querySelector("#motion-toggle");
const feedStatus = document.querySelector("#feed-status");
const helpDialog = document.querySelector("#help-dialog");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let isPaused = reducedMotion.matches;
let activePanel = "source";
let focusedPanel = null;
let feedSpeed = 1;
let selectedProcessPid = null;
let processFilter = "";
let chartInspectionIndex = null;
let sourceOutputCount = 0;
let sourceScrollTick = 0;
let trainingOutputCount = 0;
let performanceRevision = 0;
let processRefreshCount = 0;
let memoryRevision = 0;
let taskProgress = 4;
let taskRevision = 0;
let taskRun = 4;
let taskElapsed = 0;

function setActivePanel(panelName) {
  const target = document.querySelector(`[data-panel="${panelName}"]`);
  if (!target) return;
  activePanel = panelName;
  document.querySelectorAll("[data-panel]").forEach((panel) => {
    panel.classList.toggle("is-mobile-active", panel.dataset.panel === activePanel);
  });
  document.querySelectorAll("[data-mobile-panel]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.mobilePanel === activePanel));
  });
}

function togglePanelFocus(panelName) {
  focusedPanel = focusedPanel === panelName ? null : panelName;
  dashboard.classList.toggle("is-focused", Boolean(focusedPanel));
  document.querySelectorAll("[data-panel]").forEach((panel) => {
    panel.classList.toggle("is-focused", panel.dataset.panel === focusedPanel);
  });
  document.querySelectorAll("[data-focus-panel]").forEach((button) => {
    const isFocused = button.dataset.focusPanel === focusedPanel;
    button.setAttribute("aria-expanded", String(isFocused));
    button.textContent = isFocused ? "[-]" : "[+]";
  });
}

function setFeedSpeed(multiplier) {
  if (![0.5, 1, 2].includes(multiplier)) return;
  feedSpeed = multiplier;
  document.body.dataset.feedSpeed = String(feedSpeed);
  document.querySelectorAll("[data-feed-speed]").forEach((button) => {
    button.setAttribute("aria-pressed", String(Number(button.dataset.feedSpeed) === feedSpeed));
  });
  const sourceConfig = streamConfig.find((config) => config.name === "source");
  document.querySelector("#output-rate").textContent = `${(1000 / sourceConfig.delay * feedSpeed).toFixed(1)} L/S`;
  startStreams();
}

function setHelpOpen(isOpen) {
  if (isOpen && !helpDialog.open) helpDialog.showModal();
  else if (!isOpen && helpDialog.open) helpDialog.close();
}

function updateProcessInspector(process) {
  const inspector = document.querySelector("#process-inspector");
  inspector.hidden = !process;
  if (!process) return;
  document.querySelector("#inspector-name").textContent = process.name;
  document.querySelector("#inspector-pid").textContent = process.pid;
  document.querySelector("#inspector-state").textContent = process.state;
  document.querySelector("#inspector-cpu").textContent = `${process.cpu}%`;
  document.querySelector("#inspector-memory").textContent = `${process.memory}%`;
}

function selectProcess(process) {
  selectedProcessPid = selectedProcessPid === Number(process.pid) ? null : Number(process.pid);
  updateProcessInspector(selectedProcessPid ? process : null);
  document.querySelectorAll(".process-row").forEach((row) => {
    row.setAttribute("aria-pressed", String(Number(row.dataset.pid) === selectedProcessPid));
  });
}

function renderProcessRow(line, entry) {
  line.classList.add("process-row");
  line.dataset.cpu = entry.cpu;
  line.dataset.pid = entry.pid;
  line.dataset.name = entry.name;
  line.dataset.state = entry.state;
  line.dataset.memory = entry.memory;
  line.style.setProperty("--cpu", `${entry.cpu}%`);
  line.setAttribute("aria-label", `${entry.name}, PID ${entry.pid}, ${entry.state}, CPU ${entry.cpu} percent, memory ${entry.memory} percent`);
  line.setAttribute("aria-pressed", String(entry.pid === selectedProcessPid));

  const identity = document.createElement("span");
  identity.className = "process-row__identity";
  const name = document.createElement("b");
  name.textContent = entry.name;
  const detail = document.createElement("small");
  detail.textContent = `${entry.state} · ${entry.pid}`;
  identity.append(name, detail);

  const meter = document.createElement("span");
  meter.className = "process-row__meter";
  meter.append(document.createElement("i"));
  const value = document.createElement("span");
  value.className = "process-row__value";
  value.textContent = `${String(entry.cpu).padStart(2, "0")}%`;
  const memory = document.createElement("small");
  memory.className = "process-row__memory";
  memory.textContent = `${entry.memory}%`;
  value.append(memory);
  line.append(identity, meter, value);
}

function renderProcessSnapshot() {
  const container = document.querySelector('[data-stream="activity"]');
  const snapshot = nextProcessSnapshot(simulationState.loadFactor);
  const fragment = document.createDocumentFragment();
  snapshot.filter((entry) => `${entry.name} ${entry.pid}`.toLowerCase().includes(processFilter)).forEach((entry) => {
    const line = document.createElement("button");
    line.type = "button";
    line.className = `code-line code-line--${entry.tone}`;
    renderProcessRow(line, entry);
    fragment.append(line);
  });
  container.replaceChildren(fragment);

  processRefreshCount += 1;
  const cpuTotal = simulationState.cpu;
  const memoryTotal = simulationState.memory;
  const running = snapshot.filter((process) => process.state === "RUN").length;
  const uptimeSeconds = 32 + processRefreshCount;
  container.dataset.refreshCount = processRefreshCount;
  container.dataset.cpuTotal = cpuTotal;
  document.querySelector("#top-refresh").textContent = processRefreshCount;
  document.querySelector("#top-running").textContent = running;
  document.querySelector("#top-cpu-total").textContent = `${cpuTotal}%`;
  document.querySelector("#top-cpu-meter").style.setProperty("--top-cpu", `${cpuTotal}%`);
  document.querySelector("#top-memory-total").textContent = `${memoryTotal}%`;
  document.querySelector("#top-uptime").textContent = `00:42:${String(uptimeSeconds % 60).padStart(2, "0")}`;
  document.querySelector("#top-load").textContent = `${(cpuTotal / 18).toFixed(2)}  ${(cpuTotal / 22).toFixed(2)}  ${(cpuTotal / 26).toFixed(2)}`;
  const systemCpu = Math.max(2, Math.round(cpuTotal * 0.2));
  const ioWait = Math.max(1, Math.round(cpuTotal * 0.06));
  document.querySelector("#top-user").textContent = `${Math.max(0, cpuTotal - systemCpu - ioWait)}%`;
  document.querySelector("#top-system").textContent = `${systemCpu}%`;
  document.querySelector("#top-io-wait").textContent = `${ioWait}%`;
  document.querySelector("#top-idle").textContent = `${100 - cpuTotal}%`;
  if (selectedProcessPid) {
    updateProcessInspector(snapshot.find((process) => process.pid === selectedProcessPid) ?? null);
  }
}

function renderTrainingRow(line, entry) {
  line.classList.add("training-row");
  line.dataset.epoch = entry.epoch;
  line.dataset.loss = entry.loss;
  line.setAttribute("aria-label", `Epoch ${entry.epoch} of ${entry.total}, loss ${entry.loss}, accuracy ${entry.accuracy} percent`);

  const epoch = document.createElement("span");
  epoch.className = "training-row__epoch";
  epoch.textContent = `E${String(entry.epoch).padStart(3, "0")}`;
  const loss = document.createElement("span");
  loss.className = "training-row__loss";
  loss.textContent = `LOSS ${entry.loss}`;
  const accuracy = document.createElement("span");
  accuracy.className = "training-row__accuracy";
  accuracy.textContent = `ACC ${entry.accuracy}%`;
  const duration = document.createElement("span");
  duration.className = "training-row__duration";
  duration.textContent = `${entry.duration}ms`;
  line.append(epoch, loss, accuracy, duration);

  trainingOutputCount += 1;
  const progress = Math.round(entry.epoch / entry.total * 100);
  const container = document.querySelector('[data-stream="training"]');
  container.dataset.trainingCount = trainingOutputCount;
  document.querySelector("#training-epoch").textContent = String(entry.epoch).padStart(3, "0");
  document.querySelector("#training-progress-value").textContent = `${progress}%`;
  document.querySelector("#training-progress").style.setProperty("--training-progress", `${progress}%`);
  document.querySelector("#training-step").textContent = entry.step.toLocaleString("en-US");
  document.querySelector("#training-lr").textContent = entry.learningRate;
  document.querySelector("#training-loss").textContent = entry.loss;
  document.querySelector("#training-throughput").textContent = `${entry.throughput}K/s`;
  document.querySelector("#training-vram").textContent = `${entry.vram}G`;
  document.querySelector("#training-eta").textContent = entry.eta;
  document.querySelector("#iteration-count").textContent = `${String(entry.step).padStart(7, "0")} STEPS`;
}

function appendStreamLine(container, entry, limit) {
  const line = document.createElement("div");
  line.className = `code-line code-line--${entry.tone}`;
  const willEvictOldestLine = container.childElementCount >= limit;
  if (entry.kind === "process") renderProcessRow(line, entry);
  else if (entry.kind === "training") renderTrainingRow(line, entry);
  else line.textContent = entry.text;
  container.append(line);

  while (container.childElementCount > limit) {
    container.firstElementChild.remove();
  }
  if (entry.lineNumber) {
    sourceOutputCount += 1;
    if (willEvictOldestLine) {
      sourceScrollTick += 1;
      line.classList.add("code-line--live");
    }
    container.dataset.outputCount = sourceOutputCount;
    container.dataset.scrollTick = sourceScrollTick;
    container.dataset.lastLine = entry.lineNumber;
    document.querySelector("#cursor-position").textContent = `Ln ${entry.lineNumber}, Col ${String(entry.column).padStart(2, "0")}`;
    document.querySelector("#output-buffer").textContent = `${container.childElementCount}/${limit} LINES`;
  }
  container.scrollTop = container.scrollHeight;
}

function fillStreams() {
  renderProcessSnapshot();
  streamConfig.forEach((config) => {
    const container = document.querySelector(`[data-stream="${config.name}"]`);
    for (let index = 0; index < config.initial; index += 1) {
      appendStreamLine(container, config.factory(), config.limit);
    }
  });
}

function stopStreams() {
  while (intervals.length) {
    window.clearInterval(intervals.pop());
  }
}

function startStreams() {
  stopStreams();
  if (isPaused || document.hidden) return;

  intervals.push(window.setInterval(renderProcessSnapshot, 900 / feedSpeed));
  intervals.push(window.setInterval(updateTaskRunner, 240 / feedSpeed));
  intervals.push(window.setInterval(updateTelemetry, 1300 / feedSpeed));

  streamConfig.forEach((config) => {
    const container = document.querySelector(`[data-stream="${config.name}"]`);
    const timer = window.setInterval(() => {
      appendStreamLine(container, config.factory(), config.limit);
    }, config.delay / feedSpeed);
    intervals.push(timer);
  });
}

function updateTaskRunner() {
  taskProgress += 2;
  taskElapsed += 0.24;
  if (taskProgress > 100) {
    taskProgress = 4;
    taskElapsed = 0;
    taskRun += 1;
  }

  const taskConsole = document.querySelector("#task-console");
  const phaseIndex = Math.min(taskPhaseNames.length - 1, Math.floor(taskProgress / 25));
  const elapsedSeconds = Math.floor(taskElapsed);
  const elapsedTenths = Math.floor(taskElapsed * 10) % 10;
  taskRevision += 1;

  taskConsole.style.setProperty("--task-progress", `${taskProgress}%`);
  taskConsole.dataset.revision = taskRevision;
  taskConsole.dataset.phaseIndex = phaseIndex;
  document.querySelector("#task-ascii").textContent = taskFrames[taskRevision % taskFrames.length];
  document.querySelector("#task-phase").textContent = taskPhaseNames[phaseIndex];
  document.querySelector("#task-progress").textContent = `${String(taskProgress).padStart(2, "0")}%`;
  document.querySelector("#task-progress").setAttribute("aria-valuenow", taskProgress);
  document.querySelector("#task-elapsed").textContent = `00:${String(elapsedSeconds).padStart(2, "0")}.${elapsedTenths}`;
  document.querySelector("#task-run").textContent = `7C9A/${String(taskRun).padStart(2, "0")}`;
  document.querySelector("#task-files").textContent = `${String(Math.ceil(taskProgress * 0.42)).padStart(2, "0")}/42`;
  document.querySelector("#task-cache").textContent = `${88 + taskRevision % 9}%`;
  document.querySelectorAll("[data-task-phase]").forEach((phase, index) => {
    phase.classList.toggle("is-complete", index < phaseIndex);
    phase.classList.toggle("is-active", index === phaseIndex);
  });
}

function renderMotionState() {
  document.body.classList.toggle("is-paused", isPaused);
  document.body.classList.toggle("is-backgrounded", document.hidden);
  motionToggle.setAttribute("aria-pressed", String(isPaused));
  motionToggle.textContent = isPaused ? "[ RESUME FEED ]" : "[ PAUSE FEED ]";
  feedStatus.textContent = document.hidden ? "○ FEED SUSPENDED" : isPaused ? "○ FEED PAUSED" : "● FEED ACTIVE";
}

function setPaused(paused) {
  isPaused = paused;
  renderMotionState();
  startStreams();
}

function updateClock() {
  const now = new Date();
  const time = now.toLocaleTimeString("en-GB", { hour12: false });
  const clock = document.querySelector("#system-time");
  clock.textContent = time;
  clock.dateTime = now.toISOString();
}

function setGauge(id, gaugePercentage, value) {
  const gauge = document.querySelector(`#${id}`);
  gauge.style.setProperty("--gauge", `${gaugePercentage}%`);
  gauge.setAttribute("aria-valuenow", value);
}

function chartPath(values) {
  const step = 320 / (values.length - 1);
  return values.map((value, index) => {
    const command = index === 0 ? "M" : "L";
    const x = (index * step).toFixed(1);
    const y = (86 - value * 0.72).toFixed(1);
    return `${command}${x} ${y}`;
  }).join(" ");
}

function updatePerformanceChart(cpu, gpu) {
  performanceHistory.cpu.push(cpu);
  performanceHistory.gpu.push(gpu);
  performanceHistory.cpu.shift();
  performanceHistory.gpu.shift();

  const cpuPath = chartPath(performanceHistory.cpu);
  document.querySelector("#performance-cpu-line").setAttribute("d", cpuPath);
  document.querySelector("#performance-cpu-fill").setAttribute("d", `${cpuPath} L320 90 L0 90 Z`);
  document.querySelector("#performance-gpu-line").setAttribute("d", chartPath(performanceHistory.gpu));
  const chart = document.querySelector("#performance-chart");
  performanceRevision += 1;
  chart.dataset.revision = performanceRevision;
  if (chartInspectionIndex !== null) updateChartInspection(chartInspectionIndex);
}

function updateChartInspection(index) {
  const maximum = performanceHistory.cpu.length - 1;
  chartInspectionIndex = clamp(Math.round(index), 0, maximum);
  const frame = document.querySelector("#performance-chart-frame");
  const crosshair = document.querySelector("#chart-crosshair");
  const tooltip = document.querySelector("#chart-tooltip");
  const x = chartInspectionIndex / maximum * 100;
  const age = (maximum - chartInspectionIndex) * 1.3;
  frame.style.setProperty("--chart-x", `${x}%`);
  crosshair.hidden = false;
  tooltip.hidden = false;
  tooltip.textContent = `T−${age.toFixed(1)}s  CPU ${performanceHistory.cpu[chartInspectionIndex]}%  GPU ${performanceHistory.gpu[chartInspectionIndex]}%`;
}

function hideChartInspection() {
  chartInspectionIndex = null;
  document.querySelector("#chart-crosshair").hidden = true;
  document.querySelector("#chart-tooltip").hidden = true;
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function signed(value, suffix = "") {
  const rounded = Number.isInteger(value) ? value : value.toFixed(1);
  return `${value >= 0 ? "+" : ""}${rounded}${suffix}`;
}

function nextSimulationSample() {
  const tick = simulationState.tick + 1;
  const cycleTick = (tick - 1) % scenarioStages.at(-1).end + 1;
  const stageIndex = scenarioStages.findIndex((stage) => cycleTick <= stage.end);
  const stage = scenarioStages[stageIndex];
  const wave = Math.sin(tick * 0.58) * 0.035;
  const jitter = (Math.random() - 0.5) * 0.025;
  const loadFactor = clamp(stage.load + wave + jitter, 0.32, 0.92);
  const cpu = clamp(Math.round(loadFactor * 100 + Math.sin(tick * 0.9) * 3), 28, 96);
  const gpu = clamp(Math.round(cpu * 0.82 + 10 + Math.sin(tick * 0.43) * 4), 34, 98);
  const thermalTarget = 34 + cpu * 0.37 + gpu * 0.18 + (stage.level === "warning" ? 5 : 0);
  const thermal = clamp(Math.round(simulationState.thermal + (thermalTarget - simulationState.thermal) * 0.3), 45, 91);
  const latency = Number(clamp(5.7 + Math.max(0, cpu - 48) * 0.085 + Math.max(0, gpu - 62) * 0.035 + (stage.level === "warning" ? 1.8 : 0) + Math.random() * 0.5, 5.8, 18.5).toFixed(1));
  const memory = clamp(Math.round(48 + gpu * 0.27), 55, 82);
  const io = clamp(Math.round(16 + cpu * 0.3 + Math.sin(tick * 0.7) * 5), 18, 57);
  const queueDepth = clamp(Math.round(5 + latency * 1.35 + (stage.level === "warning" ? 8 : 0)), 10, 42);
  const threadCount = 18 + Math.round(loadFactor * 12);
  const power = Math.round(31 + cpu * 0.31 + gpu * 0.38);
  const fps = clamp(Math.round(1000 / latency), 48, 144);
  const p99 = Number((latency * 1.36).toFixed(1));
  const score = clamp(Math.round(106 - cpu * 0.1 - gpu * 0.07 - latency * 0.75 - (stage.level === "warning" ? 7 : 0)), 58, 98);
  const memoryBanks = {
    heap: clamp(Math.round(memory * 0.96), 48, 88),
    vram: clamp(Math.round(gpu * 0.94), 52, 94),
    cache: clamp(Math.round(72 + loadFactor * 25), 76, 97),
  };

  return {
    ...stage,
    tick,
    stageIndex,
    stageChanged: stageIndex !== simulationState.stageIndex,
    loadFactor,
    cpu,
    gpu,
    thermal,
    latency,
    memory,
    io,
    queueDepth,
    threadCount,
    power,
    fps,
    p99,
    score,
    memoryBanks,
    cpuTrend: cpu - simulationState.cpu,
    gpuTrend: gpu - simulationState.gpu,
    latencyTrend: Number((latency - simulationState.latency).toFixed(1)),
    rx: (2.4 + loadFactor * 5.6).toFixed(1),
    tx: (1.1 + loadFactor * 3.1).toFixed(1),
    jitter: (0.3 + latency * 0.055).toFixed(1),
  };
}

function renderEventMarkers(currentTick) {
  const markers = document.querySelector("#chart-event-markers");
  markers.replaceChildren();
  scenarioEvents.filter((event) => currentTick - event.tick <= 19).forEach((event) => {
    const age = Math.min(19, currentTick - event.tick);
    const x = 320 - age * (320 / 19);
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.dataset.level = event.level;
    line.setAttribute("x1", x.toFixed(1));
    line.setAttribute("x2", x.toFixed(1));
    line.setAttribute("y1", "0");
    line.setAttribute("y2", "90");
    markers.append(line);
  });
}

function appendScenarioEvent(sample) {
  scenarioEvents.unshift({ tick: sample.tick, level: sample.level, code: sample.code, message: sample.message, timestamp: new Date() });
  scenarioEvents.splice(3);
  const eventLog = document.querySelector("#event-log");
  eventLog.replaceChildren();
  scenarioEvents.forEach((event) => {
    const item = document.createElement("li");
    const time = document.createElement("time");
    const code = document.createElement("span");
    const message = document.createElement("strong");
    item.dataset.level = event.level;
    time.dateTime = event.timestamp.toISOString();
    time.textContent = event.timestamp.toLocaleTimeString("en-GB", { hour12: false });
    code.textContent = event.code;
    message.textContent = event.message;
    item.append(time, code, message);
    eventLog.append(item);
  });
}

function renderScenarioState(sample) {
  const incident = document.querySelector("#incident-strip");
  const now = new Date();
  incident.dataset.simulationTick = sample.tick;
  incident.dataset.lifecycleState = sample.state;
  incident.dataset.incidentLevel = sample.level;
  document.body.dataset.lifecycleState = sample.state;
  document.querySelector("#incident-level").textContent = sample.level.toUpperCase();
  document.querySelector("#lifecycle-state").textContent = sample.state;
  document.querySelector("#incident-message").textContent = sample.message;
  document.querySelector("#cpu-trend").textContent = signed(sample.cpuTrend, "%");
  document.querySelector("#gpu-trend").textContent = signed(sample.gpuTrend, "%");
  document.querySelector("#latency-trend").textContent = signed(sample.latencyTrend, "ms");
  document.querySelector("#incident-time").textContent = now.toLocaleTimeString("en-GB", { hour12: false });
  document.querySelector("#incident-time").dateTime = now.toISOString();
  const systemState = document.querySelector("#system-state");
  systemState.dataset.level = sample.level;
  systemState.querySelector("output").textContent = sample.state;
  if (sample.stageChanged) appendScenarioEvent(sample);
  renderEventMarkers(sample.tick);
}

function updateTelemetry() {
  const sample = nextSimulationSample();
  simulationState = sample;
  renderScenarioState(sample);

  document.querySelector("#cpu-value").textContent = sample.cpu;
  document.querySelector("#thermal-value").textContent = sample.thermal;
  document.querySelector("#latency-value").textContent = sample.latency.toFixed(1);
  setGauge("cpu-gauge", sample.cpu, sample.cpu);
  setGauge("thermal-gauge", sample.thermal, sample.thermal);
  setGauge("latency-gauge", Math.round(sample.latency * 5), sample.latency);
  ["memory", "io", "gpu"].forEach((name) => {
    document.querySelector(`#${name}-value`).textContent = `${sample[name]}%`;
    document.querySelector(`#${name}-meter`).style.setProperty("--value", `${sample[name]}%`);
  });
  document.querySelector("#performance-score").textContent = sample.score;
  document.querySelector("#performance-status").textContent = `PERF ${sample.score}`;
  document.querySelector("#frame-time").textContent = `${sample.latency.toFixed(1)}ms`;
  document.querySelector("#queue-depth").textContent = sample.queueDepth;
  document.querySelector("#thread-count").textContent = sample.threadCount;
  document.querySelector("#fps-value").textContent = sample.fps;
  document.querySelector("#power-value").textContent = `${sample.power}W`;
  document.querySelector("#p99-value").textContent = `${sample.p99.toFixed(1)}ms`;
  document.querySelector("#link-rx").textContent = sample.rx;
  document.querySelector("#link-tx").textContent = sample.tx;
  document.querySelector("#link-jitter").textContent = sample.jitter;

  Object.entries(sample.memoryBanks).forEach(([name, usage]) => {
    document.querySelector(`#${name}-bank`).style.setProperty("--bank", `${usage}%`);
  });
  document.querySelector("#heap-bank-value").textContent = `${(sample.memoryBanks.heap * 0.128).toFixed(1)}G`;
  document.querySelector("#vram-bank-value").textContent = `${(sample.memoryBanks.vram * 0.16).toFixed(1)}G`;
  document.querySelector("#cache-bank-value").textContent = `${sample.memoryBanks.cache}%`;
  memoryRevision += 1;
  document.querySelector("#memory-banks").dataset.revision = memoryRevision;
  updatePerformanceChart(sample.cpu, sample.gpu);
  renderProcessSnapshot();
}

function renderHexGrid() {
  const grid = document.querySelector("#hex-grid");
  makeHexCells().forEach((value, index) => {
    const cell = document.createElement("span");
    cell.textContent = value;
    if (index % 11 === 0) cell.className = "is-hot";
    grid.append(cell);
  });
}

document.querySelector("#source-cycle").textContent = `${sourceLineCount}-LINE LOOP`;
const sourceConfig = streamConfig.find((config) => config.name === "source");
document.querySelector("#output-rate").textContent = `${(1000 / sourceConfig.delay).toFixed(1)} L/S`;

motionToggle.addEventListener("click", () => setPaused(!isPaused));
document.querySelector("#help-toggle").addEventListener("click", () => setHelpOpen(true));
document.querySelector("#help-close").addEventListener("click", () => setHelpOpen(false));
helpDialog.addEventListener("close", () => document.querySelector("#help-toggle").focus());
document.querySelectorAll("[data-feed-speed]").forEach((button) => {
  button.addEventListener("click", () => setFeedSpeed(Number(button.dataset.feedSpeed)));
});
document.querySelectorAll("[data-mobile-panel]").forEach((button) => {
  button.addEventListener("click", () => setActivePanel(button.dataset.mobilePanel));
});
document.querySelectorAll("[data-focus-panel]").forEach((button) => {
  button.addEventListener("click", () => togglePanelFocus(button.dataset.focusPanel));
});
document.querySelector('[data-stream="activity"]').addEventListener("click", (event) => {
  const row = event.target.closest(".process-row");
  if (!row) return;
  selectProcess({
    name: row.dataset.name,
    pid: Number(row.dataset.pid),
    state: row.dataset.state,
    cpu: Number(row.dataset.cpu),
    memory: row.dataset.memory,
  });
});
document.querySelector("#process-filter").addEventListener("input", (event) => {
  processFilter = event.target.value.trim().toLowerCase();
  renderProcessSnapshot();
});

const chartFrame = document.querySelector("#performance-chart-frame");
chartFrame.addEventListener("pointermove", (event) => {
  const bounds = chartFrame.getBoundingClientRect();
  const ratio = clamp((event.clientX - bounds.left) / bounds.width, 0, 1);
  updateChartInspection(ratio * (performanceHistory.cpu.length - 1));
});
chartFrame.addEventListener("pointerleave", hideChartInspection);
chartFrame.addEventListener("focus", () => updateChartInspection(performanceHistory.cpu.length - 1));
chartFrame.addEventListener("blur", hideChartInspection);
chartFrame.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    updateChartInspection((chartInspectionIndex ?? performanceHistory.cpu.length - 1) - 1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    updateChartInspection((chartInspectionIndex ?? performanceHistory.cpu.length - 2) + 1);
  } else if (event.key === "Escape") {
    event.stopPropagation();
    hideChartInspection();
    chartFrame.blur();
  }
});

document.addEventListener("keydown", (event) => {
  const isEditable = event.target.matches("input, textarea, select, button, [contenteditable='true']");
  if (event.key === "?" && !isEditable) {
    event.preventDefault();
    setHelpOpen(true);
    return;
  }
  if (event.key === "Escape" && helpDialog.open) return;
  if (event.key === "Escape" && focusedPanel) {
    togglePanelFocus(focusedPanel);
    return;
  }
  if (!isEditable && /^[1-5]$/.test(event.key)) {
    const panelName = ["activity", "source", "system", "training", "telemetry"][Number(event.key) - 1];
    setActivePanel(panelName);
    if (window.matchMedia("(min-width: 701px)").matches) togglePanelFocus(panelName);
    return;
  }
  if (event.code === "Space" && !isEditable) {
    event.preventDefault();
    setPaused(!isPaused);
  }
});
reducedMotion.addEventListener("change", (event) => setPaused(event.matches));
document.addEventListener("visibilitychange", () => {
  renderMotionState();
  startStreams();
});

fillStreams();
renderHexGrid();
updateTaskRunner();
renderMotionState();
startStreams();
updateClock();
updateTelemetry();
window.setInterval(updateClock, 1000);
