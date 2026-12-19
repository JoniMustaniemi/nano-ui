function matchWakeWordPrefix(text) {
  const trimmed =
    typeof normalizeWakeTranscriptText === "function"
      ? normalizeWakeTranscriptText(text)
      : String(text || "").trim();
  if (!trimmed) {
    return null;
  }
  const greetingMatch = trimmed.match(WAKE_WORD_PATTERN);
  if (greetingMatch) {
    return greetingMatch;
  }
  return trimmed.match(WAKE_NAME_PREFIX_PATTERN);
}
const VOICE_SEGMENT_BUFFER_MS = 3500;
const VOICE_RECOGNITION_LANG = "en-US";
const WAKE_COMMAND_GRACE_MS = 800;
const PENDING_VOICE_DEBOUNCE_MS = 900;
const MOBILE_RECOGNITION_RESTART_MIN_MS = 2500;
const VAD_SPEECH_THRESHOLD = 0.045;
const VAD_SPEECH_HOLD_MS = 280;
const SPEECH_RECOGNITION_PRIME_MS = 60000;
const ANDROID_WAKE_WINDOW_RESTART_MS = 120;

let wakeWordRecognition = null;
let speechRecognitionPrimedUntil = 0;
let voiceInputStream = null;
let recognitionPaused = false;
let wakeWordRestartTimer = null;
let pendingVoiceSubmitTimer = null;
let lastRecognitionStartAt = 0;
let lastVoiceSubmission = { text: "", at: 0 };
let wakeCommandArmed = false;
let wakeCommandArmedUntil = 0;
let wakeCommandArmedAt = 0;
let recentVoiceSegments = [];
let lastInterimWakeCheck = { text: "", at: 0 };
let pendingVoiceBuffer = "";
let voiceVadContext = null;
let voiceVadAnalyser = null;
let voiceVadBuffer = null;
let voiceVadFrame = null;
let voiceVadSpeechHoldStart = 0;
let mobileEmptyRecognitionSessions = 0;
let mobileRecognitionHadResults = false;
let wakeWordRestartScheduledDelayMs = 0;
let wakeWordRestartScheduledAt = 0;
let pendingMobileRestartDelayMs = null;
let recognitionSessionStartCount = 0;
let recognitionSessionEndCount = 0;
let lastRecognitionEndAt = 0;
const wakeListeningSuspendReasons = new Set();

const VOICE_UNSUPPORTED_MESSAGE =
  "Voice commands require Chrome or Safari. This browser does not support speech recognition yet.";
const VOICE_INSECURE_CONTEXT_MESSAGE =
  "Voice commands require a secure connection (HTTPS).";

function getSpeechRecognitionConstructor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function isVoiceRecognitionSupported() {
  if (!window.isSecureContext) {
    return false;
  }
  return Boolean(getSpeechRecognitionConstructor());
}

function isCoarsePointerDevice() {
  try {
    if (window.matchMedia("(pointer: coarse)").matches) {
      return true;
    }
    return window.matchMedia("(any-pointer: coarse)").matches;
  } catch (_error) {
    return false;
  }
}

function isAndroidVoiceDevice() {
  try {
    return /Android/i.test(navigator.userAgent || "");
  } catch (_error) {
    return false;
  }
}

function isMobileVoiceDevice() {
  if (isAndroidVoiceDevice()) {
    return true;
  }
  return isCoarsePointerDevice();
}

function usesAndroidVadListening() {
  // Start SpeechRecognition only after VAD hears speech so idle Android sessions
  // do not loop recognition.start/stop (OS double-beep). Release getUserMedia
  // before each recognition session — Android cannot share the mic.
  return isAndroidVoiceDevice();
}

function isSpeechRecognitionPrimed() {
  return speechRecognitionPrimedUntil > Date.now();
}

function markSpeechRecognitionPrimed() {
  speechRecognitionPrimedUntil = Date.now() + SPEECH_RECOGNITION_PRIME_MS;
}

