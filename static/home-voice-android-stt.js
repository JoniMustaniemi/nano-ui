const ANDROID_UTTERANCE_END_SILENCE_MS = 900;
const ANDROID_UTTERANCE_MAX_MS = 14000;
const ANDROID_TRANSCRIBE_MIN_MS = 320;

let androidMediaRecorder = null;
let androidRecordedChunks = [];
let androidCaptureState = "idle";
let androidCaptureStartedAt = 0;
let androidSilenceAfterSpeechAt = 0;
let androidTranscribeInFlight = false;
let androidTapListenForced = false;

function usesAndroidPiStt() {
  return typeof isAndroidVoiceDevice === "function" && isAndroidVoiceDevice();
}

function isAndroidMediaCaptureAvailable() {
  return Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
}

function resolveAndroidRecorderMimeType() {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) {
    return "";
  }
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
  for (const candidate of candidates) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }
  return "";
}

function isAndroidCaptureActive() {
  return androidCaptureState === "recording" || androidTranscribeInFlight;
}

function stopAndroidMediaRecorder() {
  if (!androidMediaRecorder) {
    return;
  }
  const recorder = androidMediaRecorder;
  androidMediaRecorder = null;
  try {
    if (recorder.state === "recording") {
      recorder.stop();
    }
  } catch (_error) {
    return;
  }
}

function resetAndroidCaptureState() {
  androidCaptureState = "idle";
  androidCaptureStartedAt = 0;
  androidSilenceAfterSpeechAt = 0;
  androidTapListenForced = false;
  androidRecordedChunks = [];
}

function abortAndroidCapture() {
  stopAndroidMediaRecorder();
  resetAndroidCaptureState();
}

async function transcribeAndroidAudioBlob(blob) {
  if (!blob || blob.size < 1) {
    return "";
  }
  const form = new FormData();
  const mime = blob.type || resolveAndroidRecorderMimeType() || "audio/webm";
  const extension = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
  form.append("audio", blob, `utterance.${extension}`);
  const response = await nanoFetch("/api/voice/transcribe", {
    method: "POST",
    body: form,
  });
  if (!response.ok) {
    let detail = "Transcription failed.";
    try {
      const payload = await response.json();
      detail = payload?.detail || detail;
    } catch (_error) {
      /* ignore */
    }
    if (typeof setDebugVoiceError === "function") {
      setDebugVoiceError(detail);
    }
    return "";
  }
  const data = await response.json();
  return String(data?.transcript || "").trim();
}

async function deliverAndroidTranscript(transcript) {
  const text = String(transcript || "").trim();
  if (!text) {
    return;
  }
  updateDebugVoiceRecognition({ finalChunk: text });
  pushRecentVoiceSegment(text);
  tryWakeWordOnInterim(text);
  await handleVoiceTranscript(text);
}

async function finishAndroidRecording() {
  const recorder = androidMediaRecorder;
  if (!recorder || androidCaptureState !== "recording") {
    resetAndroidCaptureState();
    return;
  }
  androidCaptureState = "transcribing";
  stopAndroidMediaRecorder();
}

function onAndroidRecorderStop() {
  const chunks = androidRecordedChunks;
  androidRecordedChunks = [];
  androidMediaRecorder = null;
  const startedAt = androidCaptureStartedAt;
  resetAndroidCaptureState();
  if (!chunks.length) {
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
    resumeAndroidVadAfterCapture();
    return;
  }
  const mime = chunks[0]?.type || resolveAndroidRecorderMimeType() || "audio/webm";
  const blob = new Blob(chunks, { type: mime });
  const durationMs = startedAt > 0 ? Date.now() - startedAt : 0;
  if (durationMs < ANDROID_TRANSCRIBE_MIN_MS) {
    resumeAndroidVadAfterCapture();
    return;
  }
  androidTranscribeInFlight = true;
  void (async () => {
    try {
      const transcript = await transcribeAndroidAudioBlob(blob);
      await deliverAndroidTranscript(transcript);
    } catch (_error) {
      if (typeof setDebugVoiceError === "function") {
        setDebugVoiceError("transcribe");
      }
    } finally {
      androidTranscribeInFlight = false;
      if (typeof syncDebugNanoState === "function") {
        syncDebugNanoState();
      }
      resumeAndroidVadAfterCapture();
    }
  })();
}

function resumeAndroidVadAfterCapture() {
  if (!shouldRunAndroidPiSttListening() || shouldPauseWakeWordListening()) {
    return;
  }
  startVoiceVadMonitor();
}

function startAndroidMediaRecorder() {
  if (!voiceInputStream || !isVoiceInputStreamActive()) {
    return false;
  }
  stopVoiceVadMonitor();
  const mimeType = resolveAndroidRecorderMimeType();
  let recorder;
  try {
    recorder = mimeType
      ? new MediaRecorder(voiceInputStream, { mimeType })
      : new MediaRecorder(voiceInputStream);
  } catch (_error) {
    return false;
  }
  androidRecordedChunks = [];
  androidMediaRecorder = recorder;
  androidCaptureState = "recording";
  androidCaptureStartedAt = Date.now();
  androidSilenceAfterSpeechAt = 0;
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      androidRecordedChunks.push(event.data);
    }
  };
  recorder.onstop = onAndroidRecorderStop;
  recorder.onerror = () => {
    abortAndroidCapture();
    resumeAndroidVadAfterCapture();
  };
  try {
    recorder.start(250);
  } catch (_error) {
    abortAndroidCapture();
    return false;
  }
  microphoneReady = true;
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
  if (typeof renderState === "function") {
    renderState();
  }
  return true;
}

