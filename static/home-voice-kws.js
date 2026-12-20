const VOICE_ANDROID_KWS_ENABLED = true;
const ANDROID_KWS_THRESHOLD = 0.55;

let androidKwsReady = false;
let androidKwsPrimary = false;
let androidKwsBridgePromise = null;
let androidKwsLastScore = 0;
let androidKwsLastLabel = "";
let androidKwsLastDetectAt = 0;
let androidKwsNoModel = false;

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
  if (typeof expireWakeCommandWindowIfNeeded === "function") {
    expireWakeCommandWindowIfNeeded();
  }
  if (requestInFlight || wakeAckInFlight) {
    return;
  }
  if (isWakeCommandListenActive()) {
    return;
  }
  androidKwsLastScore = Number(event.score) || 0;
  androidKwsLastLabel = String(event.label || "").trim();
  androidKwsLastDetectAt = Date.now();
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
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
    const result = await bridge.startKwsOnStream(voiceInputStream, {
      threshold: ANDROID_KWS_THRESHOLD,
      onDetection: handleAndroidKwsDetection,
    });
    androidKwsReady = Boolean(result?.started);
    androidKwsPrimary = Boolean(result?.started && result?.primary);
    if (!androidKwsReady) {
      androidKwsNoModel = !(await bridge.probeHeyNanoWakeModel());
    } else {
      androidKwsNoModel = false;
    }
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
    return androidKwsReady;
  } catch (_error) {
    androidKwsReady = false;
    androidKwsPrimary = false;
    try {
      const bridge = await ensureAndroidKwsBridge();
      androidKwsNoModel = !(await bridge.probeHeyNanoWakeModel());
    } catch {
      androidKwsNoModel = true;
    }
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
    return false;
  }
}

async function stopAndroidKwsMonitor() {
  androidKwsReady = false;
  androidKwsPrimary = false;
  androidKwsNoModel = false;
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
    return androidKwsNoModel ? "off (no hey_nano model)" : "off";
  }
  if (androidKwsLastScore > 0) {
    return `${androidKwsLastLabel || "kws"} ${androidKwsLastScore.toFixed(2)}`;
  }
  return "listening";
}