function shouldUseRecognitionContinuous() {
  if (usesAndroidVadListening()) {
    return false;
  }
  return !isMobileVoiceDevice();
}

function formatDebugAndroidVoiceMode() {
  if (!usesAndroidVadListening() || !voiceModeEnabled) {
    return "n/a";
  }
  if (wakeCommandArmed && typeof isWakeCommandListenActive === "function" && isWakeCommandListenActive()) {
    return "wakeArmed";
  }
  if (wakeWordRecognition) {
    return "recognizing";
  }
  if (shouldPauseWakeWordListening()) {
    return "paused";
  }
  if (!isSpeechRecognitionPrimed()) {
    return "needsTap";
  }
  if (voiceVadFrame !== null) {
    return "watching";
  }
  if (typeof isVoiceInputStreamActive === "function" && isVoiceInputStreamActive()) {
    return "watching";
  }
  return "needsTap";
}

function shouldKeepRecognitionAliveDuringSubmit() {
  return false;
}

function suspendWakeListening(reason) {
  const key = String(reason || "").trim();
  if (!key) {
    return;
  }
  wakeListeningSuspendReasons.add(key);
  if (key === "manual") {
    recognitionPaused = true;
  }
  if (isWakeListeningSuspended()) {
    clearWakeWordRestartTimer();
    pendingMobileRestartDelayMs = null;
    if (wakeWordRecognition) {
      stopWakeWordRecognitionOnly();
    }
    stopVoiceVadMonitor();
  }
  syncWakeListening();
}

function resumeWakeListening(reason) {
  const key = String(reason || "").trim();
  if (!key) {
    return;
  }
  wakeListeningSuspendReasons.delete(key);
  if (key === "manual") {
    recognitionPaused = false;
  }
  syncWakeListening();
}

function isWakeListeningSuspended() {
  return wakeListeningSuspendReasons.size > 0;
}

function getWakeListeningSuspendReasons() {
  return Array.from(wakeListeningSuspendReasons);
}

function clearWakeListeningSuspensions() {
  wakeListeningSuspendReasons.clear();
  recognitionPaused = false;
  pendingMobileRestartDelayMs = null;
  clearWakeWordRestartTimer();
}

function setVoiceInputStreamMuted(muted) {
  if (!voiceInputStream) {
    return;
  }
  for (const track of voiceInputStream.getAudioTracks()) {
    track.enabled = !muted;
  }
}

function releaseAndroidMicForRecognition() {
  stopVoiceVadMonitor();
  stopVoiceInputStream();
  microphoneReady = false;
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
}

function resumeAndroidVadListeningAfterRecognition() {
  if (!usesAndroidVadListening()) {
    return;
  }
  void (async () => {
    if (!voiceModeEnabled || recognitionPaused || shouldPauseWakeWordListening()) {
      return;
    }
    const streamReady = await ensureVoiceInputStream();
    if (!streamReady) {
      return;
    }
    microphoneReady = true;
    syncWakeListening();
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
  })();
}

async function resumeAndroidMicAfterWakeAck() {
  if (!usesAndroidVadListening() || !voiceModeEnabled) {
    syncWakeListening();
    return;
  }
  if (!shouldPauseWakeWordListening() && typeof isVoiceInputStreamActive === "function") {
    if (!isVoiceInputStreamActive()) {
      const streamReady = await ensureVoiceInputStream();
      if (streamReady) {
        microphoneReady = true;
      }
    }
  }
  if (
    wakeCommandArmed &&
    typeof isWakeCommandListenActive === "function" &&
    isWakeCommandListenActive() &&
    beginRecognitionSession({ source: "wakeWindow" })
  ) {
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
    return;
  }
  syncWakeListening();
}

