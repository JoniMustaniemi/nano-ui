const ANDROID_IDLE_UTTERANCE_END_SILENCE_MS = 650;
const ANDROID_IDLE_UTTERANCE_MAX_MS = 3000;
const ANDROID_IDLE_MIN_RECORD_MS_BEFORE_SILENCE_END = 500;
const ANDROID_UTTERANCE_END_SILENCE_MS = 1000;
const ANDROID_ARMED_UTTERANCE_END_SILENCE_MS = 800;
const ANDROID_UTTERANCE_MAX_MS = 12000;
const ANDROID_TRANSCRIBE_MIN_MS = 550;
const ANDROID_ARMED_MIN_RECORD_MS_BEFORE_SILENCE_END = 400;
const ANDROID_COMMAND_MIN_MS = 700;
const ANDROID_POST_WAKE_ACK_COMMAND_DELAY_MS = 300;
const ANDROID_USE_VOICE_COMMAND_API = false;
let androidLastTranscribeMs = 0;

function recordAndroidTranscribeMs(durationMs) {
  androidLastTranscribeMs = Math.max(0, Number(durationMs) || 0);
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
}
const ANDROID_VAD_START_HOLD_MS = 90;
const ANDROID_MIN_RECORD_MS_BEFORE_SILENCE_END = 1200;

let androidMediaRecorder = null;
let androidRecordedChunks = [];
let androidCaptureState = "idle";
let androidCaptureStartedAt = 0;
let androidSilenceAfterSpeechAt = 0;
let androidTranscribeInFlight = false;
let androidRecordingHeardSpeech = false;
let androidRecordingSpeechStartedAt = 0;
let androidRecordingRequireSpeechBeforeEnd = false;
let androidVoiceTapUiRefreshPending = false;
let androidTranscribeAckAnnounced = false;
let androidTranscribeAckPhrase = "";
let androidCaptureWakeArmed = false;
let androidRecordingCommandPhase = false;
let androidVoicePhase = "idle";
let androidAwaitCommandUntil = 0;
let androidLastSubmitDebug = "—";
let androidCommandCaptureScheduled = false;
let androidVoiceCommandUploadActive = false;
let androidWakeSessionOpen = false;

function setAndroidLastSubmitDebug(status, reason) {
  const label = String(status || "").trim();
  const detail = String(reason || "").trim();
  androidLastSubmitDebug = detail ? `${label}: ${detail}` : label || "—";
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
}

function refreshAndroidAwaitCommand() {
  if (!usesAndroidPiStt()) {
    return;
  }
  androidAwaitCommandUntil = Date.now() + ANDROID_AWAIT_COMMAND_MS;
}

function androidAcceptsBareCommand() {
  return usesAndroidPiStt() && androidAwaitCommandUntil > Date.now();
}

function formatDebugAndroidAwaitCommandSec() {
  if (!androidAcceptsBareCommand()) {
    return "";
  }
  const remainingMs = androidAwaitCommandUntil - Date.now();
  if (remainingMs <= 0) {
    return "";
  }
  return (remainingMs / 1000).toFixed(1);
}

function formatDebugAndroidVoicePhase() {
  return usesAndroidPiStt() ? androidVoicePhase : "n/a";
}

function isAndroidVoicePhaseIdle() {
  return androidVoicePhase === "idle";
}

function isAndroidVoicePhaseCommand() {
  return androidVoicePhase === "command";
}

function markAndroidWakeSessionOpen() {
  androidWakeSessionOpen = true;
}

function closeAndroidWakeSession() {
  androidWakeSessionOpen = false;
}

function maybeCloseAndroidWakeSession() {
  if (wakeCommandArmed) {
    return;
  }
  if (androidAcceptsBareCommand()) {
    return;
  }
  if (typeof postWakeVoiceSubmitUntil !== "undefined" && postWakeVoiceSubmitUntil > Date.now()) {
    return;
  }
  androidWakeSessionOpen = false;
}

function androidWakeSessionIsOpen() {
  return androidWakeSessionOpen;
}

function androidIsPostWakeVoiceCapture(captureWakeArmed = false) {
  if (!androidWakeSessionOpen) {
    return false;
  }
  return (
    captureWakeArmed ||
    wakeCommandArmed ||
    androidAcceptsBareCommand() ||
    (typeof isPostWakeVoiceSubmitEligible === "function" && isPostWakeVoiceSubmitEligible())
  );
}

function enterAndroidWakeAckPhase() {
  if (!usesAndroidPiStt()) {
    return;
  }
  markAndroidWakeSessionOpen();
  androidVoicePhase = "wakeAck";
  androidCommandCaptureScheduled = false;
  refreshAndroidAwaitCommand();
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
}

