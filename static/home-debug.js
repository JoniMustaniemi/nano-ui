const DEBUG_EMPTY = "—";
const LEGACY_VOICE_DEBUG_STORAGE_KEY = "nano.voiceDebug";

let debugVoiceLastError = DEBUG_EMPTY;
let debugMicPermissionLabel = DEBUG_EMPTY;
let debugMicPermissionCheckedAt = 0;
const DEBUG_MIC_PERMISSION_REFRESH_MS = 2000;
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

function loadDebugPanelVisible() {
  try {
    return window.localStorage.getItem(DEBUG_PANEL_VISIBLE_STORAGE_KEY) !== "false";
  } catch (_error) {
    return true;
  }
}

function saveDebugPanelVisible(visible) {
  try {
    window.localStorage.setItem(DEBUG_PANEL_VISIBLE_STORAGE_KEY, visible ? "true" : "false");
  } catch (_error) {
    return;
  }
}

function isDebugPanelVisible() {
  return debugModeEnabled && debugPanelVisible;
}

function isDebugMenuChromeActive() {
  return Boolean(commandsToggle?.classList.contains("active"));
}

function syncDebugTopToggleUi() {
  if (nanoDebugChrome) {
    nanoDebugChrome.hidden = !debugModeEnabled;
  }
  if (!debugToggleTop) {
    return;
  }
  if (!debugModeEnabled) {
    debugToggleTop.classList.remove("active");
    debugToggleTop.setAttribute("aria-pressed", "false");
    debugToggleTop.setAttribute("aria-expanded", "false");
    return;
  }
  const menuActive = isDebugMenuChromeActive();
  const highlight = menuActive || debugPanelVisible;
  debugToggleTop.classList.toggle("active", highlight);
  debugToggleTop.setAttribute("aria-pressed", debugPanelVisible ? "true" : "false");
  debugToggleTop.setAttribute("aria-expanded", debugPanelVisible ? "true" : "false");
  const toggleLabel = debugPanelVisible ? "Close debug" : "Debug panel";
  debugToggleTop.setAttribute("aria-label", toggleLabel);
  debugToggleTop.setAttribute("title", toggleLabel);
  const debugToggleSr = debugToggleTop.querySelector(".debug-toggle-sr");
  if (debugToggleSr) {
    debugToggleSr.textContent = debugPanelVisible ? "Close debug" : "Debug";
  }
}

function collapseDebugPanelForViewModal({ persist = true } = {}) {
  if (!debugModeEnabled || !debugPanelVisible) {
    return;
  }
  debugPanelVisible = false;
  if (persist) {
    saveDebugPanelVisible(false);
  }
  applyDebugPanelVisibility();
}