function measureMicInputLevel() {
  if (!voiceVadAnalyser || !voiceVadBuffer) {
    return 0;
  }
  voiceVadAnalyser.getByteTimeDomainData(voiceVadBuffer);
  let sum = 0;
  for (let index = 0; index < voiceVadBuffer.length; index += 1) {
    const sample = (voiceVadBuffer[index] - 128) / 128;
    sum += sample * sample;
  }
  return Math.min(1, Math.sqrt(sum / voiceVadBuffer.length) * 4.0);
}

function ensureVoiceVadAnalyser() {
  if (voiceVadAnalyser) {
    return voiceVadAnalyser;
  }
  if (!voiceInputStream || !isVoiceInputStreamActive()) {
    return null;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }
  voiceVadContext = new AudioCtx();
  const source = voiceVadContext.createMediaStreamSource(voiceInputStream);
  voiceVadAnalyser = voiceVadContext.createAnalyser();
  voiceVadAnalyser.fftSize = 512;
  voiceVadAnalyser.smoothingTimeConstant = 0.75;
  source.connect(voiceVadAnalyser);
  voiceVadBuffer = new Uint8Array(voiceVadAnalyser.fftSize);
  return voiceVadAnalyser;
}

async function resumeVoiceVadContext() {
  ensureVoiceVadAnalyser();
  if (voiceVadContext && voiceVadContext.state === "suspended") {
    await voiceVadContext.resume();
  }
}

function stopVoiceVadMonitor() {
  if (voiceVadFrame !== null) {
    cancelAnimationFrame(voiceVadFrame);
    voiceVadFrame = null;
  }
  voiceVadSpeechHoldStart = 0;
}

function teardownVoiceVadAnalyser() {
  stopVoiceVadMonitor();
  voiceVadAnalyser = null;
  voiceVadBuffer = null;
  if (voiceVadContext) {
    void voiceVadContext.close().catch(() => undefined);
    voiceVadContext = null;
  }
}

function vadMonitorTick() {
  voiceVadFrame = null;
  if (!usesAndroidVadListening() || !voiceModeEnabled || recognitionPaused) {
    return;
  }
  if (wakeWordRecognition || shouldPauseWakeWordListening()) {
    voiceVadSpeechHoldStart = 0;
    voiceVadFrame = requestAnimationFrame(vadMonitorTick);
    return;
  }
  const level = measureMicInputLevel();
  const now = Date.now();
  if (level >= VAD_SPEECH_THRESHOLD) {
    if (!voiceVadSpeechHoldStart) {
      voiceVadSpeechHoldStart = now;
    } else if (now - voiceVadSpeechHoldStart >= VAD_SPEECH_HOLD_MS) {
      stopVoiceVadMonitor();
      void startWakeWordRecognitionFromVad();
      return;
    }
  } else {
    voiceVadSpeechHoldStart = 0;
  }
  voiceVadFrame = requestAnimationFrame(vadMonitorTick);
}

async function startWakeWordRecognitionFromVad() {
  if (!usesAndroidVadListening() || wakeWordRecognition || shouldPauseWakeWordListening()) {
    return;
  }
  if (!beginRecognitionSession({ source: "vad" })) {
    startVoiceVadMonitor();
  }
}

function startWakeWordRecognitionFromUserGesture() {
  return beginRecognitionSession({ source: "gesture" });
}

function startVoiceVadMonitor() {
  if (!usesAndroidVadListening() || !voiceModeEnabled || recognitionPaused) {
    return;
  }
  if (!voiceInputStream || !isVoiceInputStreamActive()) {
    return;
  }
  if (wakeWordRecognition || shouldPauseWakeWordListening()) {
    return;
  }
  stopVoiceVadMonitor();
  if (!ensureVoiceVadAnalyser()) {
    return;
  }
  void resumeVoiceVadContext();
  voiceVadSpeechHoldStart = 0;
  voiceVadFrame = requestAnimationFrame(vadMonitorTick);
}

function ensureWakeWordListeningActive() {
  syncWakeListening();
}

