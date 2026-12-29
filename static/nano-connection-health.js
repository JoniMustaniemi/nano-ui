const BLOCKING_HEALTH_CHECK_NAMES = new Set(["database", "python_packages"]);

const CONNECTION_UNREACHABLE_HINT =
  "The Pi API is not responding.\n" +
  "On the Pi, check logs: sudo journalctl -u nano-core -n 30 --no-pager\n" +
  "After an update: cd /home/nano/nano-core && .venv/bin/pip install -e .\n" +
  "Then: sudo systemctl restart nano-core";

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

function formatHealthCheckDetail(check) {
  const name = String(check?.name || "check").trim();
  const detail = String(check?.detail || "Check failed.").trim();
  return `${name}: ${detail}`;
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
  return failed.map(formatHealthCheckDetail).join("\n");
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
    return message;
  }
  if (message && !message.includes("Could not reach the API")) {
    return `${message}\n\n${CONNECTION_UNREACHABLE_HINT}`;
  }
  return `The Pi API is not responding.\n\n${CONNECTION_UNREACHABLE_HINT}`;
}

function buildHealthStatusDetail(payload) {
  const app = payload?.app ? String(payload.app) : "Nano Core";
  const status = payload?.status ? String(payload.status) : "ok";
  const warnings = formatFailedHealthChecks(getNonBlockingHealthWarnings(payload?.checks));
  if (warnings) {
    return `Reachable — ${app} (${status}).\n${warnings}`;
  }
  return `Reachable — ${app} (${status}).`;
}

window.ConnectionHealthError = ConnectionHealthError;
window.isConnectionHealthError = isConnectionHealthError;
window.formatFailedHealthChecks = formatFailedHealthChecks;
window.getBlockingHealthFailures = getBlockingHealthFailures;
window.getNonBlockingHealthWarnings = getNonBlockingHealthWarnings;
window.describeConnectionReachabilityError = describeConnectionReachabilityError;
window.buildHealthStatusDetail = buildHealthStatusDetail;
window.CONNECTION_UNREACHABLE_HINT = CONNECTION_UNREACHABLE_HINT;
window.BLOCKING_HEALTH_CHECK_NAMES = BLOCKING_HEALTH_CHECK_NAMES;