function toggleDebugPanelVisible() {
  if (!debugModeEnabled) {
    return;
  }
  debugPanelVisible = !debugPanelVisible;
  saveDebugPanelVisible(debugPanelVisible);
  applyDebugPanelVisibility();
  if (debugPanelVisible) {
    syncDebugNanoState();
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
  syncDebugTopToggleUi();
  if (!nanoDebugPanel) {
    return;
  }
  const showPanel = isDebugPanelVisible();
  nanoDebugPanel.hidden = !showPanel;
  document.body.classList.toggle("debug-mode-enabled", debugModeEnabled);
  document.body.classList.toggle("debug-mode-active", showPanel);
  const nanoVersion = document.getElementById("nano-version");
  if (nanoVersion) {
    nanoVersion.setAttribute("hidden", "");
  }
  if (showPanel) {
    syncDebugVersionFromChip();
  }
  if (typeof syncStatusMetaStrip === "function") {
    syncStatusMetaStrip();
  }
}

function clearDebugVoiceCapture() {
  setDebugField("voice-live", DEBUG_EMPTY);
}

function clearDebugVoiceFields() {
  clearDebugVoiceCapture();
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

function syncDebugVoiceBuffer(_buffer) {
  return;
}

function updateDebugVoiceSttRaw(raw) {
  if (!debugModeEnabled) {
    return;
  }
  const text = String(raw || "").trim();
  setDebugField("voice-stt-raw", text || DEBUG_EMPTY);
}

function updateDebugVoiceRecognition({ interim = "", finalChunk = "" } = {}) {
  if (!debugModeEnabled) {
    return;
  }
  if (finalChunk) {
    setDebugField("voice-live", finalChunk);
    syncDebugVoiceFields();
    return;
  }
  if (interim) {
    setDebugField("voice-live", interim);
  }
}

function updateDebugVoiceSubmitted(_message) {
  if (!debugModeEnabled) {
    return;
  }
  setDebugField("voice-live", DEBUG_EMPTY);
  syncDebugVoiceFields();
}

function setDebugVoiceError(code) {
  const normalized = String(code || "").trim();
  const lowered = normalized.toLowerCase();
  if (
    !normalized ||
    normalized === "aborted" ||
    normalized === "no-speech" ||
    lowered.includes("no speech detected")
  ) {
    return;
  }
  debugVoiceLastError = normalized;
  if (!debugModeEnabled) {
    return;
  }
  setDebugField("voice-error", formatDebugVoiceIssue());
  void refreshDebugMicPermission({ force: true });
  syncDebugVoiceFields();
}

function clearDebugVoiceError() {
  debugVoiceLastError = DEBUG_EMPTY;
  setDebugField("voice-error", "None");
  syncDebugVoiceFields();
}

function syncDebugConnectionStatus(_state, label) {
  const nextLabel = String(label || "").trim();
  debugConnectionHealthLabel = nextLabel || DEBUG_EMPTY;
}

function syncDebugActivityEventStream(open) {
  debugActivityEventStreamOpen = Boolean(open);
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

function formatDebugVoiceIssue() {
  const code = String(debugVoiceLastError || "").trim();
  if (!code || code === DEBUG_EMPTY) {
    return "None";
  }
  if (typeof resolveVoiceRecognitionErrorMessage === "function") {
    return resolveVoiceRecognitionErrorMessage(code);
  }
  return code;
}

async function refreshDebugMicPermission({ force = false } = {}) {
  if (!debugModeEnabled) {
    return;
  }
  const now = Date.now();
  if (!force && now - debugMicPermissionCheckedAt < DEBUG_MIC_PERMISSION_REFRESH_MS) {
    return;
  }
  debugMicPermissionCheckedAt = now;
  if (!navigator.permissions?.query) {
    debugMicPermissionLabel = "unknown (no Permissions API)";
    setDebugField("voice-mic-permission", debugMicPermissionLabel);
    return;
  }
  try {
    const status = await navigator.permissions.query({ name: "microphone" });
    debugMicPermissionLabel = status.state;
    status.onchange = () => {
      debugMicPermissionLabel = status.state;
      debugMicPermissionCheckedAt = Date.now();
      setDebugField("voice-mic-permission", debugMicPermissionLabel);
    };
  } catch (_error) {
    debugMicPermissionLabel = "unknown";
  }
  setDebugField("voice-mic-permission", debugMicPermissionLabel);
}

function formatDebugVoiceListeningSummary() {
  if (!voiceModeEnabled) {
    return "Idle";
  }
  if (waitingForWakeCommand) {
    return "Wake armed";
  }
  if (typeof formatDebugAndroidVoicePhase === "function") {
    const phase = formatDebugAndroidVoicePhase();
    if (phase && phase !== "idle" && phase !== "n/a") {
      return `Phase ${phase}`;
    }
  }
  if (
    typeof isPostWakeVoiceSubmitEligible === "function" &&
    isPostWakeVoiceSubmitEligible()
  ) {
    return "Post-wake submit";
  }
  if (waitingForPresence) {
    return "Waiting for presence";
  }
  if (waitingForFollowUp || waitingForVoiceAnswer) {
    return "Waiting for answer";
  }
  if (requestInFlight) {
    return "Request in flight";
  }
  if (speakingActive) {
    return "Speaking";
  }
  if (!microphoneReady) {
    return "Microphone not ready";
  }
  const recognitionStatus =
    typeof getDebugRecognitionStatus === "function" ? getDebugRecognitionStatus() : "";
  if (!recognitionStatus || recognitionStatus === "off") {
    return "Off";
  }
  if (recognitionStatus === "active") {
    return "Active";
  }
  if (recognitionStatus === "watching") {
    return "Watching";
  }
  if (recognitionStatus === "starting") {
    return "Starting";
  }
  if (recognitionStatus.startsWith("paused")) {
    const reason =
      typeof getRecognitionPauseReason === "function" ? getRecognitionPauseReason().trim() : "";
    return reason ? `Paused (${reason})` : "Paused";
  }
  return recognitionStatus;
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
  setDebugField("voice-mode", voiceModeEnabled ? "On" : "Off");
  const androidMode =
    typeof formatDebugAndroidVoiceMode === "function" ? formatDebugAndroidVoiceMode() : "n/a";
  setDebugField("voice-android-mode", androidMode);
  const kwsMode =
    typeof formatDebugAndroidKwsMode === "function" ? formatDebugAndroidKwsMode() : "n/a";
  setDebugField("voice-kws-mode", kwsMode);
  setDebugField(
    "voice-wake-source",
    typeof lastWakeSource === "string" && lastWakeSource ? lastWakeSource : DEBUG_EMPTY,
  );
  const awaitCommandSec =
    typeof formatDebugAndroidAwaitCommandSec === "function"
      ? formatDebugAndroidAwaitCommandSec()
      : typeof formatDebugPostWakeVoiceSubmitRemainingSec === "function"
        ? formatDebugPostWakeVoiceSubmitRemainingSec()
        : "";
  setDebugField("voice-wake-submit-sec", awaitCommandSec || DEBUG_EMPTY);
  setDebugField(
    "voice-android-phase",
    typeof formatDebugAndroidVoicePhase === "function"
      ? formatDebugAndroidVoicePhase() || DEBUG_EMPTY
      : DEBUG_EMPTY,
  );
  setDebugField(
    "voice-last-submit",
    typeof getAndroidLastSubmitDebug === "function" ? getAndroidLastSubmitDebug() : DEBUG_EMPTY,
  );
  setDebugField(
    "voice-transcribe-ms",
    typeof androidLastTranscribeMs === "number" && androidLastTranscribeMs > 0
      ? String(androidLastTranscribeMs)
      : DEBUG_EMPTY,
  );
  setDebugField("voice-listening", formatDebugVoiceListeningSummary());
  setDebugField("voice-error", formatDebugVoiceIssue());
  if (debugMicPermissionLabel !== DEBUG_EMPTY) {
    setDebugField("voice-mic-permission", debugMicPermissionLabel);
  }
  void refreshDebugMicPermission();
}

function syncDebugNanoState() {
  if (!debugModeEnabled) {
    return;
  }
  syncDebugVersionFromChip();
  syncDebugVoiceFields();
}

function setDebugModeEnabled(enabled, { persist = true } = {}) {
  debugModeEnabled = Boolean(enabled);
  if (debugModeEnabled) {
    debugPanelVisible = loadDebugPanelVisible();
  } else {
    debugPanelVisible = false;
  }
  if (persist) {
    saveDebugModeEnabled(debugModeEnabled);
  }
  syncDebugToggleUi();
  applyDebugPanelVisibility();
  if (typeof syncDriveParsedContextChrome === "function") {
    syncDriveParsedContextChrome();
  }
  if (debugModeEnabled && debugPanelVisible) {
    syncDebugNanoState();
    return;
  }
  if (!debugModeEnabled) {
    clearDebugPanel();
  }
}

function initDebugControl() {
  debugModeEnabled = loadDebugModeEnabled();
  debugPanelVisible = debugModeEnabled ? loadDebugPanelVisible() : false;
  syncDebugToggleUi();
  applyDebugPanelVisibility();
  if (debugModeEnabled && debugPanelVisible) {
    syncDebugNanoState();
  }
  if (debugModeToggle && debugModeToggle.dataset.bound !== "true") {
    debugModeToggle.dataset.bound = "true";
    debugModeToggle.addEventListener("change", () => {
      setDebugModeEnabled(debugModeToggle.checked);
    });
  }
  if (debugToggleTop && debugToggleTop.dataset.bound !== "true") {
    debugToggleTop.dataset.bound = "true";
    debugToggleTop.addEventListener("click", () => {
      toggleDebugPanelVisible();
    });
  }
  const debugPanelHeader = nanoDebugPanel?.querySelector(".nano-debug-header");
  if (debugPanelHeader && debugPanelHeader.dataset.bound !== "true") {
    debugPanelHeader.dataset.bound = "true";
    const closeDebugFromHeader = () => {
      if (!debugPanelVisible) {
        return;
      }
      toggleDebugPanelVisible();
    };
    debugPanelHeader.addEventListener("click", closeDebugFromHeader);
    debugPanelHeader.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") {
        return;
      }
      event.preventDefault();
      closeDebugFromHeader();
    });
  }
}

window.syncDebugNanoState = syncDebugNanoState;
window.syncDebugConnectionStatus = syncDebugConnectionStatus;
window.syncDebugActivityEventStream = syncDebugActivityEventStream;
window.syncDebugVersionFromChip = syncDebugVersionFromChip;
window.setDebugVoiceError = setDebugVoiceError;
window.clearDebugVoiceError = clearDebugVoiceError;
window.syncDebugTopToggleUi = syncDebugTopToggleUi;
window.collapseDebugPanelForViewModal = collapseDebugPanelForViewModal;