function resetWakeCommandWindow() {
  const hadWakeCommand = waitingForWakeCommand;
  wakeCommandArmed = false;
  wakeCommandArmedUntil = 0;
  wakeCommandArmedAt = 0;
  waitingForWakeCommand = false;
  if (hadWakeCommand && typeof renderState === "function") {
    renderState();
  }
}

function shouldPauseWakeWordListening() {
  if (!voiceModeEnabled || isWakeListeningSuspended()) {
    return true;
  }
  if (typeof getActiveViewSession === "function" && getActiveViewSession() === "drive") {
    return true;
  }
  if (requestInFlight || countdownCreateInFlight || stopwatchCreateInFlight) {
    return true;
  }
  if (speakingActive && !isWakeCommandListenActive()) {
    return true;
  }
  return false;
}

function getRecognitionPauseReason() {
  if (!voiceModeEnabled) {
    return "";
  }
  const suspended = getWakeListeningSuspendReasons();
  if (suspended.length) {
    return suspended.join(", ");
  }
  if (typeof getActiveViewSession === "function" && getActiveViewSession() === "drive") {
    return "drive view";
  }
  if (requestInFlight) {
    return "request";
  }
  if (speakingActive) {
    return "speaking";
  }
  if (countdownCreateInFlight) {
    return "timer";
  }
  if (stopwatchCreateInFlight) {
    return "stopwatch";
  }
  return "";
}

function getDebugRecognitionSessionCounts() {
  const now = Date.now();
  return {
    starts: recognitionSessionStartCount,
    ends: recognitionSessionEndCount,
    msSinceStart: lastRecognitionStartAt > 0 ? now - lastRecognitionStartAt : null,
    msSinceEnd: lastRecognitionEndAt > 0 ? now - lastRecognitionEndAt : null,
  };
}

function getDebugMobileRecognitionBackoff() {
  if (!isMobileVoiceDevice()) {
    return { emptySessions: 0, restartInMs: null, suspendReasons: getWakeListeningSuspendReasons() };
  }
  let restartInMs = null;
  if (wakeWordRestartTimer !== null && wakeWordRestartScheduledAt > 0) {
    restartInMs = Math.max(
      0,
      wakeWordRestartScheduledAt + wakeWordRestartScheduledDelayMs - Date.now(),
    );
  }
  return {
    emptySessions: mobileEmptyRecognitionSessions,
    restartInMs,
    suspendReasons: getWakeListeningSuspendReasons(),
  };
}

function primeVoiceRecognitionFromUserGesture() {
  if (!voiceModeEnabled) {
    return false;
  }
  resumeWakeListening("manual");
  if (shouldPauseWakeWordListening()) {
    return Boolean(wakeWordRecognition);
  }
  if (usesAndroidVadListening() && !wakeWordRecognition) {
    if (beginRecognitionSession({ source: "gesture" })) {
      return true;
    }
  }
  syncWakeListening();
  return Boolean(wakeWordRecognition);
}

function getDebugRecognitionStatus() {
  if (!voiceModeEnabled) {
    return "off";
  }
  if (shouldPauseWakeWordListening()) {
    const reason = getRecognitionPauseReason();
    return reason ? `paused (${reason})` : "paused";
  }
  if (wakeWordRecognition) {
    return "active";
  }
  if (usesAndroidVadListening() && voiceVadFrame !== null) {
    return "watching";
  }
  return "starting";
}

function clearWakeWordRestartTimer() {
  if (wakeWordRestartTimer !== null) {
    window.clearTimeout(wakeWordRestartTimer);
    wakeWordRestartTimer = null;
  }
  wakeWordRestartScheduledDelayMs = 0;
  wakeWordRestartScheduledAt = 0;
}

function stopWakeWordRecognitionOnly() {
  if (!wakeWordRecognition) {
    return;
  }
  try {
    wakeWordRecognition.stop();
  } catch (_error) {
    return;
  }
  wakeWordRecognition = null;
}

