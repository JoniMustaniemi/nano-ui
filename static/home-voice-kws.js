const VOICE_ANDROID_KWS_ENABLED = true;
const ANDROID_KWS_THRESHOLD = 0.55;

let androidKwsReady = false;
let androidKwsPrimary = false;
let androidKwsBridgePromise = null;
let androidKwsLastScore = 0;
let androidKwsLastLabel = "";
let androidKwsLastDetectAt = 0;

function isAndroidKwsPrimaryWake() {
  return (
    VOICE_ANDROID_KWS_ENABLED &&
    androidKwsPrimary &&
    androidKwsReady &&
    typeof usesAndroidPiStt === "function" &&
    usesAndroidPiStt()
  );
}

function handleAndroidKwsDetection(event) {
  if (!event || !voiceModeEnabled) {
    return;
  }
  androidKwsLastScore = Number(event.score) || 0;
  androidKwsLastLabel = String(event.label || "").trim();
  androidKwsLastDetectAt = Date.now();
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
  if (requestInFlight || wakeAckInFlight) {
    return;
  }
  if (wakeCommandArmed) {
    return;
  }
  armWakeCommandWindow({ source: "kws" });
  if (typeof acknowledgeWakeWordOnly === "function") {
    acknowledgeWakeWordOnly();
  }
  if (
    typeof startAndroidMediaRecorder === "function" &&
    androidCaptureState !== "recording" &&
    !androidTranscribeInFlight
  ) {
    startAndroidMediaRecorder();
  }
}

async function ensureAndroidKwsBridge() {
  if (!androidKwsBridgePromise) {
    androidKwsBridgePromise = import("./home-voice-kws-bridge.mjs");
  }
  return androidKwsBridgePromise;
}

async function startAndroidKwsMonitor() {
  if (!VOICE_ANDROID_KWS_ENABLED || !voiceModeEnabled || !usesAndroidPiStt()) {
    return false;
  }
  if (!voiceInputStream || !isVoiceInputStreamActive()) {
    return false;
  }
  if (androidKwsReady) {
    return true;
  }
  try {
    const bridge = await ensureAndroidKwsBridge();
    const started = await bridge.startKwsOnStream(voiceInputStream, {
      threshold: ANDROID_KWS_THRESHOLD,
      onDetection: handleAndroidKwsDetection,
    });
    androidKwsReady = Boolean(started);
    androidKwsPrimary = androidKwsReady;
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
    return androidKwsReady;
  } catch (_error) {
    androidKwsReady = false;
    androidKwsPrimary = false;
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
    return false;
  }
}

async function stopAndroidKwsMonitor() {
  androidKwsReady = false;
  androidKwsPrimary = false;
  try {
    const bridge = await ensureAndroidKwsBridge();
    await bridge.stopKws();
  } catch (_error) {
    /* ignore */
  }
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
}

function formatDebugAndroidKwsMode() {
  if (!usesAndroidPiStt() || !voiceModeEnabled || !VOICE_ANDROID_KWS_ENABLED) {
    return "n/a";
  }
  if (!androidKwsReady) {
    return "off";
  }
  if (androidKwsLastScore > 0) {
    return `${androidKwsLastLabel || "kws"} ${androidKwsLastScore.toFixed(2)}`;
  }
  return "listening";
}