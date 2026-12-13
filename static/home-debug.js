const DEBUG_EMPTY = "—";
const LEGACY_VOICE_DEBUG_STORAGE_KEY = "nano.voiceDebug";

let debugVoiceLastFinal = "";
let debugVoiceLastError = DEBUG_EMPTY;
let debugConnectionHealthLabel = DEBUG_EMPTY;
let debugActivityEventStreamOpen = false;

function isDebugModeEnabled() {
  return debugModeEnabled;
}

function loadDebugModeEnabled() {
  try {
    if (window.localStorage.getItem(DEBUG_MODE_STORAGE_KEY) === "true") {
      return true;
    }
    if (window.localStorage.getItem(LEGACY_VOICE_DEBUG_STORAGE_KEY) === "true") {
      saveDebugModeEnabled(true);
      window.localStorage.removeItem(LEGACY_VOICE_DEBUG_STORAGE_KEY);
      return true;
    }
  } catch (_error) {
    return false;
  }
  return false;
}

function saveDebugModeEnabled(enabled) {
  try {
    window.localStorage.setItem(DEBUG_MODE_STORAGE_KEY, enabled ? "true" : "false");
  } catch (_error) {
    return;
  }
}

function syncDebugToggleUi() {
  if (!debugModeToggle) {
    return;
  }
  debugModeToggle.checked = debugModeEnabled;
  debugModeToggle.setAttribute("aria-checked", debugModeEnabled ? "true" : "false");
}

function setDebugField(fieldName, value) {
  if (!debugModeEnabled || !nanoDebugPanel) {
    return;
  }
  const field = nanoDebugPanel.querySelector(`[data-debug-field="${fieldName}"]`);
  if (!field) {
    return;
  }
  const text = value == null || value === "" ? DEBUG_EMPTY : String(value);
  field.textContent = text;
  if (text === DEBUG_EMPTY) {
    field.removeAttribute("title");
    return;
  }
  field.setAttribute("title", text);
}

function syncDebugVersionFromChip() {
  if (!debugModeEnabled) {
    return;
  }
  const versionChip = document.getElementById("nano-version");
  const versionText = versionChip?.textContent?.trim() || DEBUG_EMPTY;
  setDebugField("core-version", versionText);
}

function applyDebugPanelVisibility() {
  if (!nanoDebugPanel) {
    return;
  }
  nanoDebugPanel.hidden = !debugModeEnabled;
  document.body.classList.toggle("debug-mode-active", debugModeEnabled);
  const nanoVersion = document.getElementById("nano-version");
  if (nanoVersion) {
    nanoVersion.setAttribute("hidden", "");
  }
  if (debugModeEnabled) {
    syncDebugVersionFromChip();
  }
  if (typeof syncStatusMetaStrip === "function") {
    syncStatusMetaStrip();
  }
}

function clearDebugVoiceCapture() {
  debugVoiceLastFinal = "";
  setDebugField("voice-live", DEBUG_EMPTY);
  setDebugField("voice-final", DEBUG_EMPTY);
  setDebugField("voice-buffer", DEBUG_EMPTY);
}

function clearDebugVoiceFields() {
  clearDebugVoiceCapture();
  setDebugField("voice-submitted", DEBUG_EMPTY);
}

function clearDebugPanel() {
  clearDebugVoiceFields();
  debugVoiceLastError = DEBUG_EMPTY;
  debugConnectionHealthLabel = DEBUG_EMPTY;
  debugActivityEventStreamOpen = false;
  if (!nanoDebugPanel) {
    return;
  }
  for (const field of nanoDebugPanel.querySelectorAll("[data-debug-field]")) {
    field.textContent = DEBUG_EMPTY;
  }
}

function syncDebugVoiceBuffer(buffer) {
  if (!debugModeEnabled) {
    return;
  }
  const trimmed = String(buffer || "").trim();
  setDebugField("voice-buffer", trimmed || DEBUG_EMPTY);
}