function stopWakeWordRecognition() {
  clearWakeWordRestartTimer();
  stopWakeWordRecognitionOnly();
}

function syncWakeListening() {
  if (!voiceModeEnabled) {
    clearWakeWordRestartTimer();
    pendingMobileRestartDelayMs = null;
    stopWakeWordRecognitionOnly();
    stopVoiceVadMonitor();
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
    return;
  }
  if (shouldPauseWakeWordListening()) {
    if (isWakeListeningSuspended() || !voiceModeEnabled) {
      clearWakeWordRestartTimer();
      pendingMobileRestartDelayMs = null;
    }
    if (wakeWordRecognition) {
      stopWakeWordRecognitionOnly();
    }
    stopVoiceVadMonitor();
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
    return;
  }
  if (wakeWordRecognition) {
    return;
  }
  if (usesAndroidVadListening()) {
    if (
      wakeCommandArmed &&
      typeof isWakeCommandListenActive === "function" &&
      isWakeCommandListenActive() &&
      beginRecognitionSession({ source: "wakeWindow" })
    ) {
      if (typeof syncDebugNanoState === "function") {
        syncDebugNanoState();
      }
      return;
    }
    if (typeof isVoiceInputStreamActive === "function" && !isVoiceInputStreamActive()) {
      resumeAndroidVadListeningAfterRecognition();
      return;
    }
    startVoiceVadMonitor();
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
    return;
  }
  if (beginRecognitionSession({ source: "desktop" })) {
    return;
  }
  const fallbackDelay =
    pendingMobileRestartDelayMs ??
    (isMobileVoiceDevice() ? MOBILE_RECOGNITION_RESTART_MIN_MS : 300);
  pendingMobileRestartDelayMs = null;
  scheduleWakeWordRestart(fallbackDelay);
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
}

function attemptResumeWakeWordListening() {
  syncWakeListening();
}

function scheduleWakeWordRestart(delayMs = 300) {
  if (shouldPauseWakeWordListening()) {
    return;
  }
  clearWakeWordRestartTimer();
  if (!voiceModeEnabled) {
    return;
  }
  if (isMobileVoiceDevice()) {
    const sinceLastStart = Date.now() - lastRecognitionStartAt;
    const minDelay = Math.max(delayMs, MOBILE_RECOGNITION_RESTART_MIN_MS);
    if (sinceLastStart < MOBILE_RECOGNITION_RESTART_MIN_MS) {
      delayMs = Math.max(minDelay, MOBILE_RECOGNITION_RESTART_MIN_MS - sinceLastStart);
    } else {
      delayMs = minDelay;
    }
  }
  wakeWordRestartScheduledDelayMs = delayMs;
  wakeWordRestartScheduledAt = Date.now();
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
  wakeWordRestartTimer = window.setTimeout(() => {
    wakeWordRestartTimer = null;
    wakeWordRestartScheduledDelayMs = 0;
    wakeWordRestartScheduledAt = 0;
    syncWakeListening();
  }, delayMs);
}

function beginRecognitionSession(options = {}) {
  const source = String(options.source || "desktop").trim() || "desktop";
  if (shouldPauseWakeWordListening() || wakeWordRecognition) {
    return false;
  }
  if (source === "vad" && usesAndroidVadListening() && !isSpeechRecognitionPrimed()) {
    return false;
  }
  return createAndStartRecognitionSession(source);
}

function startWakeWordRecognition(options = {}) {
  if (options.fromUserGesture) {
    return beginRecognitionSession({ source: "gesture" });
  }
  if (options.keepVadStream) {
    return beginRecognitionSession({ source: "vad" });
  }
  const source = options.source || (usesAndroidVadListening() ? "wakeWindow" : "desktop");
  return beginRecognitionSession({ source });
}