function enterAndroidCommandPhase() {
  if (!usesAndroidPiStt()) {
    return;
  }
  if (!androidIsPostWakeVoiceCapture(false)) {
    return;
  }
  if (androidVoicePhase === "command" || androidVoicePhase === "processing") {
    return;
  }
  androidVoicePhase = "command";
  androidCommandCaptureScheduled = false;
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
  startAndroidCommandCapture();
}

function enterAndroidProcessingPhase() {
  if (!usesAndroidPiStt()) {
    return;
  }
  androidVoicePhase = "processing";
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
}

function resetAndroidVoiceSessionPhase() {
  androidVoicePhase = "idle";
  if (wakeCommandArmed) {
    refreshAndroidAwaitCommand();
  } else {
    androidAwaitCommandUntil = 0;
  }
  androidCommandCaptureScheduled = false;
  androidVoiceCommandUploadActive = false;
  androidRecordingCommandPhase = false;
  maybeCloseAndroidWakeSession();
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
}

function androidShouldDeliverIdleTranscript() {
  return androidIsPostWakeVoiceCapture(false);
}

function androidShouldUseVoiceCommandApi(captureWakeArmed = false) {
  if (!ANDROID_USE_VOICE_COMMAND_API) {
    return false;
  }
  if (androidIsPostWakeVoiceCapture(captureWakeArmed)) {
    return false;
  }
  return false;
}

function androidShouldUsePendingCommandPipeline() {
  return (
    androidShouldDeliverIdleTranscript() ||
    isAndroidVoicePhaseCommand() ||
    androidRecordingCommandPhase
  );
}

function shouldRetainAndroidCommandSession() {
  if (wakeCommandArmed) {
    return true;
  }
  if (androidAcceptsBareCommand()) {
    return true;
  }
  if (typeof isPostWakeVoiceSubmitEligible === "function" && isPostWakeVoiceSubmitEligible()) {
    return true;
  }
  const pending = String(typeof pendingVoiceBuffer !== "undefined" ? pendingVoiceBuffer : "").trim();
  if (pending) {
    return true;
  }
  if (typeof pendingVoiceSubmitTimer !== "undefined" && pendingVoiceSubmitTimer !== null) {
    return true;
  }
  return false;
}

function resumeAndroidCommandPhaseAfterTranscribe() {
  if (!usesAndroidPiStt()) {
    resetAndroidVoiceSessionPhase();
    return;
  }
  if (shouldRetainAndroidCommandSession()) {
    androidVoicePhase = "command";
    androidCommandCaptureScheduled = false;
    androidVoiceCommandUploadActive = false;
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
    return;
  }
  resetAndroidVoiceSessionPhase();
}

function scheduleEnterAndroidCommandPhaseAfterWakeAck() {
  if (!usesAndroidPiStt() || !wakeCommandArmed) {
    if (wakeCommandArmed) {
      enterAndroidCommandPhase();
    }
    return;
  }
  window.setTimeout(() => {
    if (!wakeCommandArmed || wakeAckInFlight) {
      return;
    }
    enterAndroidCommandPhase();
  }, ANDROID_POST_WAKE_ACK_COMMAND_DELAY_MS);
}

async function submitAndroidVoiceText(transcript) {
  const raw = String(transcript || "").trim();
  if (!raw) {
    setAndroidLastSubmitDebug("skipped", "empty transcript");
    return false;
  }
  if (!androidShouldDeliverIdleTranscript()) {
    setAndroidLastSubmitDebug("skipped", "not awaiting command");
    return false;
  }
  let message = raw;
  if (typeof normalizeArmedVoiceCommand === "function") {
    message = normalizeArmedVoiceCommand(raw) || "";
  }
  if (!message) {
    setAndroidLastSubmitDebug("skipped", "no command text");
    return false;
  }
  if (typeof submitMessage !== "function") {
    setAndroidLastSubmitDebug("error", "submit unavailable");
    return false;
  }
  if (typeof suspendWakeListening === "function") {
    suspendWakeListening("request");
  }
  try {
    await submitMessage(message, "voice");
    setAndroidLastSubmitDebug("ok", "text");
    resetAndroidVoiceSessionPhase();
    return true;
  } catch (_error) {
    setAndroidLastSubmitDebug("error", "text submit failed");
    return false;
  } finally {
    if (typeof resumeWakeListening === "function") {
      resumeWakeListening("request");
    }
    if (typeof syncWakeListening === "function") {
      syncWakeListening();
    }
  }
}

