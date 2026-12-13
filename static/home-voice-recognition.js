function handleVoiceInterim(transcript) {
  const text = (transcript || "").trim();
  if (!text) {
    return;
  }
  tryWakeWordOnInterim(text);
  if (requestInFlight || speakingActive) {
    return;
  }
  if (!shouldCaptureInterimVoice(text)) {
    return;
  }
  updatePendingVoiceBuffer(text);
  detectWakeWordOnBuffer();
  if (wakeCommandArmed && Date.now() > wakeCommandArmedUntil) {
    resetWakeCommandWindow();
    clearPendingVoiceBuffer();
    return;
  }
  schedulePendingVoiceSubmit();
}

function releaseMicrophone() {
  pauseWakeWordListening();
  stopVoiceInputStream();
  clearPendingVoiceSubmit();
  clearPendingVoiceBuffer();
  resetWakeCommandWindow();
  clearRecentVoiceSegments();
  microphoneReady = false;
}

async function connectBrowserMicrophone() {
  if (!voiceModeEnabled) {
    releaseMicrophone();
    return false;
  }
  if (!isVoiceRecognitionSupported()) {
    setVoiceSupportNotice(
      window.isSecureContext ? VOICE_UNSUPPORTED_MESSAGE : VOICE_INSECURE_CONTEXT_MESSAGE,
    );
    setVoiceStatus(
      window.isSecureContext ? VOICE_UNSUPPORTED_MESSAGE : VOICE_INSECURE_CONTEXT_MESSAGE,
    );
    return false;
  }
  recognitionPaused = false;
  setVoiceSupportNotice("");
  const streamReady = await ensureVoiceInputStream();
  if (!streamReady) {
    return false;
  }
  if (wakeWordRecognition) {
    return true;
  }
  if (startWakeWordRecognition()) {
    return true;
  }
  scheduleWakeWordRestart(500);
  return true;
}

async function connectBrowserMicrophoneIfEnabled({ fromGesture = false } = {}) {
  if (!voiceModeEnabled) {
    return;
  }
  if (!fromGesture && !microphoneReady) {
    return;
  }
  await connectBrowserMicrophone();
}

async function handleVoiceTranscript(transcript) {
  if (requestInFlight || speakingActive) {
    return;
  }
  updatePendingVoiceBuffer(transcript);
  detectWakeWordOnBuffer();
  if (wakeCommandArmed && Date.now() > wakeCommandArmedUntil) {
    resetWakeCommandWindow();
    clearPendingVoiceBuffer();
  }
  schedulePendingVoiceSubmit();
}

async function setVoiceModeEnabled(enabled, { persist = true } = {}) {
  const nextEnabled = Boolean(enabled);

  if (!nextEnabled) {
    voiceModeEnabled = false;
    releaseMicrophone();
    if (persist) {
      saveVoiceModeEnabled(false);
    }
    syncVoiceModeToggleUi();
    setVoiceSupportNotice("");
    setVoiceStatus("Voice on standby.");
    if (typeof restoreBaseAnswer === "function") {
      restoreBaseAnswer();
    }
    renderState();
    return;
  }

  if (!isVoiceRecognitionSupported()) {
    voiceModeEnabled = false;
    if (persist) {
      saveVoiceModeEnabled(false);
    }
    syncVoiceModeToggleUi();
    const message = window.isSecureContext ? VOICE_UNSUPPORTED_MESSAGE : VOICE_INSECURE_CONTEXT_MESSAGE;
    setVoiceSupportNotice(message);
    setVoiceStatus(message);
    renderState();
    return;
  }

  voiceModeEnabled = true;
  syncVoiceModeToggleUi();
  setVoiceSupportNotice("");
  if (persist) {
    saveVoiceModeEnabled(true);
  }
  await connectBrowserMicrophone();
  if (
    voiceModeEnabled &&
    typeof isMobileVoiceDevice === "function" &&
    isMobileVoiceDevice() &&
    !wakeWordRecognition &&
    !shouldPauseWakeWordListening()
  ) {
    if (!startWakeWordRecognition()) {
      scheduleWakeWordRestart(300);
    }
  }
  if (!isVoiceStatusOverridden()) {
    setVoiceStatus(
      microphoneReady ? resolveVoiceModeStatusText() : `${VOICE_READY_HEADLINE} ${VOICE_STARTING_DETAIL}`,
    );
  }
  renderState();
}

function applyUnsupportedVoiceModeState() {
  if (isVoiceRecognitionSupported()) {
    setVoiceSupportNotice("");
    return;
  }
  if (voiceModeEnabled) {
    voiceModeEnabled = false;
    saveVoiceModeEnabled(false);
    releaseMicrophone();
  }
  syncVoiceModeToggleUi();
  const message = window.isSecureContext ? VOICE_UNSUPPORTED_MESSAGE : VOICE_INSECURE_CONTEXT_MESSAGE;
  setVoiceSupportNotice(message);
}

function initVoiceModeControl() {
  applyUnsupportedVoiceModeState();
  if (isVoiceRecognitionSupported()) {
    voiceModeEnabled = loadVoiceModeEnabled();
  } else {
    voiceModeEnabled = false;
  }
  syncVoiceModeToggleUi();
  if (voiceModeToggle && voiceModeToggle.dataset.bound !== "true") {
    voiceModeToggle.dataset.bound = "true";
    voiceModeToggle.addEventListener("change", () => {
      void setVoiceModeEnabled(voiceModeToggle.checked);
    });
  }
}

let voiceAnswerPrompt = 'Say your answer after "hey nano".';