function createAndStartRecognitionSession(sessionSource) {
  const SpeechRecognition = getSpeechRecognitionConstructor();
  if (!SpeechRecognition) {
    return false;
  }

  if (usesAndroidVadListening()) {
    releaseAndroidMicForRecognition();
  }

  const recognition = new SpeechRecognition();
  wakeWordRecognition = recognition;
  const mobileRecognition = isMobileVoiceDevice();
  recognition.continuous = shouldUseRecognitionContinuous();
  recognition.interimResults = true;
  recognition.lang = VOICE_RECOGNITION_LANG;

  recognition.onstart = () => {
    lastRecognitionStartAt = Date.now();
    recognitionSessionStartCount += 1;
    mobileRecognitionHadResults = false;
    if (
      usesAndroidVadListening() &&
      (sessionSource === "gesture" || sessionSource === "wakeWindow" || sessionSource === "desktop")
    ) {
      markSpeechRecognitionPrimed();
    }
    microphoneReady = true;
    clearDebugVoiceCapture();
    if (typeof clearDebugVoiceError === "function") {
      clearDebugVoiceError();
    }
    if (!isVoiceStatusOverridden()) {
      setVoiceStatus(resolveVoiceModeStatusText());
    }
    renderState();
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
  };

  recognition.onresult = (event) => {
    if (requestInFlight || shouldBlockVoiceCaptureForSpeech()) {
      return;
    }
    mobileRecognitionHadResults = true;
    let pendingFinal = "";
    let pendingInterim = "";
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      const transcript = (result[0]?.transcript || "").trim();
      if (!transcript) {
        continue;
      }
      if (result.isFinal) {
        pendingFinal = pendingFinal ? `${pendingFinal} ${transcript}` : transcript;
      } else {
        pendingInterim = pendingInterim ? `${pendingInterim} ${transcript}` : transcript;
      }
    }
    if (pendingFinal || pendingInterim) {
      updateDebugVoiceRecognition({ interim: pendingInterim, finalChunk: pendingFinal });
    }
    if (pendingFinal) {
      void handleVoiceTranscript(pendingFinal);
    }
    if (pendingInterim) {
      handleVoiceInterim(pendingInterim);
    }
  };

  recognition.onerror = (event) => {
    if (typeof setDebugVoiceError === "function") {
      setDebugVoiceError(event.error);
    }
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      reportVoiceRecognitionError(event.error);
      return;
    }
    if (event.error !== "aborted" && event.error !== "no-speech") {
      reportVoiceRecognitionError(event.error);
      if (replyStatus) {
        replyStatus.textContent = resolveVoiceRecognitionErrorMessage(event.error);
      }
    }
  };

  recognition.onend = () => {
    wakeWordRecognition = null;
    lastRecognitionEndAt = Date.now();
    recognitionSessionEndCount += 1;
    setVoiceInputStreamMuted(false);
    if (wakeAckInFlight) {
      if (typeof syncDebugNanoState === "function") {
        syncDebugNanoState();
      }
      return;
    }
    if (usesAndroidVadListening()) {
      if (
        wakeCommandArmed &&
        typeof isWakeCommandListenActive === "function" &&
        isWakeCommandListenActive()
      ) {
        clearWakeWordRestartTimer();
        wakeWordRestartScheduledDelayMs = ANDROID_WAKE_WINDOW_RESTART_MS;
        wakeWordRestartScheduledAt = Date.now();
        wakeWordRestartTimer = window.setTimeout(() => {
          wakeWordRestartTimer = null;
          wakeWordRestartScheduledDelayMs = 0;
          wakeWordRestartScheduledAt = 0;
          beginRecognitionSession({ source: "wakeWindow" });
        }, ANDROID_WAKE_WINDOW_RESTART_MS);
        if (typeof syncDebugNanoState === "function") {
          syncDebugNanoState();
        }
        return;
      }
      resumeAndroidVadListeningAfterRecognition();
      return;
    }
    if (mobileRecognition) {
      if (!mobileRecognitionHadResults) {
        mobileEmptyRecognitionSessions += 1;
      } else {
        mobileEmptyRecognitionSessions = 0;
      }
      const backoffMs = Math.min(
        12000,
        MOBILE_RECOGNITION_RESTART_MIN_MS * 1.45 ** mobileEmptyRecognitionSessions,
      );
      pendingMobileRestartDelayMs = Math.round(backoffMs);
    } else {
      pendingMobileRestartDelayMs = 300;
    }
    syncWakeListening();
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
  };

  const tryStartRecognition = (muteStreamForCapture) => {
    if (muteStreamForCapture) {
      setVoiceInputStreamMuted(true);
    }
    try {
      recognition.start();
      return true;
    } catch (_error) {
      if (muteStreamForCapture) {
        setVoiceInputStreamMuted(false);
      }
      return false;
    }
  };

  if (tryStartRecognition(false)) {
    return true;
  }

  wakeWordRecognition = null;
  setVoiceInputStreamMuted(false);
  if (usesAndroidVadListening()) {
    resumeAndroidVadListeningAfterRecognition();
  } else {
    pendingMobileRestartDelayMs = 800;
    syncWakeListening();
  }
  return false;
}