function usesAndroidPiStt() {
  return typeof isAndroidVoiceDevice === "function" && isAndroidVoiceDevice();
}

function shouldAndroidIdlePiSttCapture() {
  if (!isAndroidVoicePhaseIdle()) {
    return false;
  }
  if (typeof isAndroidKwsPrimaryWake === "function" && isAndroidKwsPrimaryWake()) {
    return false;
  }
  return true;
}

function resolveAndroidUtteranceEndSilenceMs() {
  if (androidRecordingCommandPhase || wakeCommandArmed) {
    return ANDROID_ARMED_UTTERANCE_END_SILENCE_MS;
  }
  if (shouldAndroidIdlePiSttCapture()) {
    return ANDROID_IDLE_UTTERANCE_END_SILENCE_MS;
  }
  return ANDROID_UTTERANCE_END_SILENCE_MS;
}

function resolveAndroidMinRecordMsBeforeSilenceEnd() {
  if (androidRecordingCommandPhase) {
    if (!androidRecordingHeardSpeech) {
      return ANDROID_COMMAND_MIN_MS;
    }
    return ANDROID_ARMED_MIN_RECORD_MS_BEFORE_SILENCE_END;
  }
  if (wakeCommandArmed) {
    return ANDROID_ARMED_MIN_RECORD_MS_BEFORE_SILENCE_END;
  }
  if (shouldAndroidIdlePiSttCapture()) {
    return ANDROID_IDLE_MIN_RECORD_MS_BEFORE_SILENCE_END;
  }
  return ANDROID_MIN_RECORD_MS_BEFORE_SILENCE_END;
}

function resolveAndroidUtteranceMaxMs() {
  if (wakeCommandArmed) {
    return ANDROID_UTTERANCE_MAX_MS;
  }
  if (shouldAndroidIdlePiSttCapture()) {
    return ANDROID_IDLE_UTTERANCE_MAX_MS;
  }
  return ANDROID_UTTERANCE_MAX_MS;
}

function resolveAndroidVadStartHoldMs() {
  if (wakeCommandArmed && isWakeCommandListenActive()) {
    return 0;
  }
  return ANDROID_VAD_START_HOLD_MS;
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
  androidRecordingHeardSpeech = false;
  androidRecordingSpeechStartedAt = 0;
  androidRecordingRequireSpeechBeforeEnd = false;
  androidRecordedChunks = [];
  androidCaptureWakeArmed = false;
  androidRecordingCommandPhase = false;
}

function abortAndroidCapture() {
  stopAndroidMediaRecorder();
  resetAndroidCaptureState();
}

function isAndroidPiNoSpeechDetail(detail) {
  const text = String(detail || "").trim().toLowerCase();
  return text.includes("no speech detected");
}

function maybeRefreshAndroidVoiceTapUi() {
  if (!androidVoiceTapUiRefreshPending) {
    return;
  }
  if (typeof androidVoiceNeedsUserTap === "function" && androidVoiceNeedsUserTap()) {
    return;
  }
  androidVoiceTapUiRefreshPending = false;
  if (typeof refreshVoiceModeUiAfterMicConnect === "function") {
    refreshVoiceModeUiAfterMicConnect();
  } else if (typeof renderState === "function") {
    renderState();
  }
}

function ensureAndroidPiSttMonitorTick() {
  if (!shouldRunAndroidPiSttListening()) {
    return;
  }
  if (voiceVadFrame !== null) {
    return;
  }
  if (!voiceInputStream || !isVoiceInputStreamActive()) {
    return;
  }
  if (!ensureVoiceVadAnalyser()) {
    return;
  }
  void resumeVoiceVadContext();
  voiceVadFrame = requestAnimationFrame(androidPiSttMonitorTick);
  maybeRefreshAndroidVoiceTapUi();
}

function mixAudioBufferToMono(audioBuffer) {
  if (audioBuffer.numberOfChannels === 1) {
    return audioBuffer;
  }
  const { length, sampleRate, numberOfChannels } = audioBuffer;
  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const offline = new OfflineCtx(1, length, sampleRate);
  const mono = offline.createBuffer(1, length, sampleRate);
  const output = mono.getChannelData(0);
  for (let channel = 0; channel < numberOfChannels; channel += 1) {
    const input = audioBuffer.getChannelData(channel);
    for (let index = 0; index < length; index += 1) {
      output[index] += input[index] / numberOfChannels;
    }
  }
  return mono;
}