function updateDebugVoiceRecognition({ interim = "", finalChunk = "" } = {}) {
  if (!debugModeEnabled) {
    return;
  }
  if (finalChunk) {
    debugVoiceLastFinal = debugVoiceLastFinal
      ? `${debugVoiceLastFinal} ${finalChunk}`.trim()
      : finalChunk;
    setDebugField("voice-live", DEBUG_EMPTY);
    setDebugField("voice-final", debugVoiceLastFinal);
  }
  if (interim) {
    setDebugField("voice-live", interim);
  }
}

function updateDebugVoiceSubmitted(message) {
  if (!debugModeEnabled) {
    return;
  }
  setDebugField("voice-submitted", message || DEBUG_EMPTY);
  debugVoiceLastFinal = "";
  setDebugField("voice-live", DEBUG_EMPTY);
  setDebugField("voice-final", DEBUG_EMPTY);
}

function setDebugVoiceError(code) {
  const normalized = String(code || "").trim();
  if (!normalized || normalized === "aborted" || normalized === "no-speech") {
    return;
  }
  debugVoiceLastError = normalized;
  if (!debugModeEnabled) {
    return;
  }
  setDebugField("voice-error", debugVoiceLastError);
}

function clearDebugVoiceError() {
  debugVoiceLastError = DEBUG_EMPTY;
  setDebugField("voice-error", DEBUG_EMPTY);
}

function syncDebugConnectionStatus(_state, label) {
  const nextLabel = String(label || "").trim();
  debugConnectionHealthLabel = nextLabel || DEBUG_EMPTY;
  if (debugModeEnabled) {
    setDebugField("connection-health", debugConnectionHealthLabel);
  }
}

function syncDebugActivityEventStream(open) {
  debugActivityEventStreamOpen = Boolean(open);
  if (!debugModeEnabled) {
    return;
  }
  setDebugField("events-sse", debugActivityEventStreamOpen ? "open" : "closed");
}

function formatDebugBool(value) {
  return value ? "yes" : "no";
}

function formatDebugApiTarget() {
  const configuredUrl =
    typeof getConfiguredApiUrl === "function" ? getConfiguredApiUrl() : "";
  if (!configuredUrl) {
    if (window.NANO_DEV_API_PROXY === true) {
      return "same-origin (dev proxy)";
    }
    return "same-origin";
  }
  try {
    return new URL(configuredUrl).origin;
  } catch (_error) {
    return "invalid url";
  }
}

function formatDebugListeningIntent() {
  if (typeof resolveListeningIntent !== "function") {
    return DEBUG_EMPTY;
  }
  const intent = resolveListeningIntent();
  return intent || "none";
}

function formatDebugPendingPrompt() {
  const parts = [];
  if (waitingForYesNoConfirmation) {
    parts.push("yes/no confirmation");
  }
  if (currentAnswerPendingKind) {
    parts.push(String(currentAnswerPendingKind));
  }
  if (currentInputKind) {
    parts.push(`input: ${currentInputKind}`);
  }
  if (waitingForPresence && !parts.length) {
    parts.push("presence");
  }
  if ((waitingForFollowUp || waitingForVoiceAnswer) && !parts.length) {
    parts.push("follow-up");
  }
  return parts.length ? parts.join(" · ") : "none";
}

function formatDebugReconnectMode() {
  if (reconnectInProgress) {
    if (connectionOverlayMode === "rebooting") {
      return "rebooting";
    }
    if (connectionOverlayMode === "restarting") {
      return "restarting";
    }
    return "recovering";
  }
  if (connectionOverlayMode === "connecting") {
    return "connecting";
  }
  return "none";
}