function androidVadShouldCaptureSpeech(level) {
  if (androidTapListenForced) {
    return true;
  }
  return level >= VAD_SPEECH_THRESHOLD;
}

function shouldRunAndroidPiSttListening() {
  return usesAndroidPiStt() && voiceModeEnabled && !recognitionPaused;
}

function androidPiSttMonitorTick() {
  voiceVadFrame = null;
  if (!shouldRunAndroidPiSttListening()) {
    return;
  }
  if (shouldPauseWakeWordListening()) {
    voiceVadFrame = requestAnimationFrame(androidPiSttMonitorTick);
    return;
  }
  if (androidTranscribeInFlight || androidCaptureState === "transcribing") {
    voiceVadFrame = requestAnimationFrame(androidPiSttMonitorTick);
    return;
  }
  if (!voiceInputStream || !isVoiceInputStreamActive()) {
    return;
  }
  const level = measureMicInputLevel();
  const now = Date.now();

  if (androidCaptureState === "recording") {
    const elapsed = now - androidCaptureStartedAt;
    if (level < VAD_SPEECH_THRESHOLD) {
      if (!androidSilenceAfterSpeechAt) {
        androidSilenceAfterSpeechAt = now;
      } else if (now - androidSilenceAfterSpeechAt >= ANDROID_UTTERANCE_END_SILENCE_MS) {
        void finishAndroidRecording();
        return;
      }
    } else {
      androidSilenceAfterSpeechAt = 0;
    }
    if (elapsed >= ANDROID_UTTERANCE_MAX_MS) {
      void finishAndroidRecording();
      return;
    }
    voiceVadFrame = requestAnimationFrame(androidPiSttMonitorTick);
    return;
  }

  if (androidVadShouldCaptureSpeech(level)) {
    if (!voiceVadSpeechHoldStart) {
      voiceVadSpeechHoldStart = now;
    } else if (now - voiceVadSpeechHoldStart >= VAD_SPEECH_HOLD_MS) {
      if (!isSpeechRecognitionPrimed() && !androidTapListenForced) {
        voiceVadSpeechHoldStart = 0;
        voiceVadFrame = requestAnimationFrame(androidPiSttMonitorTick);
        return;
      }
      voiceVadSpeechHoldStart = 0;
      if (startAndroidMediaRecorder()) {
        voiceVadFrame = requestAnimationFrame(androidPiSttMonitorTick);
        return;
      }
    }
  } else if (!androidTapListenForced) {
    voiceVadSpeechHoldStart = 0;
  }

  voiceVadFrame = requestAnimationFrame(androidPiSttMonitorTick);
}

function startAndroidPiSttMonitor() {
  if (!shouldRunAndroidPiSttListening()) {
    return;
  }
  if (!voiceInputStream || !isVoiceInputStreamActive()) {
    return;
  }
  if (androidTranscribeInFlight || androidCaptureState === "recording") {
    return;
  }
  stopVoiceVadMonitor();
  if (!ensureVoiceVadAnalyser()) {
    return;
  }
  void resumeVoiceVadContext();
  voiceVadSpeechHoldStart = 0;
  voiceVadFrame = requestAnimationFrame(androidPiSttMonitorTick);
}

async function primeAndroidVoiceCaptureFromGesture() {
  if (!voiceModeEnabled || !usesAndroidPiStt()) {
    return false;
  }
  resumeWakeListening("manual");
  const streamReady = await ensureVoiceInputStream();
  if (!streamReady) {
    return false;
  }
  microphoneReady = true;
  markSpeechRecognitionPrimed();
  startAndroidPiSttMonitor();
  return true;
}

async function beginAndroidTapListenSession() {
  const ready = await primeAndroidVoiceCaptureFromGesture();
  if (!ready) {
    return false;
  }
  androidTapListenForced = true;
  voiceVadSpeechHoldStart = Date.now();
  if (!startAndroidMediaRecorder()) {
    androidTapListenForced = false;
    return false;
  }
  return true;
}

function startAndroidListeningFromSource(options = {}) {
  const source = String(options.source || "gesture").trim();
  if (source === "gesture") {
    void primeAndroidVoiceCaptureFromGesture();
    return;
  }
  startAndroidPiSttMonitor();
}

function stopAndroidPiSttCapture() {
  abortAndroidCapture();
  androidTranscribeInFlight = false;
}

function formatDebugAndroidPiSttMode() {
  if (!usesAndroidPiStt() || !voiceModeEnabled) {
    return "n/a";
  }
  if (androidTranscribeInFlight || androidCaptureState === "transcribing") {
    return "transcribing";
  }
  if (androidCaptureState === "recording") {
    return "recording";
  }
  if (wakeCommandArmed && isWakeCommandListenActive()) {
    return "wakeArmed";
  }
  if (shouldPauseWakeWordListening()) {
    return "paused";
  }
  if (!isSpeechRecognitionPrimed()) {
    return "needsTap";
  }
  if (voiceVadFrame !== null || isVoiceInputStreamActive()) {
    return "watching";
  }
  return "needsTap";
}

window.beginAndroidTapListenSession = beginAndroidTapListenSession;
window.formatDebugAndroidPiSttMode = formatDebugAndroidPiSttMode;