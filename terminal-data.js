const processes = [
  { name: "python.train", pid: 4218, cpu: 86, memory: 18.7 },
  { name: "tensor.worker", pid: 4271, cpu: 72, memory: 13.4 },
  { name: "chrome.gpu", pid: 1834, cpu: 48, memory: 8.6 },
  { name: "code-indexer", pid: 3092, cpu: 36, memory: 5.1 },
  { name: "rust-analyzer", pid: 5176, cpu: 29, memory: 4.7 },
  { name: "node.render", pid: 2944, cpu: 24, memory: 3.8 },
  { name: "kernel.watch", pid: 1267, cpu: 17, memory: 1.9 },
  { name: "docker.proxy", pid: 2206, cpu: 12, memory: 1.4 },
  { name: "telemetryd", pid: 988, cpu: 7, memory: 0.8 },
  { name: "ssh-agent", pid: 742, cpu: 2, memory: 0.2 },
];

const sourceLines = [
  ["dim", "pub async fn decode_frame(mut socket: SecureStream) -> Result<Frame> {"],
  ["plain", "    let header = socket.read_exact(HEADER_BYTES).await?;"],
  ["accent", "    verify_signature(&header, &session.public_key)?;"],
  ["plain", "    let vector = Vector::from_be_bytes(header[4..20]);"],
  ["dim", "    match vector.protocol() {"],
  ["warn", "        Protocol::Unknown(id) => trace!(\"masked protocol: {id}\"),"],
  ["plain", "        Protocol::Relay => relay::forward(vector).await?,"],
  ["accent", "        Protocol::Mesh => topology.merge(vector.nodes()),"],
  ["dim", "    }"],
  ["plain", "    telemetry::emit(FrameEvent::Accepted { vector });"],
  ["plain", "    Ok(Frame::new(header, vector.payload()))"],
  ["dim", "}"],
  ["plain", ""],
  ["dim", "#[instrument(skip_all, level = \"trace\")]"],
  ["plain", "fn rotate_keyring(epoch: u64, entropy: &[u8]) -> Keyring {"],
  ["accent", "    Keyring::derive(epoch, entropy).seal()"],
  ["dim", "}"],
  ["dim", "// ── secure channel negotiation ─────────────────────────────"],
  ["accent", "const WINDOW: Duration = Duration::from_millis(240);"],
  ["plain", "static SESSION_EPOCH: AtomicU64 = AtomicU64::new(0);"],
  ["dim", "// handshake: derive a short-lived transport key"],
  ["plain", "async fn negotiate(peer: &Peer, entropy: &[u8]) -> Result<Channel> {"],
  ["plain", "    let nonce = peer.challenge().await?;"],
  ["plain", "    let salt = blake3::hash(&nonce);"],
  ["accent", "    let key = session::derive(entropy, salt.as_bytes())?;"],
  ["warn", "    if key.expires_within(WINDOW) {"],
  ["warn", "        return Err(Error::StaleEpoch);"],
  ["dim", "    }"],
  ["plain", "    Channel::builder(peer.id())"],
  ["plain", "        .cipher(Cipher::ChaCha20Poly1305)"],
  ["accent", "        .seal(key)"],
  ["dim", "}"],
  ["dim", "// ── packet routing table ──────────────────────────────────"],
  ["plain", "async fn route_packet(frame: Frame, mesh: &Mesh) -> Result<Ack> {"],
  ["plain", "    match mesh.resolve(frame.destination()) {"],
  ["plain", "        Route::Direct(node) => node.send(frame).await,"],
  ["accent", "        Route::Mesh(path) => {"],
  ["plain", "            if path.hops() > MAX_HOPS {"],
  ["warn", "                quarantine::hold(frame.fingerprint());"],
  ["dim", "            }"],
  ["plain", "            topology::relay(path, frame).await"],
  ["dim", "        }"],
  ["dim", "        Route::Blackhole => Ok(Ack::Dropped),"],
  ["warn", "        Route::Unknown => Err(Error::UnresolvedVector),"],
  ["dim", "    }?;"],
  ["accent", "    Ok(Ack::Accepted)"],
  ["dim", "}"],
  ["dim", "// ── incremental decoder state ─────────────────────────────"],
  ["plain", "impl DecoderState {"],
  ["plain", "    fn with_capacity(capacity: usize) -> Self {"],
  ["plain", "        Self { buffer: Vec::with_capacity(capacity), cursor: 0 }"],
  ["dim", "    }"],
  ["plain", "    fn absorb(&mut self, fragment: &[u8]) -> DecodeState {"],
  ["plain", "        self.buffer.extend_from_slice(fragment);"],
  ["plain", "        self.cursor += fragment.len();"],
  ["accent", "        if self.cursor >= FRAME_BOUNDARY {"],
  ["accent", "            self.flush_frame()"],
  ["plain", "        } else { DecodeState::Pending }"],
  ["dim", "    }"],
  ["dim", "}"],
  ["dim", "// ── topology synchronization ──────────────────────────────"],
  ["plain", "async fn sync_topology(bus: &EventBus) -> Result<Snapshot> {"],
  ["plain", "    let current = topology::snapshot();"],
  ["plain", "    let remote = bus.request::<Snapshot>(\"mesh.snapshot\").await?;"],
  ["plain", "    for delta in current.diff(&remote) {"],
  ["warn", "        if delta.confidence() < CONFIDENCE_FLOOR {"],
  ["warn", "            continue;"],
  ["dim", "        }"],
  ["accent", "        topology::apply(delta.clone())?;"],
  ["plain", "        telemetry::emit(TopologyEvent::Applied(delta.id()));"],
  ["dim", "    }"],
  ["plain", "    let merged = topology::snapshot();"],
  ["accent", "    Ok(merged)"],
  ["dim", "}"],
  ["dim", "// ── decoder integrity probe ───────────────────────────────"],
  ["dim", "#[tokio::test]"],
  ["plain", "async fn rejects_frames_outside_the_active_epoch() {"],
  ["plain", "    let pair = fixtures::sealed_channel();"],
  ["plain", "    let frame = fixtures::frame_with_epoch(pair.epoch() - 1);"],
  ["plain", "    let decoded = decode_frame(pair.stream(frame)).await;"],
  ["accent", "    assert_eq!(decoded.unwrap_err(), Error::StaleEpoch);"],
  ["plain", "    assert!(pair.audit_log().contains(\"epoch/rejected\"));"],
  ["dim", "}"],
  ["dim", "// ── end buffer 07A / cycle resumes at decoder entry ─────"],
];

