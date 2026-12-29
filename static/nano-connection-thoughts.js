const CONNECTION_THOUGHT_STAGGER_MS = 880;
const CONNECTION_THOUGHT_LIFETIME_MS = 5200;
const CONNECTION_THOUGHT_MAX_LINES = 6;
const CONNECTION_THOUGHT_RECENT_MAX = 24;

const connectionThoughtRecentKeys = new Set();
const connectionThoughtRecentQueue = [];

function connectionThoughtsReducedMotion() {
  if (typeof shouldReduceHeavyMotion === "function") {
    return shouldReduceHeavyMotion();
  }
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function rememberThoughtKey(key) {
  const normalized = String(key || "").trim();
  if (!normalized || connectionThoughtRecentKeys.has(normalized)) {
    return false;
  }
  connectionThoughtRecentKeys.add(normalized);
  connectionThoughtRecentQueue.push(normalized);
  while (connectionThoughtRecentQueue.length > CONNECTION_THOUGHT_RECENT_MAX) {
    const expired = connectionThoughtRecentQueue.shift();
    if (expired) {
      connectionThoughtRecentKeys.delete(expired);
    }
  }
  return true;
}

function resetConnectionThoughtMemory() {
  connectionThoughtRecentKeys.clear();
  connectionThoughtRecentQueue.length = 0;
}

function parseConnectionThoughtLines(message, maxLines = CONNECTION_THOUGHT_MAX_LINES) {
  const lines = String(message || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) {
    return [];
  }
  return lines.slice(0, maxLines);
}

function summarizeConnectionDetail(message) {
  const lines = parseConnectionThoughtLines(message, 12);
  if (!lines.length) {
    return "";
  }
  if (lines.length === 1) {
    return lines[0];
  }
  const first = lines[0];
  if (first.length > 96) {
    return `${first.slice(0, 93)}…`;
  }
  return `${first} (+${lines.length - 1} more)`;
}

function clearConnectionThoughts(host) {
  if (!host) {
    return;
  }
  host.replaceChildren();
  host.classList.remove("connection-thought-stage--active", "connection-thought-stage--pulse");
}

function appendConnectionThought(host, text, variant = "error", options = {}) {
  if (!host || !text) {
    return;
  }
  const dedupeKey = options.dedupeKey || `${variant}:${text}`;
  if (options.dedupe !== false && !rememberThoughtKey(dedupeKey)) {
    return;
  }

  const thought = document.createElement("p");
  thought.className = `connection-thought connection-thought--${variant}`;
  if (options.probe === true) {
    thought.classList.add("connection-thought--probe");
  }
  thought.textContent = text;
  const drift = (Math.random() - 0.5) * 16;
  const lift = 36 + Math.random() * 18;
  thought.style.setProperty("--thought-drift", `${drift.toFixed(1)}px`);
  thought.style.setProperty("--thought-lift", `-${lift.toFixed(0)}px`);
  host.appendChild(thought);
  host.classList.add("connection-thought-stage--active", "connection-thought-stage--pulse");

  window.setTimeout(() => {
    thought.classList.add("is-leaving");
  }, CONNECTION_THOUGHT_LIFETIME_MS - 520);

  window.setTimeout(() => {
    thought.remove();
    if (!host.childElementCount) {
      host.classList.remove("connection-thought-stage--active", "connection-thought-stage--pulse");
    }
  }, CONNECTION_THOUGHT_LIFETIME_MS);
}

function pushConnectionThought(host, text, variant = "error", options = {}) {
  appendConnectionThought(host, text, variant, { ...options, dedupe: true });
}

function showConnectionThoughts(host, message, options = {}) {
  if (options.replace !== false) {
    clearConnectionThoughts(host);
  }
  const variant = options.variant === "warn" || options.variant === "info" ? options.variant : "error";
  const lines = parseConnectionThoughtLines(message, options.maxLines || CONNECTION_THOUGHT_MAX_LINES);
  if (!lines.length) {
    return;
  }

  if (connectionThoughtsReducedMotion()) {
    const thought = document.createElement("p");
    thought.className = `connection-thought connection-thought--${variant} connection-thought--static`;
    thought.textContent = lines.join(" · ");
    host.appendChild(thought);
    host.classList.add("connection-thought-stage--active");
    return;
  }

  lines.forEach((line, index) => {
    window.setTimeout(() => {
      appendConnectionThought(host, line, variant, { dedupe: false });
    }, index * CONNECTION_THOUGHT_STAGGER_MS);
  });
}

function pickProbeThoughtLine(message, attempt) {
  const lines = parseConnectionThoughtLines(message, 10);
  if (!lines.length) {
    return attempt <= 1 ? "No answer from the Pi yet." : "Still probing the Pi…";
  }
  if (attempt <= 1) {
    return lines[0];
  }
  const index = Math.min(attempt - 1, lines.length - 1);
  return lines[index];
}

function surfaceOverlayProbeThought(message, attempt, variant = "error") {
  const overlay = document.getElementById("nano-connection-overlay");
  const host = overlay?.querySelector("#nano-connection-thoughts");
  if (!host || typeof pushConnectionThought !== "function") {
    return;
  }
  const line = pickProbeThoughtLine(message, attempt);
  pushConnectionThought(host, line, variant, { probe: true });
}

window.parseConnectionThoughtLines = parseConnectionThoughtLines;
window.summarizeConnectionDetail = summarizeConnectionDetail;
window.showConnectionThoughts = showConnectionThoughts;
window.clearConnectionThoughts = clearConnectionThoughts;
window.pushConnectionThought = pushConnectionThought;
window.surfaceOverlayProbeThought = surfaceOverlayProbeThought;
window.resetConnectionThoughtMemory = resetConnectionThoughtMemory;