const CONNECTION_PROBE_INTERVAL_MS = 1_800;
const CONNECTION_PROBE_TIMEOUT_MS = 6_500;
const CONNECTION_PROBE_FAILS_FOR_DIAGNOSIS = 2;
const CONNECTION_RECOVERY_POLL_INTERVAL_MS = 5_000;

let connectionSettingsInitialized = false;
const connectionStatusBadge = document.getElementById("connection-status-badge");
const connectionStatusCard = document.getElementById("connection-status-card");
let connectionPollAbort = null;
let connectionCompleting = false;
let connectionProbeDiagnosed = false;
let connectionProbeSettingsOpened = false;

function refreshConnectionFields() {
  if (!connectionUrlInput || !connectionKeyInput) {
    return;
  }
  connectionUrlInput.value = getConfiguredApiUrl();
  connectionKeyInput.value = getApiKey();
}

function setConnectionStatusPresentation(state, label, detail = "") {
  if (connectionStatusCard) {
    connectionStatusCard.dataset.state = state;
  }
  if (menuConnectionIndicator) {
    const showIndicator = state === "offline" || state === "error";
    menuConnectionIndicator.hidden = !showIndicator;
  }
  if (connectionStatusBadge) {
    connectionStatusBadge.textContent = label;
  }
  const message = (detail || "").trim();
  let visibleMessage = message;
  const thoughtHost = document.getElementById("connection-thought-stage");
  if (thoughtHost && typeof showConnectionThoughts === "function") {
    if (state === "error" && message) {
      showConnectionThoughts(thoughtHost, message, { variant: "error" });
      visibleMessage =
        typeof summarizeConnectionDetail === "function"
          ? summarizeConnectionDetail(message)
          : message;
    } else if (state === "connected" && message.includes("\n")) {
      const lines =
        typeof parseConnectionThoughtLines === "function"
          ? parseConnectionThoughtLines(message, 12)
          : message.split("\n").map((line) => line.trim()).filter(Boolean);
      const warnBody = lines.length > 1 ? lines.slice(1).join("\n") : "";
      if (warnBody) {
        showConnectionThoughts(thoughtHost, warnBody, { variant: "warn" });
      } else if (typeof clearConnectionThoughts === "function") {
        clearConnectionThoughts(thoughtHost);
      }
      visibleMessage = lines[0] || message;
    } else if (typeof clearConnectionThoughts === "function") {
      clearConnectionThoughts(thoughtHost);
    }
  }
  const connectionAppLead = document.getElementById("connection-app-lead");
  if (connectionAppLead) {
    connectionAppLead.textContent = visibleMessage
      ? `${label} — ${visibleMessage}`
      : label;
  }
  if (!connectionStatus) {
    if (typeof syncDebugConnectionStatus === "function") {
      const healthLabel = message ? `${label} — ${message}` : label;
      syncDebugConnectionStatus(state, healthLabel);
    }
    return;
  }
  connectionStatus.textContent = visibleMessage;
  connectionStatus.hidden = !visibleMessage;
  connectionStatus.classList.toggle(
    "connection-status-card__detail--multiline",
    visibleMessage.includes("\n"),
  );
  if (typeof syncDebugConnectionStatus === "function") {
    const healthLabel = visibleMessage ? `${label} — ${visibleMessage}` : label;
    syncDebugConnectionStatus(state, healthLabel);
  }
}

async function refreshConnectionStatusBadge() {
  if (!hasApiConnection()) {
    setConnectionStatusPresentation("offline", "Not configured", "Enter your Pi API URL and key, then test the connection.");
    return;
  }
  setConnectionStatusPresentation("pending", "Checking…", "Verifying API health…");
  try {
    const payload = await checkApiHealth();
    const detail =
      typeof buildHealthStatusDetail === "function"
        ? buildHealthStatusDetail(payload)
        : `Reachable — ${payload?.app || "Nano Core"} (${payload?.status || "ok"}).`;
    setConnectionStatusPresentation("connected", "Connected", detail);
  } catch (error) {
    if (isWrongApiKeyError(error)) {
      setConnectionStatusPresentation("error", "Auth failed", "API key was rejected. Check API_KEY on the Pi.");
      return;
    }
    if (typeof isConnectionHealthError === "function" && isConnectionHealthError(error) && error.kind === "unhealthy") {
      setConnectionStatusPresentation("error", "Needs attention", error.message || "Nano reported a blocking health problem.");
      return;
    }
    const detail =
      typeof describeConnectionReachabilityError === "function"
        ? describeConnectionReachabilityError(error)
        : error?.message || "Could not reach the API.";
    setConnectionStatusPresentation("error", "Disconnected", detail);
  }
}