export const sourceLineCount = sourceLines.length;

let sourceIndex = 0;
let sequence = 142;
let trainingEpoch = 34;
let trainingStep = 8160;

function hex(length = 4) {
  return Math.floor(Math.random() * (16 ** length)).toString(16).toUpperCase().padStart(length, "0");
}

export function nextProcessSnapshot(loadFactor = 0.5) {
  return processes.map((process, index) => {
    const baseline = process.baseline ?? process.cpu;
    const target = baseline * (0.55 + loadFactor * 0.9);
    const change = Math.floor(Math.random() * 7) - 3;
    process.baseline = baseline;
    process.cpu = Math.max(0, Math.min(99, Math.round(process.cpu + (target - process.cpu) * 0.35 + change)));
    process.memory = Math.max(0.1, Math.min(24, process.memory + (Math.random() - 0.5) * 0.8));
    return {
      kind: "process",
      tone: process.cpu >= 85 ? "hot" : process.cpu >= 60 ? "warn" : process.cpu < 20 ? "cool" : "plain",
      name: process.name,
      state: process.cpu >= 55 ? "RUN" : index % 3 === 0 ? "WAIT" : "SLEEP",
      pid: process.pid,
      cpu: process.cpu,
      memory: process.memory.toFixed(1),
    };
  }).sort((left, right) => right.cpu - left.cpu);
}

export function nextSource() {
  const [tone, text] = sourceLines[sourceIndex % sourceLines.length];
  const lineNumber = sequence;
  const line = String(lineNumber).padStart(3, "0");
  sourceIndex += 1;
  sequence += 1;
  return { tone, text: `${line}  ${text}`, lineNumber, column: text.length + 1 };
}

export function nextTraining(loadFactor = 0.5) {
  const total = 120;
  trainingEpoch = trainingEpoch >= total ? 1 : trainingEpoch + 1;
  trainingStep += 480;
  const loss = Math.max(0.038, 1.28 * Math.exp(-trainingEpoch / 24) + Math.random() * 0.028);
  const accuracy = Math.min(99.2, 61 + 38 * (1 - Math.exp(-trainingEpoch / 28)) + Math.random() * 0.45);
  const learningRate = 0.00021 * Math.max(0.18, 1 - trainingEpoch / (total * 1.15));
  const duration = Math.round(940 - loadFactor * 190 + Math.random() * 90);
  const etaSeconds = (total - trainingEpoch) * (68 + Math.floor(Math.random() * 14));
  const etaHours = Math.floor(etaSeconds / 3600);
  const etaMinutes = Math.floor(etaSeconds % 3600 / 60);
  const etaRemainder = etaSeconds % 60;
  return {
    kind: "training",
    tone: accuracy >= 94 ? "accent" : loss >= 0.32 ? "warn" : "cool",
    epoch: trainingEpoch,
    total,
    step: trainingStep,
    loss: loss.toFixed(4),
    accuracy: accuracy.toFixed(2),
    learningRate: learningRate.toExponential(1),
    duration,
    throughput: (9.8 + loadFactor * 4.2 + Math.random() * 0.6).toFixed(1),
    vram: (10.8 + loadFactor * 2.4 + Math.random() * 0.3).toFixed(1),
    eta: `${String(etaHours).padStart(2, "0")}:${String(etaMinutes).padStart(2, "0")}:${String(etaRemainder).padStart(2, "0")}`,
  };
}

export function nextTelemetry() {
  return {
    tone: Math.random() > 0.78 ? "accent" : "dim",
    text: `0x${hex(4)}  ${hex(8)}  ${hex(8)}`,
  };
}

export function makeHexCells(count = 48) {
  return Array.from({ length: count }, () => hex(2));
}
