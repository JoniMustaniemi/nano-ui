function formatVoiceVolumePercent(volume) {
  return `${Math.round(volume * 100)}%`;
}

function loadVoiceVolume() {
  try {
    const stored = window.localStorage.getItem(VOICE_VOLUME_STORAGE_KEY);
    if (stored === null) {
      return DEFAULT_VOICE_VOLUME;
    }
    const parsed = Number(stored);
    if (!Number.isFinite(parsed)) {
      return DEFAULT_VOICE_VOLUME;
    }
    return Math.min(1, Math.max(0, parsed));
  } catch (_error) {
    return DEFAULT_VOICE_VOLUME;
  }
}

function saveVoiceVolume(volume) {
  try {
    window.localStorage.setItem(VOICE_VOLUME_STORAGE_KEY, String(volume));
  } catch (_error) {
    return;
  }
}

function applyVoiceVolume(volume = loadVoiceVolume()) {
  const clamped = Math.min(1, Math.max(0, volume));
  voiceAudio.volume = clamped;
  if (voiceVolumeInput) {
    voiceVolumeInput.value = String(Math.round(clamped * 100));
    voiceVolumeInput.disabled = false;
  }
  if (voiceVolumeValue) {
    voiceVolumeValue.textContent = formatVoiceVolumePercent(clamped);
  }
  return clamped;
}

async function loadVoiceVolumeFromServer() {
  try {
    const response = await nanoFetch("/api/voice/volume");
    if (!response.ok) {
      return null;
    }
    const payload = await response.json();
    if (typeof payload.volume === "number") {
      return Math.min(1, Math.max(0, payload.volume));
    }
  } catch (_error) {
    return null;
  }
  return null;
}

async function syncVoiceVolumeToServer(volume) {
  try {
    const response = await nanoFetch("/api/voice/volume", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ volume }),
    });
    if (!response.ok) {
      return;
    }
    const payload = await response.json();
    if (typeof payload.volume === "number") {
      saveVoiceVolume(payload.volume);
    }
  } catch (_error) {
    return;
  }
}

function setVoiceVolumeFromInput(percent) {
  const volume = applyVoiceVolume(percent / 100);
  saveVoiceVolume(volume);
  void syncVoiceVolumeToServer(volume);
}

async function initVoiceVolumeControl() {
  const serverVolume = await loadVoiceVolumeFromServer();
  applyVoiceVolume(serverVolume ?? loadVoiceVolume());
  if (serverVolume !== null) {
    saveVoiceVolume(serverVolume);
  }
  await syncVoiceVolumeToServer(loadVoiceVolume());
  if (!voiceVolumeInput) {
    return;
  }
  voiceVolumeInput.addEventListener("input", () => {
    setVoiceVolumeFromInput(Number(voiceVolumeInput.value));
  });
}

function loadVoiceModeEnabled() {
  try {
    return window.localStorage.getItem(VOICE_MODE_STORAGE_KEY) === "true";
  } catch (_error) {
    return false;
  }
}

function saveVoiceModeEnabled(enabled) {
  try {
    window.localStorage.setItem(VOICE_MODE_STORAGE_KEY, enabled ? "true" : "false");
  } catch (_error) {
    return;
  }
}

function syncVoiceModeToggleUi() {
  const supported = isVoiceRecognitionSupported();
  if (!voiceModeToggle) {
    return;
  }
  voiceModeToggle.checked = voiceModeEnabled;
  voiceModeToggle.setAttribute("aria-checked", voiceModeEnabled ? "true" : "false");
  voiceModeToggle.disabled = !supported;
  syncVoiceAppPresentation();
}

function syncVoiceAppPresentation() {
  const panel = document.getElementById("view-panel-voice");
  if (!panel) {
    return;
  }
  panel.dataset.voiceActive = voiceModeEnabled ? "true" : "false";
  panel.dataset.voiceSupported = isVoiceRecognitionSupported() ? "true" : "false";
}

function setVoiceSupportNotice(text) {
  if (!voiceSupportNotice) {
    return;
  }
  const message = (text || "").trim();
  if (!message) {
    voiceSupportNotice.hidden = true;
    voiceSupportNotice.textContent = "";
    return;
  }
  voiceSupportNotice.hidden = false;
  voiceSupportNotice.textContent = message;
}

function resolveVoiceRecognitionErrorMessage(errorCode) {
  const code = String(errorCode || "").trim();
  const lowered = code.toLowerCase();
  if (lowered === "no-speech" || lowered.includes("no speech detected")) {
    return "";
  }
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access was not granted.";
    case "audio-capture":
      return "No microphone was found.";
    case "network":
      return "Speech recognition needs a network connection.";
    case "language-not-supported":
      return "Speech recognition is not available for this language.";
    default:
      return `Speech recognition failed: ${code}`;
  }
}