async function resampleAudioBufferTo16kMono(audioBuffer) {
  const mono = mixAudioBufferToMono(audioBuffer);
  const targetRate = 16000;
  const frameCount = Math.max(1, Math.ceil(mono.duration * targetRate));
  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const offline = new OfflineCtx(1, frameCount, targetRate);
  const source = offline.createBufferSource();
  source.buffer = mono;
  source.connect(offline.destination);
  source.start(0);
  return offline.startRendering();
}

function encodeAudioBufferAsWav16(audioBuffer) {
  const channel = audioBuffer.getChannelData(0);
  const dataBytes = channel.length * 2;
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeString = (offset, value) => {
    for (let index = 0; index < value.length; index += 1) {
      view.setUint8(offset + index, value.charCodeAt(index));
    }
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, audioBuffer.sampleRate, true);
  view.setUint32(28, audioBuffer.sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, dataBytes, true);
  const pcm = new Int16Array(channel.length);
  for (let index = 0; index < channel.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, channel[index]));
    pcm[index] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  return new Blob([header, pcm], { type: "audio/wav" });
}

async function prepareAndroidTranscribeBlob(mediaBlob) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!mediaBlob || mediaBlob.size < 1) {
    return null;
  }
  if ((mediaBlob.type || "").includes("wav")) {
    return mediaBlob;
  }
  if (!AudioCtx) {
    if (typeof setDebugVoiceError === "function") {
      setDebugVoiceError("audio-context-unavailable");
    }
    return null;
  }
  let context = null;
  try {
    const arrayBuffer = await mediaBlob.arrayBuffer();
    context = new AudioCtx();
    const decoded = await context.decodeAudioData(arrayBuffer.slice(0));
    const resampled = await resampleAudioBufferTo16kMono(decoded);
    return encodeAudioBufferAsWav16(resampled);
  } catch (_error) {
    if (typeof setDebugVoiceError === "function") {
      setDebugVoiceError("audio-decode-failed");
    }
    return null;
  } finally {
    if (context) {
      void context.close().catch(() => undefined);
    }
  }
}

async function postAndroidVoiceCommandBlob(blob) {
  const uploadBlob = await prepareAndroidTranscribeBlob(blob);
  if (!uploadBlob) {
    throw new Error("Could not prepare audio for transcription.");
  }
  const form = new FormData();
  const mime = uploadBlob.type || blob.type || resolveAndroidRecorderMimeType() || "audio/webm";
  const extension = mime.includes("wav")
    ? "wav"
    : mime.includes("mp4")
      ? "m4a"
      : mime.includes("ogg")
        ? "ogg"
        : "webm";
  form.append("audio", uploadBlob, `utterance.${extension}`);
  const startedAt = Date.now();
  const response = await nanoFetch("/api/voice/command", {
    method: "POST",
    body: form,
  });
  recordAndroidTranscribeMs(Date.now() - startedAt);
  if (!response.ok) {
    let detail = "Voice command failed.";
    try {
      const payload = await response.json();
      detail = payload?.detail || detail;
    } catch (_error) {
      /* ignore */
    }
    throw new Error(detail);
  }
  return response.json();
}

async function transcribeAndroidAudioBlob(blob) {
  if (!blob || blob.size < 1) {
    return "";
  }
  const transcribeStartedAt = Date.now();
  const uploadBlob = await prepareAndroidTranscribeBlob(blob);
  if (!uploadBlob) {
    if (typeof reportVoiceRecognitionError === "function") {
      reportVoiceRecognitionError("audio-decode-failed");
    }
    return "";
  }
  const form = new FormData();
  const mime = uploadBlob.type || blob.type || resolveAndroidRecorderMimeType() || "audio/webm";
  const extension = mime.includes("wav")
    ? "wav"
    : mime.includes("mp4")
      ? "m4a"
      : mime.includes("ogg")
        ? "ogg"
        : "webm";
  form.append("audio", uploadBlob, `utterance.${extension}`);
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
    if (isAndroidPiNoSpeechDetail(detail)) {
      if (typeof clearDebugVoiceError === "function") {
        clearDebugVoiceError();
      }
      return "";
    }
    if (typeof setDebugVoiceError === "function") {
      setDebugVoiceError(detail);
    }
    if (typeof reportVoiceRecognitionError === "function") {
      reportVoiceRecognitionError(detail);
    }
    return "";
  }
  const data = await response.json();
  if (typeof recordAndroidTranscribeMs === "function") {
    recordAndroidTranscribeMs(Date.now() - transcribeStartedAt);
  }
  return String(data?.transcript || "").trim();
}

