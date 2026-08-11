import { makeHexCells, nextProcessSnapshot, nextSource, nextTelemetry, nextTraining, sourceLineCount } from "./terminal-data.js";

const streamConfig = [
  { name: "source", factory: nextSource, delay: 170, initial: 72, limit: 72 },
  { name: "training", factory: nextTraining, delay: 780, initial: 7, limit: 18 },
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
const motionToggle = document.querySelector("#motion-toggle");
const feedStatus = document.querySelector("#feed-status");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let isPaused = reducedMotion.matches;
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

function renderProcessRow(line, entry) {
  line.classList.add("process-row");
  line.dataset.cpu = entry.cpu;
  line.style.setProperty("--cpu", `${entry.cpu}%`);
  line.setAttribute("aria-label", `${entry.name}, PID ${entry.pid}, ${entry.state}, CPU ${entry.cpu} percent, memory ${entry.memory} percent`);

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
  const snapshot = nextProcessSnapshot();
  const fragment = document.createDocumentFragment();
  snapshot.forEach((entry) => {
    const line = document.createElement("div");
    line.className = `code-line code-line--${entry.tone}`;
    renderProcessRow(line, entry);
    fragment.append(line);
  });
  container.replaceChildren(fragment);

  processRefreshCount += 1;
  const processCpu = snapshot.reduce((total, process) => total + process.cpu, 0);
  const cpuTotal = Math.min(99, Math.round(processCpu / 4.2));
  const memoryTotal = Math.min(99, Math.round(snapshot.reduce((total, process) => total + Number(process.memory), 0) * 1.35));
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
  if (isPaused) return;

  intervals.push(window.setInterval(renderProcessSnapshot, 900));
  intervals.push(window.setInterval(updateTaskRunner, 240));

  streamConfig.forEach((config) => {
    const container = document.querySelector(`[data-stream="${config.name}"]`);
    const timer = window.setInterval(() => {
      appendStreamLine(container, config.factory(), config.limit);
    }, config.delay);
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
  motionToggle.setAttribute("aria-pressed", String(isPaused));
  motionToggle.textContent = isPaused ? "[ RESUME FEED ]" : "[ PAUSE FEED ]";
  feedStatus.textContent = isPaused ? "○ FEED PAUSED" : "● FEED ACTIVE";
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
}

function updateTelemetry() {
  const cpu = 35 + Math.floor(Math.random() * 34);
  const gpu = 38 + Math.floor(Math.random() * 31);
  const thermal = 52 + Math.floor(Math.random() * 18);
  const latency = Number((6.2 + Math.random() * 5.8).toFixed(1));
  const values = {
    memory: 58 + Math.floor(Math.random() * 17),
    io: 24 + Math.floor(Math.random() * 26),
    gpu,
  };

  document.querySelector("#cpu-value").textContent = cpu;
  document.querySelector("#thermal-value").textContent = thermal;
  document.querySelector("#latency-value").textContent = latency.toFixed(1);
  setGauge("cpu-gauge", cpu, cpu);
  setGauge("thermal-gauge", thermal, thermal);
  setGauge("latency-gauge", Math.round(latency * 5), latency);
  ["memory", "io", "gpu"].forEach((name) => {
    document.querySelector(`#${name}-value`).textContent = `${values[name]}%`;
    document.querySelector(`#${name}-meter`).style.setProperty("--value", `${values[name]}%`);
  });
  const score = Math.max(72, Math.round(100 - cpu * 0.12 - gpu * 0.08 - latency * 0.5));
  document.querySelector("#performance-score").textContent = score;
  document.querySelector("#performance-status").textContent = `PERF ${score}`;
  document.querySelector("#frame-time").textContent = `${latency.toFixed(1)}ms`;
  document.querySelector("#queue-depth").textContent = 12 + Math.floor(Math.random() * 17);
  document.querySelector("#thread-count").textContent = 20 + Math.floor(Math.random() * 9);
  document.querySelector("#fps-value").textContent = Math.round(1000 / latency);
  document.querySelector("#power-value").textContent = `${Math.round(58 + cpu * 0.28 + gpu * 0.35)}W`;
  document.querySelector("#p99-value").textContent = `${(latency * 1.36).toFixed(1)}ms`;
  document.querySelector("#link-rx").textContent = (3.6 + Math.random() * 2.8).toFixed(1);
  document.querySelector("#link-tx").textContent = (1.4 + Math.random() * 1.9).toFixed(1);
  document.querySelector("#link-jitter").textContent = (0.4 + Math.random() * 0.8).toFixed(1);

  const memoryBanks = {
    heap: 54 + Math.floor(Math.random() * 25),
    vram: 62 + Math.floor(Math.random() * 24),
    cache: 75 + Math.floor(Math.random() * 21),
  };
  Object.entries(memoryBanks).forEach(([name, usage]) => {
    document.querySelector(`#${name}-bank`).style.setProperty("--bank", `${usage}%`);
  });
  document.querySelector("#heap-bank-value").textContent = `${(memoryBanks.heap * 0.128).toFixed(1)}G`;
  document.querySelector("#vram-bank-value").textContent = `${(memoryBanks.vram * 0.16).toFixed(1)}G`;
  document.querySelector("#cache-bank-value").textContent = `${memoryBanks.cache}%`;
  memoryRevision += 1;
  document.querySelector("#memory-banks").dataset.revision = memoryRevision;
  updatePerformanceChart(cpu, gpu);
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
document.addEventListener("keydown", (event) => {
  if (event.code === "Space" && event.target === document.body) {
    event.preventDefault();
    setPaused(!isPaused);
  }
});
reducedMotion.addEventListener("change", (event) => setPaused(event.matches));

fillStreams();
renderHexGrid();
updateTaskRunner();
renderMotionState();
startStreams();
updateClock();
updateTelemetry();
window.setInterval(updateClock, 1000);
window.setInterval(() => {
  if (!isPaused) updateTelemetry();
}, 1300);