function normalizeConnectionInputUrl(url) {
  if (typeof normalizeStoredApiUrl === "function") {
    return normalizeStoredApiUrl(url);
  }
  const trimmed = (url || "").trim().replace(/\/$/, "");
  if (!trimmed) {
    return "";
  }
  if (typeof isSameOriginApiUrl === "function" && isSameOriginApiUrl(trimmed)) {
    return "";
  }
  return trimmed;
}

function validateConnectionUrl(url) {
  const trimmed = (url || "").trim();
  if (!trimmed) {
    return null;
  }

  if (typeof isSameOriginApiUrl === "function" && isSameOriginApiUrl(trimmed)) {
    return "Leave API URL blank when using this site. It connects through the hosted proxy.";
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch (_error) {
    return "Enter a valid API URL, e.g. http://192.168.1.10:8080";
  }

  if (parsed.hostname === "localhost" && parsed.port === "8080") {
    return "Do not use http://localhost:8080 from another PC — that is your PC, not the Pi.";
  }

  if (parsed.port === "8000") {
    return "Port 8000 is hailo-ollama, not Nano. Use http://<PI-IP>:8080 instead.";
  }

  const effectivePort = parsed.port || (parsed.protocol === "https:" ? "443" : "80");
  if (effectivePort !== "8080") {
    return "Nano runs on port 8080. Check the API URL.";
  }

  return null;
}

async function checkApiHealth(options = {}) {
  const timeoutMs =
    typeof options.timeoutMs === "number" && options.timeoutMs > 0 ? options.timeoutMs : 12_000;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await nanoFetch("/api/health", { signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("Health check timed out — the Pi API did not answer in time.");
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }
  if (isUnauthorizedResponse(response)) {
    throw new Error(NANO_WRONG_API_KEY_MESSAGE);
  }
  if (!response.ok) {
    throw new Error(`Health check failed (${response.status}).`);
  }
  const payload = await response.json();
  const blocking =
    typeof getBlockingHealthFailures === "function" ? getBlockingHealthFailures(payload?.checks) : [];
  if (blocking.length) {
    const summary =
      typeof formatFailedHealthChecks === "function"
        ? formatFailedHealthChecks(blocking)
        : "Nano Core reported a blocking health problem.";
    const HealthError = typeof ConnectionHealthError === "function" ? ConnectionHealthError : Error;
    throw new HealthError("unhealthy", summary, payload);
  }
  return payload;
}

function getStoredUrlValidationError() {
  const configured = getConfiguredApiUrl();
  if (!configured) {
    return null;
  }
  return validateConnectionUrl(configured);
}

function isWrongApiKeyError(error) {
  return error?.message === NANO_WRONG_API_KEY_MESSAGE;
}

function handleConnectionFailure(message, options = {}) {
  stopConnectionPoll();
  if (typeof showConnectionOverlayFailure === "function") {
    const variant = options.kind === "unhealthy" ? "warn" : options.variant || "error";
    showConnectionOverlayFailure(message, { ...options, variant });
  }
  requestAnimationFrame(() => {
    void openConnectionSettings();
  });
}

function handleConnectionAuthFailure(message) {
  handleConnectionFailure(message, { headline: "Connection failed" });
}

function presentConnectionProbeDiagnosis(resolved) {
  if (connectionProbeDiagnosed) {
    return;
  }
  connectionProbeDiagnosed = true;

  if (typeof stopConnectionOverlayMessages === "function") {
    stopConnectionOverlayMessages();
  }

  const overlay = document.getElementById("nano-connection-overlay");
  if (overlay) {
    overlay.classList.add("is-failed", "is-probing-trouble");
    const thoughtsHost = overlay.querySelector("#nano-connection-thoughts");
    if (thoughtsHost && typeof showConnectionThoughts === "function") {
      showConnectionThoughts(thoughtsHost, resolved.message, {
        variant: resolved.variant === "warn" ? "warn" : "error",
        replace: true,
      });
    }
    if (typeof setConnectionOverlayHeadline === "function") {
      void setConnectionOverlayHeadline(resolved.headline || "Can't reach Nano");
    }
    if (typeof setConnectionOverlayDetail === "function") {
      const short =
        typeof summarizeConnectionDetail === "function"
          ? summarizeConnectionDetail(resolved.message)
          : resolved.message;
      void setConnectionOverlayDetail(short || "The Pi may be down or still starting.");
    }
    if (typeof setConnectionParticlesFailed === "function") {
      setConnectionParticlesFailed();
    }
  }

  setConnectionStatusPresentation("error", "Can't reach Pi", resolved.message);

  if (!connectionProbeSettingsOpened) {
    connectionProbeSettingsOpened = true;
    requestAnimationFrame(() => {
      void openConnectionSettings();
    });
  }
}

function delayConnectionProbe(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function classifyConnectionError(error) {
  if (isWrongApiKeyError(error)) {
    return { kind: "auth", headline: "Connection failed", message: error.message, variant: "error" };
  }
  if (typeof isConnectionHealthError === "function" && isConnectionHealthError(error)) {
    if (error.kind === "unhealthy") {
      return {
        kind: "unhealthy",
        headline: "Nano needs attention",
        message: error.message || "Nano reported a blocking health problem.",
        variant: "warn",
      };
    }
  }
  const message =
    typeof describeConnectionReachabilityError === "function"
      ? describeConnectionReachabilityError(error)
      : error?.message || "Could not reach the API.";
  return { kind: "unreachable", headline: "Can't reach Nano", message, variant: "error" };
}

function initConnectionSettings() {
  if (!connectionUrlInput || !connectionKeyInput) {
    return;
  }

  if (!connectionSettingsInitialized) {
    connectionSettingsInitialized = true;

    connectionTestButton?.addEventListener("click", async () => {
      const connectionUrl = normalizeConnectionInputUrl(connectionUrlInput.value);
      const urlValidationError = validateConnectionUrl(connectionUrl);
      if (urlValidationError) {
        setConnectionStatusPresentation("error", "Invalid URL", urlValidationError);
        return;
      }

      setApiConnection(connectionUrl, connectionKeyInput.value);
      connectionUrlInput.value = connectionUrl;
      if (!hasApiConnection()) {
        setConnectionStatusPresentation("offline", "Not configured", "API URL is required.");
        return;
      }
      setConnectionStatusPresentation("pending", "Testing…", "Contacting Nano Core…");
      try {
        const payload = await checkApiHealth();
        const detail =
          typeof buildHealthStatusDetail === "function"
            ? buildHealthStatusDetail(payload)
            : `Reachable — ${payload?.app || "Nano Core"} (${payload?.status || "ok"}).`;
        setConnectionStatusPresentation("connected", "Connected", detail);
        await handleConnectionSuccess();
      } catch (error) {
        const resolved = classifyConnectionError(error);
        const label =
          resolved.kind === "auth"
            ? "Auth failed"
            : resolved.kind === "unhealthy"
              ? "Needs attention"
              : "Connection failed";
        setConnectionStatusPresentation("error", label, resolved.message);
        if (resolved.kind === "unhealthy" || resolved.kind === "auth") {
          handleConnectionFailure(resolved.message, {
            headline: resolved.headline,
            kind: resolved.kind,
            variant: resolved.variant,
          });
        }
      }
    });
  }

  refreshConnectionFields();
  void refreshConnectionStatusBadge();
}

async function handleConnectionSuccess() {
  if (connectionCompleting) {
    return;
  }
  connectionCompleting = true;

  stopConnectionPoll();
  if (
    connectionOverlayMode === "connecting" &&
    typeof playConnectionOverlaySuccess === "function"
  ) {
    await playConnectionOverlaySuccess();
  }
  hideWaitingOverlay();

  if (typeof stateLine !== "undefined" && stateLine) {
    stateLine.textContent = "standby";
  }
  if (typeof renderState === "function") {
    renderState();
  } else if (typeof updateEssenceState === "function") {
    updateEssenceState();
  }

  if (typeof completeStartupAfterConnection === "function") {
    await completeStartupAfterConnection();
    return;
  }

  if (typeof bootstrap === "function") {
    await bootstrap();
  }
}

function showWaitingOverlay() {
  if (typeof showConnectionOverlay === "function") {
    showConnectionOverlay("connecting");
  }
}

function hideWaitingOverlay() {
  if (connectionOverlayMode && connectionOverlayMode !== "connecting") {
    return;
  }
  if (typeof hideConnectionOverlay === "function") {
    hideConnectionOverlay();
  }
}

function stopConnectionPoll() {
  if (connectionPollAbort) {
    connectionPollAbort();
    connectionPollAbort = null;
  }
}

function startConnectionPoll() {
  stopConnectionPoll();
  connectionProbeDiagnosed = false;
  connectionProbeSettingsOpened = false;
  if (typeof resetConnectionThoughtMemory === "function") {
    resetConnectionThoughtMemory();
  }

  let aborted = false;
  let consecutiveUnreachable = 0;
  connectionPollAbort = () => {
    aborted = true;
  };

  void (async () => {
    while (!aborted) {
      if (!hasApiConnection()) {
        await delayConnectionProbe(CONNECTION_PROBE_INTERVAL_MS);
        continue;
      }

      try {
        await checkApiHealth({ timeoutMs: CONNECTION_PROBE_TIMEOUT_MS });
        consecutiveUnreachable = 0;
        await handleConnectionSuccess();
        return;
      } catch (error) {
        const resolved = classifyConnectionError(error);
        if (resolved.kind === "auth" || resolved.kind === "unhealthy") {
          handleConnectionFailure(resolved.message, {
            headline: resolved.headline,
            kind: resolved.kind,
            variant: resolved.variant,
          });
          return;
        }

        consecutiveUnreachable += 1;
        if (typeof surfaceOverlayProbeThought === "function") {
          surfaceOverlayProbeThought(resolved.message, consecutiveUnreachable, resolved.variant);
        }
        if (!connectionProbeDiagnosed) {
          setConnectionStatusPresentation(
            "pending",
            "Probing Pi…",
            typeof summarizeConnectionDetail === "function"
              ? summarizeConnectionDetail(resolved.message)
              : resolved.message,
          );
        }

        if (consecutiveUnreachable >= CONNECTION_PROBE_FAILS_FOR_DIAGNOSIS) {
          presentConnectionProbeDiagnosis(resolved);
        }
      }

      const interval = connectionProbeDiagnosed
        ? CONNECTION_RECOVERY_POLL_INTERVAL_MS
        : CONNECTION_PROBE_INTERVAL_MS;
      await delayConnectionProbe(interval);
    }
  })();
}

async function openConnectionSettings() {
  if (typeof openViewSession === "function") {
    await openViewSession("connection", { source: "ui" });
    return;
  }
  if (typeof initConnectionSettings === "function") {
    initConnectionSettings();
  }
}

async function ensureApiConnection() {
  const storedUrlError = getStoredUrlValidationError();
  if (storedUrlError) {
    handleConnectionAuthFailure(storedUrlError);
    return false;
  }

  if (hasApiConnection()) {
    try {
      await checkApiHealth();
      return true;
    } catch (error) {
      const resolved = classifyConnectionError(error);
      if (resolved.kind === "auth" || resolved.kind === "unhealthy") {
        handleConnectionFailure(resolved.message, {
          headline: resolved.headline,
          kind: resolved.kind,
          variant: resolved.variant,
        });
        return false;
      }
      // Fall through to waiting overlay.
    }
  }

  showWaitingOverlay();
  startConnectionPoll();

  if (!hasApiConnection()) {
    requestAnimationFrame(() => {
      void openConnectionSettings();
    });
  }

  return false;
}

window.ensureApiConnection = ensureApiConnection;
window.initConnectionSettings = initConnectionSettings;
window.openConnectionSettings = openConnectionSettings;
window.refreshConnectionStatusBadge = refreshConnectionStatusBadge;