function syncDebugSessionFields() {
  const displayState =
    reconnectInProgress && typeof getDisplayState === "function"
      ? "reconnecting"
      : typeof getDisplayState === "function"
        ? getDisplayState()
        : DEBUG_EMPTY;
  setDebugField("state-display", displayState);
  setDebugField("activity-state", currentActivitySnapshot?.state || DEBUG_EMPTY);
  setDebugField("activity-headline", currentActivitySnapshot?.headline || DEBUG_EMPTY);
  setDebugField("activity-detail", currentActivitySnapshot?.detail || DEBUG_EMPTY);
  setDebugField("listening-intent", formatDebugListeningIntent());

  const viewActive =
    typeof isViewSessionActive === "function" ? isViewSessionActive() : false;
  const activeView =
    viewActive && typeof getActiveViewSession === "function"
      ? getActiveViewSession() || DEBUG_EMPTY
      : DEBUG_EMPTY;
  setDebugField("view-session", viewActive ? activeView : "none");

  setDebugField("request-in-flight", formatDebugBool(requestInFlight));
  setDebugField("speaking", formatDebugBool(speakingActive));
  setDebugField("pending-prompt", formatDebugPendingPrompt());
}

function syncDebugConnectionFields() {
  setDebugField("api-target", formatDebugApiTarget());
  setDebugField("connection-health", debugConnectionHealthLabel);
  setDebugField("reconnect-mode", formatDebugReconnectMode());
  setDebugField("events-sse", debugActivityEventStreamOpen ? "open" : "closed");
  setDebugField("events-cursor", lastActivityEventId > 0 ? String(lastActivityEventId) : DEBUG_EMPTY);
  syncDebugVersionFromChip();
}

function syncDebugVoiceFields() {
  setDebugField("voice-mode", formatDebugBool(voiceModeEnabled));
  setDebugField("microphone", formatDebugBool(microphoneReady));
  const recognitionStatus =
    typeof getDebugRecognitionStatus === "function"
      ? getDebugRecognitionStatus()
      : DEBUG_EMPTY;
  setDebugField("recognition", recognitionStatus);
  setDebugField("voice-server", formatDebugBool(voiceAvailable));
  setDebugField("wake-window", formatDebugBool(waitingForWakeCommand));
  setDebugField("voice-error", debugVoiceLastError);
  if (typeof getDebugMobileRecognitionBackoff === "function") {
    const backoff = getDebugMobileRecognitionBackoff();
    setDebugField("voice-empty-sessions", String(backoff.emptySessions));
    if (backoff.restartInMs == null) {
      setDebugField("voice-restart-in", DEBUG_EMPTY);
    } else {
      setDebugField("voice-restart-in", `${backoff.restartInMs}ms`);
    }
  }
}

function syncDebugNanoState() {
  if (!debugModeEnabled) {
    return;
  }
  syncDebugSessionFields();
  syncDebugConnectionFields();
  syncDebugVoiceFields();
}

function setDebugModeEnabled(enabled, { persist = true } = {}) {
  debugModeEnabled = Boolean(enabled);
  if (persist) {
    saveDebugModeEnabled(debugModeEnabled);
  }
  syncDebugToggleUi();
  applyDebugPanelVisibility();
  if (debugModeEnabled) {
    syncDebugNanoState();
    return;
  }
  clearDebugPanel();
}

function initDebugControl() {
  debugModeEnabled = loadDebugModeEnabled();
  syncDebugToggleUi();
  applyDebugPanelVisibility();
  if (debugModeEnabled) {
    syncDebugNanoState();
  }
  if (debugModeToggle && debugModeToggle.dataset.bound !== "true") {
    debugModeToggle.dataset.bound = "true";
    debugModeToggle.addEventListener("change", () => {
      setDebugModeEnabled(debugModeToggle.checked);
    });
  }
}

window.syncDebugNanoState = syncDebugNanoState;
window.syncDebugConnectionStatus = syncDebugConnectionStatus;
window.syncDebugActivityEventStream = syncDebugActivityEventStream;
window.syncDebugVersionFromChip = syncDebugVersionFromChip;
window.setDebugVoiceError = setDebugVoiceError;
window.clearDebugVoiceError = clearDebugVoiceError;