function matchWakeWordPrefix(text) {
  const trimmed =
    typeof normalizeWakeTranscriptForDetection === "function"
      ? normalizeWakeTranscriptForDetection(text)
      : typeof normalizeWakeTranscriptText === "function"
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
const WAKE_COMMAND_GRACE_KWS_MS = 200;
const PENDING_VOICE_DEBOUNCE_MS = 900;
const PENDING_VOICE_DEBOUNCE_ARMED_MS = 250;
const VOICE_ANDROID_WEB_SPEECH_WAKE = false;
const MOBILE_RECOGNITION_RESTART_MIN_MS = 2500;
const VAD_SPEECH_THRESHOLD = 0.045;
const VAD_SPEECH_HOLD_MS = 280;
const SPEECH_RECOGNITION_PRIME_MS = 60000;
let wakeWordRecognition = null;
let speechRecognitionPrimedUntil = 0;
let speechRecognitionPrimeExpiryTimer = null;
let voiceInputStream = null;
let recognitionPaused = false;
let wakeWordRestartTimer = null;
let pendingVoiceSubmitTimer = null;
let lastRecognitionStartAt = 0;
let lastVoiceSubmission = { text: "", at: 0 };
let wakeCommandArmed = false;
let wakeCommandArmedUntil = 0;
let wakeCommandArmedAt = 0;
let postWakeVoiceSubmitUntil = 0;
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

function shouldUseAndroidWebSpeechWake() {
  if (!VOICE_ANDROID_WEB_SPEECH_WAKE || !usesAndroidPiStt() || !window.isSecureContext) {
    return false;
  }
  return Boolean(getSpeechRecognitionConstructor());
}

function isVoiceRecognitionSupported() {
  if (!window.isSecureContext) {
    return false;
  }
  if (usesAndroidPiStt()) {
    return isAndroidMediaCaptureAvailable() || shouldUseAndroidWebSpeechWake();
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
  // Android keeps one getUserMedia stream; VAD gates Pi STT utterance capture.
  return isAndroidVoiceDevice();
}

function stopAndroidVoiceCaptureIfNeeded() {
  if (usesAndroidPiStt()) {
    stopAndroidPiSttCapture();
  }
}

function isSpeechRecognitionPrimed() {
  return speechRecognitionPrimedUntil > Date.now();
}

function clearSpeechRecognitionPrimeExpiryTimer() {
  if (speechRecognitionPrimeExpiryTimer !== null) {
    window.clearTimeout(speechRecognitionPrimeExpiryTimer);
    speechRecognitionPrimeExpiryTimer = null;
  }
}

function scheduleSpeechRecognitionPrimeExpiryRefresh() {
  clearSpeechRecognitionPrimeExpiryTimer();
  if (!voiceModeEnabled || speechRecognitionPrimedUntil <= Date.now()) {
    return;
  }
  const delayMs = Math.max(0, speechRecognitionPrimedUntil - Date.now()) + 50;
  speechRecognitionPrimeExpiryTimer = window.setTimeout(() => {
    speechRecognitionPrimeExpiryTimer = null;
    if (typeof androidVoiceNeedsUserTap !== "function" || !androidVoiceNeedsUserTap()) {
      return;
    }
    if (
      typeof isVoiceStatusOverridden === "function" &&
      !isVoiceStatusOverridden() &&
      typeof setVoiceStatus === "function" &&
      typeof resolveVoiceModeStatusText === "function"
    ) {
      setVoiceStatus(resolveVoiceModeStatusText());
    }
    if (typeof renderState === "function") {
      renderState();
    }
  }, delayMs);
}

function markSpeechRecognitionPrimed() {
  speechRecognitionPrimedUntil = Date.now() + SPEECH_RECOGNITION_PRIME_MS;
  scheduleSpeechRecognitionPrimeExpiryRefresh();
  if (typeof usesAndroidPiStt === "function" && usesAndroidPiStt()) {
    androidVoiceTapUiRefreshPending = true;
  }
}

window.clearSpeechRecognitionPrimeExpiryTimer = clearSpeechRecognitionPrimeExpiryTimer;

function shouldUseRecognitionContinuous() {
  return !isMobileVoiceDevice();
}

function formatDebugAndroidVoiceMode() {
  if (!usesAndroidVadListening() || !voiceModeEnabled) {
    return "n/a";
  }
  return formatDebugAndroidPiSttMode();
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
    stopAndroidVoiceCaptureIfNeeded();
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
  syncWakeListening();
  if (typeof startAndroidArmedCommandListening === "function") {
    startAndroidArmedCommandListening();
  }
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

function startWakeWordRecognitionFromUserGesture() {
  return beginRecognitionSession({ source: "gesture" });
}

function startVoiceVadMonitor() {
  if (!usesAndroidVadListening() || !voiceModeEnabled || recognitionPaused) {
    return;
  }
  startAndroidPiSttMonitor();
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

function refreshPostWakeVoiceSubmitEligibility() {
  if (typeof refreshAndroidAwaitCommand === "function") {
    refreshAndroidAwaitCommand();
  }
  if (typeof usesAndroidPiStt === "function" && usesAndroidPiStt()) {
    postWakeVoiceSubmitUntil = Date.now() + ANDROID_AWAIT_COMMAND_MS;
    return;
  }
  postWakeVoiceSubmitUntil =
    Date.now() + WAKE_COMMAND_WINDOW_MS + ANDROID_POST_WAKE_SUBMIT_SLACK_MS;
}

function isPostWakeVoiceSubmitEligible() {
  if (wakeCommandArmed) {
    return true;
  }
  if (typeof usesAndroidPiStt === "function" && usesAndroidPiStt()) {
    if (
      typeof androidWakeSessionIsOpen === "function" &&
      !androidWakeSessionIsOpen()
    ) {
      return false;
    }
    if (typeof androidAcceptsBareCommand === "function" && androidAcceptsBareCommand()) {
      return true;
    }
    return postWakeVoiceSubmitUntil > Date.now();
  }
  return postWakeVoiceSubmitUntil > Date.now();
}

function clearPostWakeVoiceSubmitEligibility() {
  postWakeVoiceSubmitUntil = 0;
}

function formatDebugPostWakeVoiceSubmitRemainingSec() {
  if (!isPostWakeVoiceSubmitEligible()) {
    return "";
  }
  const remainingMs = postWakeVoiceSubmitUntil - Date.now();
  if (remainingMs <= 0) {
    return "";
  }
  return (remainingMs / 1000).toFixed(1);
}

function shouldPreserveVoiceBufferAfterWakeExpiry() {
  if (typeof androidAcceptsBareCommand === "function" && usesAndroidPiStt()) {
    return androidAcceptsBareCommand();
  }
  return typeof isPostWakeVoiceSubmitEligible === "function" && isPostWakeVoiceSubmitEligible();
}

window.isPostWakeVoiceSubmitEligible = isPostWakeVoiceSubmitEligible;
window.formatDebugPostWakeVoiceSubmitRemainingSec = formatDebugPostWakeVoiceSubmitRemainingSec;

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
  if (wakeAckInFlight) {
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
  if (usesAndroidPiStt()) {
    void primeAndroidVoiceCaptureFromGesture();
    return microphoneReady;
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
  if (usesAndroidPiStt()) {
    const mode = formatDebugAndroidPiSttMode();
    if (mode === "transcribing") {
      return "transcribing";
    }
    if (mode === "recording") {
      return "active";
    }
    if (voiceVadFrame !== null || mode === "watching") {
      return "watching";
    }
    return "starting";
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
  stopAndroidVoiceCaptureIfNeeded();
}

function syncWakeListening() {
  if (!voiceModeEnabled) {
    clearWakeWordRestartTimer();
    pendingMobileRestartDelayMs = null;
    stopWakeWordRecognitionOnly();
    stopAndroidVoiceCaptureIfNeeded();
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
    stopAndroidVoiceCaptureIfNeeded();
    stopVoiceVadMonitor();
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
    return;
  }
  if (wakeWordRecognition) {
    return;
  }
  if (usesAndroidPiStt() && isAndroidCaptureActive()) {
    return;
  }
  if (usesAndroidVadListening()) {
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
  if (usesAndroidPiStt()) {
    if (shouldUseAndroidWebSpeechWake() && source === "android-wake") {
      return createAndStartRecognitionSession(source);
    }
    startAndroidListeningFromSource({ source });
    return false;
  }
  if (shouldPauseWakeWordListening() || wakeWordRecognition) {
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
  const source = options.source || "desktop";
  return beginRecognitionSession({ source });
}

function createAndStartRecognitionSession(_sessionSource) {
  const SpeechRecognition = getSpeechRecognitionConstructor();
  if (!SpeechRecognition) {
    return false;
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
  pendingMobileRestartDelayMs = 800;
  syncWakeListening();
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
  let text = (transcript || "").trim();
  if (typeof normalizeWakeTranscriptForDetection === "function") {
    text = normalizeWakeTranscriptForDetection(text) || text;
  } else if (typeof normalizeWakeTranscriptText === "function") {
    text = normalizeWakeTranscriptText(text) || text;
  }
  if (!text || acceptsVoiceWithoutWakeWord() || requestInFlight || speakingActive) {
    return false;
  }
  if (typeof expireWakeCommandWindowIfNeeded === "function") {
    expireWakeCommandWindowIfNeeded();
  }
  const now = Date.now();
  if (text === lastInterimWakeCheck.text && now - lastInterimWakeCheck.at < 1200) {
    return false;
  }

  const strictAndroidWake =
    typeof shouldUseStrictAndroidWakeDetection === "function" &&
    shouldUseStrictAndroidWakeDetection();

  for (const candidate of voiceTranscriptCandidates(text)) {
    const trimmedCandidate = candidate.trim();
    const normalizedCandidate =
      typeof normalizeWakeTranscriptForDetection === "function"
        ? normalizeWakeTranscriptForDetection(candidate)
        : typeof normalizeWakeTranscriptText === "function"
          ? normalizeWakeTranscriptText(candidate)
          : trimmedCandidate;
    if (strictAndroidWake) {
      if (
        typeof matchesStrictAndroidWakePhrase !== "function" ||
        !matchesStrictAndroidWakePhrase(candidate)
      ) {
        continue;
      }
    } else if (
      !matchWakeWordPrefix(candidate) &&
      !WAKE_NAME_ONLY_PATTERN.test(normalizedCandidate)
    ) {
      continue;
    }
    if (isWakeCommandListenActive()) {
      lastInterimWakeCheck = { text, at: now };
      return true;
    }
    armWakeCommandWindow({
      source: shouldUseAndroidWebSpeechWake() && wakeWordRecognition ? "web" : "stt",
    });
    acknowledgeWakeWordOnly();
    const match = matchWakeWordPrefix(candidate);
    const afterWake = match ? textAfterWakeWord(candidate, match) : "";
    const wakeOnly =
      (typeof shouldPlayWakeAckForTranscript === "function" &&
        shouldPlayWakeAckForTranscript(candidate)) ||
      isWakeWordOnlyUtterance(candidate) ||
      WAKE_NAME_ONLY_PATTERN.test(normalizedCandidate) ||
      !afterWake;
    if (!wakeOnly && afterWake) {
      updatePendingVoiceBuffer(candidate);
      schedulePendingVoiceSubmit();
    }
    lastInterimWakeCheck = { text, at: now };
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
  if (
    typeof shouldUseStrictAndroidWakeDetection === "function" &&
    shouldUseStrictAndroidWakeDetection()
  ) {
    return (
      typeof matchesStrictAndroidWakePhrase === "function" &&
      matchesStrictAndroidWakePhrase(text)
    );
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
