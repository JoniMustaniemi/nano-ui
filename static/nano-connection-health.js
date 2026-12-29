const BLOCKING_HEALTH_CHECK_NAMES = new Set(["database", "python_packages"]);

const CONNECTION_UNREACHABLE_HINT = "On the Pi: journalctl -u nano-core -n 30";

class ConnectionHealthError extends Error {
  constructor(kind, message, payload = null) {
    super(message);
    this.name = "ConnectionHealthError";
    this.kind = kind;
    this.payload = payload;
  }
}

function isConnectionHealthError(error) {
  return error instanceof ConnectionHealthError || error?.name === "ConnectionHealthError";
}

function firstSentence(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed) {
    return "";
  }
  const match = trimmed.match(/^[^.\n]+[.]?/);
  return (match ? match[0] : trimmed).trim();
}

function formatHealthCheckDetail(check) {
  const detail = firstSentence(check?.detail) || String(check?.name || "check").trim();
  return detail.replace(/^Missing Python package:\s*/i, "Missing ")
    .replace(/\s*On the Pi run:.*$/i, "")
    .trim();
}

function formatFailedHealthChecks(checks, { names = null } = {}) {
  const allow = names instanceof Set ? names : null;
  const failed = (Array.isArray(checks) ? checks : []).filter((check) => {
    if (!check || check.ok !== false) {
      return false;
    }
    if (!allow) {
      return true;
    }
    return allow.has(String(check.name || ""));
  });
  if (!failed.length) {
    return "";
  }
  return failed.map(formatHealthCheckDetail).join(" · ");
}

function getBlockingHealthFailures(checks) {
  return (Array.isArray(checks) ? checks : []).filter(
    (check) => check && check.ok === false && BLOCKING_HEALTH_CHECK_NAMES.has(String(check.name || "")),
  );
}

function getNonBlockingHealthWarnings(checks) {
  return (Array.isArray(checks) ? checks : []).filter(
    (check) =>
      check &&
      check.ok === false &&
      !BLOCKING_HEALTH_CHECK_NAMES.has(String(check.name || "")),
  );
}

function describeConnectionReachabilityError(error) {
  const message = String(error?.message || "").trim();
  if (message.includes("Wrong API key")) {
    return "API key rejected.";
  }
  if (/timed out|did not answer in time/i.test(message)) {
    return "Pi API timed out.";
  }
  if (message.startsWith("Health check failed")) {
    return message.replace(/Health check failed \(\d+\)\./, "Health check failed.");
  }
  if (message && !/could not reach/i.test(message)) {
    return firstSentence(message) || "Pi not responding.";
  }
  return "Pi not responding.";
}

function connectionReachabilityHintLine() {
  return CONNECTION_UNREACHABLE_HINT;
}

function compactConnectionMessage(message, options = {}) {
  const maxLines = typeof options.maxLines === "number" ? options.maxLines : 1;
  const lines = String(message || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => firstSentence(line))
    .filter(Boolean);
  if (!lines.length) {
    return "";
  }
  const unique = [...new Set(lines)];
  if (maxLines <= 1) {
    const joined = unique.join(" · ");
    return joined.length > 96 ? `${joined.slice(0, 93)}…` : joined;
  }
  return unique.slice(0, maxLines).join(" · ");
}

function buildHealthStatusDetail(payload) {
  const app = payload?.app ? String(payload.app) : "Nano Core";
  const status = payload?.status ? String(payload.status) : "ok";
  const warnings = formatFailedHealthChecks(getNonBlockingHealthWarnings(payload?.checks));
  if (warnings) {
    return `${app} (${status}). ${warnings}`;
  }
  return `${app} (${status}).`;
}

window.ConnectionHealthError = ConnectionHealthError;
window.isConnectionHealthError = isConnectionHealthError;
window.formatFailedHealthChecks = formatFailedHealthChecks;
window.getBlockingHealthFailures = getBlockingHealthFailures;
window.getNonBlockingHealthWarnings = getNonBlockingHealthWarnings;
window.describeConnectionReachabilityError = describeConnectionReachabilityError;
window.connectionReachabilityHintLine = connectionReachabilityHintLine;
window.compactConnectionMessage = compactConnectionMessage;
window.buildHealthStatusDetail = buildHealthStatusDetail;
window.CONNECTION_UNREACHABLE_HINT = CONNECTION_UNREACHABLE_HINT;
window.BLOCKING_HEALTH_CHECK_NAMES = BLOCKING_HEALTH_CHECK_NAMES;