const CONNECTION_THOUGHT_LIFETIME_MS = 3200;
const CONNECTION_THOUGHT_LIFETIME_LITE_MS = 2400;
const CONNECTION_THOUGHT_MAX_LINES = 2;

const connectionThoughtRecentKeys = new Set();
const connectionThoughtRecentQueue = [];
const CONNECTION_THOUGHT_RECENT_MAX = 16;

function connectionThoughtsReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function connectionThoughtsLiteMode() {
  return true;
}

function connectionThoughtLifetimeMs() {
  return connectionThoughtsLiteMode()
    ? CONNECTION_THOUGHT_LIFETIME_LITE_MS
    : CONNECTION_THOUGHT_LIFETIME_MS;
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
  const compact =
    typeof compactConnectionMessage === "function" ? compactConnectionMessage(message) : "";
  if (compact) {
    return compact;
  }
  const line = parseConnectionThoughtLines(message, 1)[0] || "";
  if (line.length > 88) {
    return `${line.slice(0, 85)}…`;
  }
  return line;
}

function clearConnectionThoughts(host) {
  if (!host) {
    return;
  }
  host.replaceChildren();
  host.classList.remove("connection-thought-stage--active");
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
  if (connectionThoughtsLiteMode()) {
    thought.classList.add("connection-thought--lite");
  }
  thought.textContent = text;
  host.appendChild(thought);
  host.classList.add("connection-thought-stage--active");

  if (connectionThoughtsReducedMotion()) {
    thought.classList.add("connection-thought--static");
    return;
  }

  requestAnimationFrame(() => {
    thought.classList.add("is-visible");
  });

  const lifetimeMs = connectionThoughtLifetimeMs();
  const fadeLeadMs = connectionThoughtsLiteMode() ? 280 : 380;

  window.setTimeout(() => {
    thought.classList.add("is-leaving");
  }, lifetimeMs - fadeLeadMs);

  window.setTimeout(() => {
    thought.remove();
    if (!host.childElementCount) {
      host.classList.remove("connection-thought-stage--active");
    }
  }, lifetimeMs);
}

function pushConnectionThought(host, text, variant = "error", options = {}) {
  appendConnectionThought(host, text, variant, { ...options, dedupe: true });
}

function showConnectionThoughts(host, message, options = {}) {
  if (!host) {
    return;
  }
  if (options.replace !== false) {
    clearConnectionThoughts(host);
  }
  const variant = options.variant === "warn" || options.variant === "info" ? options.variant : "error";
  const body =
    typeof compactConnectionMessage === "function"
      ? compactConnectionMessage(message, { maxLines: options.maxLines || CONNECTION_THOUGHT_MAX_LINES })
      : "";
  const lines = body
    ? [body]
    : parseConnectionThoughtLines(message, options.maxLines || CONNECTION_THOUGHT_MAX_LINES);
  if (!lines.length) {
    return;
  }

  lines.forEach((line) => {
    appendConnectionThought(host, line, variant, { dedupe: false });
  });
}

function pickProbeThoughtLine(message, attempt) {
  const short =
    typeof compactConnectionMessage === "function" ? compactConnectionMessage(message) : "";
  if (short) {
    return short;
  }
  const lines = parseConnectionThoughtLines(message, 4);
  if (!lines.length) {
    return attempt <= 1 ? "Pi not responding." : "Still waiting for the Pi…";
  }
  if (attempt <= 1) {
    return lines[0];
  }
  if (attempt % 3 === 0) {
    return `Still trying… (attempt ${attempt})`;
  }
  if (typeof connectionReachabilityHintLine === "function") {
    const hint = connectionReachabilityHintLine();
    if (hint) {
      return hint;
    }
  }
  return lines[Math.min(attempt - 1, lines.length - 1)] || "Still waiting for the Pi…";
}

function surfaceOverlayProbeThought(message, attempt, variant = "error") {
  const overlay = document.getElementById("nano-connection-overlay");
  const host = overlay?.querySelector("#nano-connection-thoughts");
  if (!host) {
    return;
  }
  const line = pickProbeThoughtLine(message, attempt);
  pushConnectionThought(host, line, variant, {
    probe: true,
    dedupe: false,
    dedupeKey: `probe:${attempt}:${line}`,
  });
}

window.parseConnectionThoughtLines = parseConnectionThoughtLines;
window.summarizeConnectionDetail = summarizeConnectionDetail;
window.showConnectionThoughts = showConnectionThoughts;
window.clearConnectionThoughts = clearConnectionThoughts;
window.pushConnectionThought = pushConnectionThought;
window.surfaceOverlayProbeThought = surfaceOverlayProbeThought;
window.resetConnectionThoughtMemory = resetConnectionThoughtMemory;