function reportVoiceRecognitionError(errorCode) {
  const message = resolveVoiceRecognitionErrorMessage(errorCode);
  if (!message) {
    if (typeof clearDebugVoiceError === "function") {
      clearDebugVoiceError();
    }
    return;
  }
  if (
    errorCode === "not-allowed" ||
    errorCode === "service-not-allowed" ||
    errorCode === "audio-capture"
  ) {
    stopVoiceInputStream();
    microphoneReady = false;
  }
  setVoiceSupportNotice(message);
  setVoiceStatus(message);
  renderState();
}

function isVoiceInputStreamActive() {
  if (!voiceInputStream) {
    return false;
  }
  return voiceInputStream
    .getAudioTracks()
    .some((track) => track.readyState === "live" && track.enabled);
}

function stopVoiceInputStream() {
  if (typeof teardownVoiceVadAnalyser === "function") {
    teardownVoiceVadAnalyser();
  }
  if (!voiceInputStream) {
    return;
  }
  for (const track of voiceInputStream.getTracks()) {
    track.stop();
  }
  voiceInputStream = null;
}

function shouldAcquireVoiceInputStream() {
  if (
    typeof isAndroidVoiceDevice === "function" &&
    isAndroidVoiceDevice() &&
    typeof usesAndroidVadListening === "function" &&
    usesAndroidVadListening()
  ) {
    return true;
  }
  if (typeof isAndroidVoiceDevice === "function" && isAndroidVoiceDevice()) {
    return false;
  }
  if (typeof isCoarsePointerDevice === "function" && isCoarsePointerDevice()) {
    return false;
  }
  return true;
}

function buildVoiceInputAudioConstraints() {
  if (typeof usesAndroidPiStt === "function" && usesAndroidPiStt()) {
    return {
      audio: {
        channelCount: { ideal: 1 },
        echoCancellation: { ideal: true },
        noiseSuppression: { ideal: true },
        autoGainControl: { ideal: true },
        sampleRate: { ideal: 48000 },
      },
    };
  }
  return { audio: true };
}

async function ensureVoiceInputStream() {
  if (!shouldAcquireVoiceInputStream()) {
    return true;
  }
  if (isVoiceInputStreamActive()) {
    return true;
  }
  stopVoiceInputStream();
  if (!navigator.mediaDevices?.getUserMedia) {
    reportVoiceRecognitionError("audio-capture");
    return false;
  }
  try {
    voiceInputStream = await navigator.mediaDevices.getUserMedia(buildVoiceInputAudioConstraints());
    microphoneReady = true;
    return true;
  } catch (error) {
    const name = String(error?.name || "");
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      reportVoiceRecognitionError("not-allowed");
      return false;
    }
    reportVoiceRecognitionError("audio-capture");
    return false;
  }
}

const WAKE_GREETINGS = ["hey", "hay", "hi"];
const WAKE_NAME_ALIAS_PATTERNS = [
  "nano",
  "nanno",
  "nana",
  "nanna",
  "neno",
  "nono",
  "nah\\s+no",
  "na\\s+no",
  "no\\s+no",
  "na\\s+nah",
  "nay\\s+no",
  "know\\s+no",
  "no\\s+know",
  "nuh\\s+no",
];
const WAKE_GREETING_PATTERN = WAKE_GREETINGS.join("|");
const WAKE_NAME_PATTERN = WAKE_NAME_ALIAS_PATTERNS.join("|");
const WAKE_WORD_PATTERN = new RegExp(
  `\\b(?:${WAKE_GREETING_PATTERN})\\s*,?\\s*(?:${WAKE_NAME_PATTERN})\\b`,
  "i",
);
const WAKE_NAME_ONLY_PATTERN = new RegExp(`^(?:${WAKE_NAME_PATTERN})$`, "i");
const WAKE_NAME_PREFIX_PATTERN = new RegExp(`^(?:${WAKE_NAME_PATTERN})\\b`, "i");
const WAKE_FRAGMENT_PATTERN = new RegExp(
  `^(?:${WAKE_GREETING_PATTERN}|${WAKE_NAME_PATTERN})$`,
  "i",
);

const WAKE_PHONETIC_EXACT_MAP = {
  "i dunno": "hey nano",
  "i dun no": "hey nano",
  "i donno": "hey nano",
  "i done no": "hey nano",
  "a dunno": "hey nano",
  "i don't know": "hey nano",
  "i dont know": "hey nano",
  "i know": "hey nano",
  "i no": "hey nano",
  "i now": "hey nano",
  "a know": "hey nano",
  "he know": "hey nano",
  "hi know": "hey nano",
  "you know": "hey nano",
  "no no": "hey nano",
  "no know": "hey nano",
  "know know": "hey nano",
  "know no": "hey nano",
  "na no": "hey nano",
  "nah no": "hey nano",
  "nay no": "hey nano",
  nono: "hey nano",
  "a nano": "hey nano",
  "eh nano": "hey nano",
  "hay nano": "hey nano",
  anno: "hey nano",
  "eight nano": "hey nano",
  "ate nano": "hey nano",
  "a nana": "hey nano",
  "hey nino": "hey nano",
  "hey neno": "hey nano",
  "hey nono": "hey nano",
  "hey no no": "hey nano",
  "hey nana": "hey nano",
  "hate nano": "hey nano",
};