function pauseWakeWordListening() {
  suspendWakeListening("manual");
  clearDebugVoiceCapture();
}

function restartWakeWordListening() {
  if (!voiceModeEnabled) {
    return;
  }
  resumeWakeListening("manual");
  pendingMobileRestartDelayMs = 120;
  syncWakeListening();
}

function resumeWakeWordListening() {
  resumeWakeListening("manual");
}

function tryWakeWordOnInterim(transcript) {
  const text = (transcript || "").trim();
  if (!text || acceptsVoiceWithoutWakeWord() || requestInFlight || speakingActive) {
    return false;
  }
  const now = Date.now();
  if (text === lastInterimWakeCheck.text && now - lastInterimWakeCheck.at < 1200) {
    return false;
  }
  lastInterimWakeCheck = { text, at: now };

  for (const candidate of voiceTranscriptCandidates(text)) {
    const trimmedCandidate = candidate.trim();
    const normalizedCandidate =
      typeof normalizeWakeTranscriptText === "function"
        ? normalizeWakeTranscriptText(candidate)
        : trimmedCandidate;
    if (
      !matchWakeWordPrefix(candidate) &&
      !WAKE_NAME_ONLY_PATTERN.test(normalizedCandidate)
    ) {
      continue;
    }
    if (!wakeCommandArmed) {
      armWakeCommandWindow();
      if (typeof shouldPlayWakeAckForTranscript === "function" && shouldPlayWakeAckForTranscript(text)) {
        acknowledgeWakeWordOnly();
      } else {
        const match = matchWakeWordPrefix(text);
        if (match) {
          const afterWake = textAfterWakeWord(text, match);
          if (afterWake) {
            updatePendingVoiceBuffer(text);
            schedulePendingVoiceSubmit();
          }
        }
        if (typeof renderState === "function") {
          renderState();
        }
      }
    }
    return true;
  }
  return false;
}

function shouldCaptureInterimVoice(text) {
  if (!text) {
    return false;
  }
  if (acceptsVoiceWithoutWakeWord()) {
    return true;
  }
  if (wakeCommandArmed) {
    return true;
  }
  if (matchWakeWordPrefix(text)) {
    return true;
  }
  if (WAKE_NAME_ONLY_PATTERN.test(text.trim())) {
    return true;
  }
  return WAKE_FRAGMENT_PATTERN.test(text);
}

function initWakeListeningLifecycle() {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      suspendWakeListening("hidden");
      return;
    }
    resumeWakeListening("hidden");
  });
}

initWakeListeningLifecycle();

window.beginRecognitionSession = beginRecognitionSession;
window.startWakeWordRecognitionFromUserGesture = startWakeWordRecognitionFromUserGesture;
window.formatDebugAndroidVoiceMode = formatDebugAndroidVoiceMode;