function androidWakeTextFromPiTranscript(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) {
    return "";
  }
  const normalizeWakeLine = (text, { detect = false } = {}) => {
    if (detect && typeof normalizeWakeTranscriptForDetection === "function") {
      return normalizeWakeTranscriptForDetection(text) || String(text || "").trim();
    }
    if (typeof normalizeWakeTranscriptText === "function") {
      return normalizeWakeTranscriptText(text) || String(text || "").trim();
    }
    return String(text || "").trim();
  };
  const strictWake =
    !wakeCommandArmed &&
    typeof shouldUseStrictAndroidWakeDetection === "function" &&
    shouldUseStrictAndroidWakeDetection();
  const fromTrimmed = strictWake
    ? trimmed
    : normalizeWakeLine(trimmed, { detect: !wakeCommandArmed });
  if (
    !wakeCommandArmed &&
    !strictWake &&
    typeof transcriptLooksLikeWakePhrase === "function" &&
    transcriptLooksLikeWakePhrase(fromTrimmed)
  ) {
    return fromTrimmed;
  }
  let merged = trimmed;
  let prior = "";
  if (typeof combinedRecentVoiceText === "function") {
    prior = combinedRecentVoiceText().trim();
    if (prior && !trimmed.toLowerCase().includes(prior.toLowerCase().slice(0, 8))) {
      merged = `${prior} ${trimmed}`.trim();
    }
  }
  if (
    !strictWake &&
    !prior &&
    /^no$/i.test(trimmed) &&
    !wakeCommandArmed &&
    !waitingForVoiceAnswer &&
    !waitingForFollowUp
  ) {
    merged = "hey no";
  }
  const fromMerged = strictWake
    ? merged
    : normalizeWakeLine(merged, { detect: !wakeCommandArmed });
  if (
    !wakeCommandArmed &&
    !strictWake &&
    typeof transcriptLooksLikeWakePhrase === "function" &&
    transcriptLooksLikeWakePhrase(fromMerged)
  ) {
    return fromMerged;
  }
  return fromMerged || fromTrimmed || trimmed;
}

async function deliverAndroidTranscript(transcript) {
  const raw = String(transcript || "").trim();
  if (!raw) {
    return;
  }
  if (typeof updateDebugVoiceSttRaw === "function") {
    updateDebugVoiceSttRaw(raw);
  }
  const usePendingPipeline = androidShouldUsePendingCommandPipeline();
  const wakeText = androidWakeTextFromPiTranscript(raw);
  if (!usePendingPipeline) {
    const debugWake =
      wakeText && wakeText.toLowerCase() !== raw.toLowerCase()
        ? `${raw} → ${wakeText}`
        : wakeText;
    tryWakeWordOnInterim(wakeText);
    updateDebugVoiceRecognition({ finalChunk: debugWake });
    setAndroidLastSubmitDebug("skipped", "idle transcribe");
    return;
  }
  pushRecentVoiceSegment(raw);
  updateDebugVoiceRecognition({ finalChunk: raw });
  setAndroidLastSubmitDebug("pending", "debounce");
  await handleVoiceTranscript(raw);
}

async function finishAndroidRecording() {
  const recorder = androidMediaRecorder;
  if (!recorder || androidCaptureState !== "recording") {
    resetAndroidCaptureState();
    return;
  }
  const elapsed = Date.now() - androidCaptureStartedAt;
  if (elapsed < ANDROID_TRANSCRIBE_MIN_MS) {
    return;
  }
  androidCaptureState = "transcribing";
  syncAndroidVoiceTranscribeUi();
  try {
    if (typeof recorder.requestData === "function") {
      recorder.requestData();
    }
  } catch (_error) {
    /* ignore */
  }
  stopAndroidMediaRecorder();
}