function looksLikeWakeCommandHint(text) {
  return /\b(light|lamp|room|turn|timer|brightness|warmth|dim|brighter|cooler|percent|stopwatch|weather|on|off)\b/i.test(
    text,
  );
}

function applyWakePhoneticExactMap(normalized) {
  if (Object.prototype.hasOwnProperty.call(WAKE_PHONETIC_EXACT_MAP, normalized)) {
    return WAKE_PHONETIC_EXACT_MAP[normalized];
  }
  if (/^hey\s+no\s+no$/i.test(normalized)) {
    return "hey nano";
  }
  if (/^(?:hey|hay|hi|he|eh|a|ate|eight)\s+nano$/i.test(normalized)) {
    return "hey nano";
  }
  if (/^(?:i|a|hi|he|eh)\s+(?:know|no|now|dunno|donno|dun\s+no)$/i.test(normalized)) {
    return "hey nano";
  }
  return null;
}

function mapWakePhoneticSuffixes(normalized) {
  const words = normalized.split(/\s+/).filter(Boolean);
  const maxSuffix = Math.min(5, words.length);
  for (let size = maxSuffix; size >= 1; size -= 1) {
    const suffix = words.slice(-size).join(" ");
    if (suffix.split(/\s+/).length > 5 || looksLikeWakeCommandHint(suffix)) {
      continue;
    }
    const mapped = applyWakePhoneticExactMap(suffix);
    if (mapped) {
      return mapped;
    }
  }
  return null;
}

function normalizeWakeOnlyUtterance(text, { armed = false } = {}) {
  if (armed) {
    return String(text || "").trim();
  }
  let normalized = String(text || "").trim().toLowerCase();
  if (!normalized) {
    return "";
  }
  normalized = normalized.replace(/[,.!?;:]+/g, " ").replace(/\s+/g, " ").trim();
  normalized = normalized.replace(/[\u2018\u2019]/g, "'");
  const words = normalized.split(/\s+/);
  if (words.length > 5 || looksLikeWakeCommandHint(normalized)) {
    return mapWakePhoneticSuffixes(normalized) || normalized;
  }
  const mapped = applyWakePhoneticExactMap(normalized);
  if (mapped) {
    return mapped;
  }
  return mapWakePhoneticSuffixes(normalized) || normalized;
}

function applyWakeTranscriptCleanup(normalized) {
  let text = String(normalized || "")
    .replace(/[,.!?;:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  text = text.replace(/\b(?:he|the)\s+(?:no|nano|nana|nanno|nanna)\b/g, "hey nano");
  text = text.replace(/\b(?:hey|hay|hi|he|eh)\s+no\b/g, "hey nano");
  text = text.replace(/\b(?:hey|hay|hi)\s+no\s+no\b/g, "hey nano");
  text = text.replace(/\b(hey|hay|hi)\s*(nano|nanno|nana|nanna)\b/g, "hey nano");
  text = text.replace(/\b(hey|hay|hi)(nano|nanno|nana|nanna)\b/g, "hey $2");
  return text.replace(/\s+/g, " ").trim();
}

function normalizeWakeTranscriptForDetection(text) {
  const normalized = normalizeWakeOnlyUtterance(text, { armed: false });
  if (!normalized) {
    return "";
  }
  return applyWakeTranscriptCleanup(normalized);
}

function normalizeWakeTranscriptText(text) {
  const normalized = normalizeWakeOnlyUtterance(text, { armed: Boolean(wakeCommandArmed) });
  if (!normalized) {
    return "";
  }
  return applyWakeTranscriptCleanup(normalized);
}

function transcriptLooksLikeWakePhrase(text) {
  const normalized = normalizeWakeTranscriptForDetection(text);
  if (!normalized) {
    return false;
  }
  if (matchWakeWordPrefix(normalized)) {
    return true;
  }
  return WAKE_NAME_ONLY_PATTERN.test(normalized);
}

function shouldUseStrictAndroidWakeDetection() {
  return (
    typeof usesAndroidPiStt === "function" &&
    usesAndroidPiStt() &&
    !wakeCommandArmed &&
    (typeof androidWakeSessionIsOpen !== "function" || !androidWakeSessionIsOpen())
  );
}

function matchesStrictAndroidWakePhrase(text) {
  const cleaned = applyWakeTranscriptCleanup(
    String(text || "")
      .trim()
      .toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[,.!?;:]+/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
  if (!cleaned) {
    return false;
  }
  return WAKE_WORD_PATTERN.test(cleaned);
}
