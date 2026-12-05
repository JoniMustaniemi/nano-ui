function matchWakeWordPrefix(text) {
  const trimmed = (text || "").trim();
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

let wakeWordRecognition = null;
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
    return window.matchMedia("(pointer: coarse)").matches;
  } catch (_error) {
    return false;
  }
}

function shouldKeepRecognitionAliveDuringSubmit() {
  return isCoarsePointerDevice();
}

function ensureWakeWordListeningActive() {
  if (!voiceModeEnabled || shouldPauseWakeWordListening()) {
    return;
  }
  if (!wakeWordRecognition) {
    attemptResumeWakeWordListening();
  }
}

function resetWakeCommandWindow() {
  wakeCommandArmed = false;
  wakeCommandArmedUntil = 0;
  wakeCommandArmedAt = 0;
  waitingForWakeCommand = false;
}

function shouldPauseWakeWordListening() {
  if (!voiceModeEnabled || recognitionPaused) {
    return true;
  }
  if (typeof getActiveViewSession === "function" && getActiveViewSession() === "drive") {
    return true;
  }
  if (requestInFlight || speakingActive || countdownCreateInFlight || stopwatchCreateInFlight) {
    return true;
  }
  return false;
}

function getRecognitionPauseReason() {
  if (!voiceModeEnabled) {
    return "";
  }
  if (recognitionPaused) {
    return "held";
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
  return "starting";
}

function clearWakeWordRestartTimer() {
  if (wakeWordRestartTimer !== null) {
    window.clearTimeout(wakeWordRestartTimer);
    wakeWordRestartTimer = null;
  }
}

function stopWakeWordRecognition() {
  clearWakeWordRestartTimer();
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

function attemptResumeWakeWordListening() {
  if (!voiceModeEnabled) {
    return;
  }
  if (shouldPauseWakeWordListening()) {
    scheduleWakeWordRestart(500);
    return;
  }
  if (!startWakeWordRecognition()) {
    scheduleWakeWordRestart(800);
  }
}

function scheduleWakeWordRestart(delayMs = 300) {
  clearWakeWordRestartTimer();
  if (!voiceModeEnabled) {
    return;
  }
  if (isCoarsePointerDevice()) {
    const sinceLastStart = Date.now() - lastRecognitionStartAt;
    const minDelay = Math.max(delayMs, MOBILE_RECOGNITION_RESTART_MIN_MS);
    if (sinceLastStart < MOBILE_RECOGNITION_RESTART_MIN_MS) {
      delayMs = Math.max(minDelay, MOBILE_RECOGNITION_RESTART_MIN_MS - sinceLastStart);
    } else {
      delayMs = minDelay;
    }
  }
  wakeWordRestartTimer = window.setTimeout(() => {
    wakeWordRestartTimer = null;
    attemptResumeWakeWordListening();
  }, delayMs);
}

function startWakeWordRecognition() {
  if (shouldPauseWakeWordListening() || wakeWordRecognition) {
    return false;
  }
  const SpeechRecognition = getSpeechRecognitionConstructor();
  if (!SpeechRecognition) {
    return false;
  }

  const recognition = new SpeechRecognition();
  wakeWordRecognition = recognition;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = VOICE_RECOGNITION_LANG;

  recognition.onstart = () => {
    lastRecognitionStartAt = Date.now();
    if (isVoiceInputStreamActive() || !microphoneReady) {
      microphoneReady = true;
    }
    clearDebugVoiceCapture();
    if (typeof clearDebugVoiceError === "function") {
      clearDebugVoiceError();
    }
    if (!isVoiceStatusOverridden()) {
      setVoiceStatus(resolveVoiceModeStatusText());
    }
    renderState();
  };

  recognition.onresult = (event) => {
    if (speakingActive || requestInFlight) {
      return;
    }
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
    const endedRecognition = wakeWordRecognition;
    wakeWordRecognition = null;
    if (typeof syncDebugNanoState === "function") {
      syncDebugNanoState();
    }
    if (
      endedRecognition &&
      isCoarsePointerDevice() &&
      !shouldPauseWakeWordListening()
    ) {
      try {
        endedRecognition.start();
        wakeWordRecognition = endedRecognition;
        return;
      } catch (_error) {
        // Fall through to a throttled fresh start.
      }
    }
    scheduleWakeWordRestart();
  };

  try {
    recognition.start();
    return true;
  } catch (_error) {
    wakeWordRecognition = null;
    scheduleWakeWordRestart(800);
    return false;
  }
}

function pauseWakeWordListening() {
  recognitionPaused = true;
  stopWakeWordRecognition();
  clearDebugVoiceCapture();
}

function restartWakeWordListening() {
  if (!voiceModeEnabled) {
    return;
  }
  recognitionPaused = false;
  clearWakeWordRestartTimer();
  stopWakeWordRecognition();
  scheduleWakeWordRestart(120);
}

function resumeWakeWordListening() {
  recognitionPaused = false;
  if (!voiceModeEnabled) {
    return;
  }
  restartWakeWordListening();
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
    if (
      !matchWakeWordPrefix(candidate) &&
      !WAKE_NAME_ONLY_PATTERN.test(trimmedCandidate)
    ) {
      continue;
    }
    if (!wakeCommandArmed) {
      armWakeCommandWindow();
      acknowledgeWakeWordOnly();
      clearPendingVoiceBuffer();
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