function onAndroidRecorderStop() {
  const chunks = androidRecordedChunks;
  const heardSpeech = androidRecordingHeardSpeech;
  const requireSpeechBeforeEnd = androidRecordingRequireSpeechBeforeEnd;
  const captureWakeArmed = androidCaptureWakeArmed;
  androidRecordedChunks = [];
  androidMediaRecorder = null;
  const startedAt = androidCaptureStartedAt;
  resetAndroidCaptureState();
  const mime = chunks[0]?.type || resolveAndroidRecorderMimeType() || "audio/webm";
  const blob = chunks.length ? new Blob(chunks, { type: mime }) : null;
  const durationMs = startedAt > 0 ? Date.now() - startedAt : 0;
  const hasTranscribableAudio =
    Boolean(blob) &&
    durationMs >= ANDROID_TRANSCRIBE_MIN_MS &&
    blob.size >= 512;
  if (requireSpeechBeforeEnd && !heardSpeech && !hasTranscribableAudio) {
    resumeAndroidVadAfterCapture();
    return;
  }
  if (!chunks.length) {
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
    resumeAndroidVadAfterCapture();
    return;
  }
  if (!hasTranscribableAudio) {
    if (captureWakeArmed || androidAcceptsBareCommand()) {
      setAndroidLastSubmitDebug("skipped", "audio too short");
      resumeAndroidCommandPhaseAfterTranscribe();
    }
    resumeAndroidVadAfterCapture();
    return;
  }
  const useVoiceCommandApi = androidShouldUseVoiceCommandApi(captureWakeArmed);
  androidTranscribeInFlight = true;
  androidVoiceCommandUploadActive = useVoiceCommandApi;
  enterAndroidProcessingPhase();
  syncAndroidVoiceTranscribeUi({ voiceCommandUpload: useVoiceCommandApi });
  void (async () => {
    try {
      if (useVoiceCommandApi && typeof completePiVoiceCommandResult === "function") {
        const result = await postAndroidVoiceCommandBlob(blob);
        const handled = await completePiVoiceCommandResult(result);
        if (handled) {
          setAndroidLastSubmitDebug("ok", "voice-command-api");
        }
        return;
      }
      const transcript = await transcribeAndroidAudioBlob(blob);
      await deliverAndroidTranscript(transcript);
    } catch (error) {
      setAndroidLastSubmitDebug("error", error?.message || "upload");
      if (typeof setDebugVoiceError === "function") {
        setDebugVoiceError("transcribe");
      }
    } finally {
      androidTranscribeInFlight = false;
      androidVoiceCommandUploadActive = false;
      syncAndroidVoiceTranscribeUi();
      resumeAndroidCommandPhaseAfterTranscribe();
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

function startAndroidCommandCapture() {
  if (!usesAndroidPiStt() || androidVoicePhase !== "command") {
    return false;
  }
  if (androidCommandCaptureScheduled || androidCaptureState === "recording" || androidTranscribeInFlight) {
    return false;
  }
  if (wakeAckInFlight || shouldPauseWakeWordListening()) {
    return false;
  }
  if (!isSpeechRecognitionPrimed()) {
    return false;
  }
  androidCommandCaptureScheduled = true;
  const started = startAndroidMediaRecorder({ commandPhaseCapture: true });
  if (!started) {
    androidCommandCaptureScheduled = false;
  }
  return started;
}

function startAndroidArmedCommandListening() {
  return startAndroidCommandCapture();
}

function scheduleAndroidArmedCommandCapture() {
  if (usesAndroidPiStt()) {
    return;
  }
  if (!isWakeCommandListenActive()) {
    return;
  }
  if (wakeAckInFlight || speakingActive) {
    return;
  }
  if (!isSpeechRecognitionPrimed()) {
    return;
  }
  startAndroidMediaRecorder({ armedCommandCapture: true });
}

function startAndroidMediaRecorder(options = {}) {
  if (!voiceInputStream || !isVoiceInputStreamActive()) {
    return false;
  }
  const requireSpeechBeforeEnd = options.requireSpeechBeforeEnd === true;
  const armedCommandCapture = options.armedCommandCapture === true;
  const commandPhaseCapture = options.commandPhaseCapture === true;
  androidCaptureWakeArmed = commandPhaseCapture || armedCommandCapture;
  androidRecordingCommandPhase = commandPhaseCapture;
  const mimeType = resolveAndroidRecorderMimeType();
  let recorder;
  const recorderOptions = { audioBitsPerSecond: 128000 };
  if (mimeType) {
    recorderOptions.mimeType = mimeType;
  }
  try {
    recorder = new MediaRecorder(voiceInputStream, recorderOptions);
  } catch (_error) {
    return false;
  }
  androidRecordedChunks = [];
  androidMediaRecorder = recorder;
  androidCaptureState = "recording";
  androidCaptureStartedAt = Date.now();
  androidSilenceAfterSpeechAt = 0;
  androidRecordingRequireSpeechBeforeEnd = commandPhaseCapture
    ? false
    : armedCommandCapture
      ? false
      : requireSpeechBeforeEnd;
  // VAD already detected speech before starting the recorder; don't rely on the
  // analyser during MediaRecorder (often reads near-zero on Android Chrome).
  androidRecordingHeardSpeech = commandPhaseCapture
    ? false
    : armedCommandCapture || !requireSpeechBeforeEnd;
  androidRecordingSpeechStartedAt = androidCaptureStartedAt;
  void resumeVoiceVadContext();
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
  ensureAndroidPiSttMonitorTick();
  return true;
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
    if (level >= VAD_SPEECH_THRESHOLD) {
      androidRecordingHeardSpeech = true;
      androidSilenceAfterSpeechAt = 0;
    } else if (
      androidRecordingCommandPhase &&
      !androidRecordingHeardSpeech &&
      elapsed < ANDROID_COMMAND_MIN_MS
    ) {
      /* command phase: hold open until min window or speech */
    } else if (
      androidRecordingCommandPhase &&
      !androidRecordingHeardSpeech &&
      elapsed >= ANDROID_COMMAND_MIN_MS
    ) {
      if (!androidSilenceAfterSpeechAt) {
        androidSilenceAfterSpeechAt = now;
      } else if (now - androidSilenceAfterSpeechAt >= resolveAndroidUtteranceEndSilenceMs()) {
        void finishAndroidRecording();
        voiceVadFrame = requestAnimationFrame(androidPiSttMonitorTick);
        return;
      }
    } else if (
      androidRecordingHeardSpeech &&
      elapsed >= resolveAndroidMinRecordMsBeforeSilenceEnd()
    ) {
      if (!androidSilenceAfterSpeechAt) {
        androidSilenceAfterSpeechAt = now;
      } else if (now - androidSilenceAfterSpeechAt >= resolveAndroidUtteranceEndSilenceMs()) {
        void finishAndroidRecording();
        voiceVadFrame = requestAnimationFrame(androidPiSttMonitorTick);
        return;
      }
    }
    if (elapsed >= resolveAndroidUtteranceMaxMs()) {
      void finishAndroidRecording();
      voiceVadFrame = requestAnimationFrame(androidPiSttMonitorTick);
      return;
    }
    voiceVadFrame = requestAnimationFrame(androidPiSttMonitorTick);
    return;
  }

  if (level >= VAD_SPEECH_THRESHOLD) {
    if (!isAndroidVoicePhaseIdle() || (!wakeCommandArmed && !shouldAndroidIdlePiSttCapture())) {
      voiceVadFrame = requestAnimationFrame(androidPiSttMonitorTick);
      return;
    }
    if (!voiceVadSpeechHoldStart) {
      voiceVadSpeechHoldStart = now;
    } else if (now - voiceVadSpeechHoldStart >= resolveAndroidVadStartHoldMs()) {
      if (!isSpeechRecognitionPrimed()) {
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
  } else {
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
  if (androidTranscribeInFlight) {
    return;
  }
  if (androidCaptureState !== "recording") {
    stopVoiceVadMonitor();
    voiceVadSpeechHoldStart = 0;
  }
  if (
    androidVoicePhase === "command" &&
    androidCaptureState !== "recording" &&
    !androidTranscribeInFlight &&
    !wakeAckInFlight
  ) {
    startAndroidCommandCapture();
  }
  ensureAndroidPiSttMonitorTick();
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
  androidVoiceTapUiRefreshPending = true;
  if (typeof startAndroidKwsMonitor === "function") {
    void startAndroidKwsMonitor();
  }
  startAndroidPiSttMonitor();
  if (typeof refreshVoiceModeUiAfterMicConnect === "function") {
    refreshVoiceModeUiAfterMicConnect();
  } else if (typeof renderState === "function") {
    renderState();
  }
  return true;
}

function startAndroidListeningFromSource(options = {}) {
  const source = String(options.source || "gesture").trim();
  if (source === "gesture") {
    void primeAndroidVoiceCaptureFromGesture().then((primed) => {
      if (!primed) {
        return;
      }
      if (typeof refreshVoiceModeUiAfterMicConnect === "function") {
        refreshVoiceModeUiAfterMicConnect();
      }
    });
    return;
  }
  startAndroidPiSttMonitor();
  if (
    typeof shouldUseAndroidWebSpeechWake === "function" &&
    shouldUseAndroidWebSpeechWake() &&
    typeof createAndStartRecognitionSession === "function" &&
    !wakeCommandArmed &&
    !wakeWordRecognition
  ) {
    createAndStartRecognitionSession("android-wake");
  }
}

function stopAndroidPiSttCapture() {
  abortAndroidCapture();
  androidTranscribeInFlight = false;
  closeAndroidWakeSession();
  resetAndroidVoiceSessionPhase();
}

function isAndroidVoiceTranscribing() {
  return androidTranscribeInFlight || androidCaptureState === "transcribing";
}

function getAndroidTranscribeAckPhrase() {
  return androidTranscribeAckPhrase;
}

async function announceAndroidVoiceTranscribe() {
  if (usesAndroidPiStt()) {
    return;
  }
  if (!isAndroidVoiceTranscribing() || androidTranscribeAckAnnounced) {
    return;
  }
  if (
    !androidVoiceCommandUploadActive &&
    typeof shouldUseStrictAndroidWakeDetection === "function" &&
    shouldUseStrictAndroidWakeDetection()
  ) {
    return;
  }
  androidTranscribeAckAnnounced = true;
  let phrase = WORKING_DETAIL_DEFAULT;
  if (typeof resolveVoiceTranscribeAckText === "function") {
    phrase = await resolveVoiceTranscribeAckText();
  } else if (typeof pickVoiceTranscribeAck === "function") {
    phrase = pickVoiceTranscribeAck();
  }
  androidTranscribeAckPhrase = phrase;
  if (typeof setAnswer === "function") {
    setAnswer(phrase, {
      animate: true,
      allowDuringWorking: true,
      isTaskAck: true,
    });
  }
  if (!androidVoiceCommandUploadActive && typeof playVoiceTranscribeAck === "function") {
    void playVoiceTranscribeAck(phrase);
  }
  syncAndroidVoiceTranscribeUi();
}

function syncAndroidVoiceTranscribeUi(options = {}) {
  if (options.voiceCommandUpload === true) {
    androidVoiceCommandUploadActive = true;
  }
  if (!isAndroidVoiceTranscribing()) {
    androidTranscribeAckAnnounced = false;
    androidTranscribeAckPhrase = "";
  } else if (!androidTranscribeAckAnnounced) {
    void announceAndroidVoiceTranscribe();
    return;
  }
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
  if (
    typeof setVoiceStatus === "function" &&
    typeof resolveVoiceModeStatusText === "function" &&
    typeof isVoiceStatusOverridden === "function" &&
    !isVoiceStatusOverridden()
  ) {
    setVoiceStatus(resolveVoiceModeStatusText());
  } else if (typeof renderState === "function") {
    renderState();
  }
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

function androidVoiceNeedsUserTap() {
  if (!usesAndroidPiStt() || !voiceModeEnabled) {
    return false;
  }
  if (androidTranscribeInFlight || androidCaptureState === "transcribing") {
    return false;
  }
  if (androidCaptureState === "recording") {
    return false;
  }
  if (wakeCommandArmed && isWakeCommandListenActive()) {
    return false;
  }
  if (shouldPauseWakeWordListening()) {
    return false;
  }
  if (
    typeof isAndroidKwsPrimaryWake === "function" &&
    isAndroidKwsPrimaryWake() &&
    isVoiceInputStreamActive()
  ) {
    return false;
  }
  if (isSpeechRecognitionPrimed()) {
    return false;
  }
  return true;
}

window.formatDebugAndroidPiSttMode = formatDebugAndroidPiSttMode;
window.isAndroidVoiceTranscribing = isAndroidVoiceTranscribing;
window.getAndroidTranscribeAckPhrase = getAndroidTranscribeAckPhrase;
window.androidVoiceNeedsUserTap = androidVoiceNeedsUserTap;
window.scheduleAndroidArmedCommandCapture = scheduleAndroidArmedCommandCapture;
window.startAndroidArmedCommandListening = startAndroidArmedCommandListening;
window.enterAndroidWakeAckPhase = enterAndroidWakeAckPhase;
window.enterAndroidCommandPhase = enterAndroidCommandPhase;
window.scheduleEnterAndroidCommandPhaseAfterWakeAck = scheduleEnterAndroidCommandPhaseAfterWakeAck;
window.shouldRetainAndroidCommandSession = shouldRetainAndroidCommandSession;
window.androidShouldUsePendingCommandPipeline = androidShouldUsePendingCommandPipeline;
window.resetAndroidVoiceSessionPhase = resetAndroidVoiceSessionPhase;
window.androidAcceptsBareCommand = androidAcceptsBareCommand;
window.androidShouldDeliverIdleTranscript = androidShouldDeliverIdleTranscript;
window.androidShouldUseVoiceCommandApi = androidShouldUseVoiceCommandApi;
window.androidIsPostWakeVoiceCapture = androidIsPostWakeVoiceCapture;
window.androidWakeSessionIsOpen = androidWakeSessionIsOpen;
window.closeAndroidWakeSession = closeAndroidWakeSession;
window.isAndroidVoicePhaseIdle = isAndroidVoicePhaseIdle;
window.isAndroidVoicePhaseCommand = isAndroidVoicePhaseCommand;
window.formatDebugAndroidVoicePhase = formatDebugAndroidVoicePhase;
window.formatDebugAndroidAwaitCommandSec = formatDebugAndroidAwaitCommandSec;
window.getAndroidLastSubmitDebug = () => androidLastSubmitDebug;