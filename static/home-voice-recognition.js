function handleVoiceInterim(transcript) {
  const text = (transcript || "").trim();
  if (!text) {
    return;
  }
  pushRecentVoiceSegment(text);
  tryWakeWordOnInterim(text);
  if (requestInFlight || shouldBlockVoiceCaptureForSpeech()) {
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
  clearWakeListeningSuspensions();
  stopWakeWordRecognitionOnly();
  stopAndroidVoiceCaptureIfNeeded();
  stopVoiceVadMonitor();
  clearDebugVoiceCapture();
  stopVoiceInputStream();
  clearPendingVoiceSubmit();
  clearPendingVoiceBuffer();
  resetWakeCommandWindow();
  clearRecentVoiceSegments();
  microphoneReady = false;
  speechRecognitionPrimedUntil = 0;
}

async function connectBrowserMicrophone({ fromGesture = false } = {}) {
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
  resumeWakeListening("manual");
  setVoiceSupportNotice("");
  const streamReady = await ensureVoiceInputStream();
  if (!streamReady) {
    return false;
  }
  if (wakeWordRecognition) {
    if (typeof refreshVoiceModeUiAfterMicConnect === "function") {
      refreshVoiceModeUiAfterMicConnect();
    }
    return true;
  }
  if (!fromGesture) {
    syncWakeListening();
  }
  if (typeof refreshVoiceModeUiAfterMicConnect === "function") {
    refreshVoiceModeUiAfterMicConnect();
  }
  return true;
}

async function connectBrowserMicrophoneIfEnabled({ fromGesture = false } = {}) {
  if (!voiceModeEnabled) {
    return;
  }
  const streamLive =
    typeof isVoiceInputStreamActive === "function" && isVoiceInputStreamActive();
  if (!fromGesture && !microphoneReady && !streamLive) {
    return;
  }
  await connectBrowserMicrophone({ fromGesture });
}

async function handleVoiceTranscript(transcript) {
  if (requestInFlight || shouldBlockVoiceCaptureForSpeech()) {
    return;
  }
  pushRecentVoiceSegment(transcript);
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
    setVoiceStatus("");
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
  if (typeof primeVoiceRecognitionFromUserGesture === "function") {
    primeVoiceRecognitionFromUserGesture();
  }
  await connectBrowserMicrophone();
  if (!isVoiceStatusOverridden()) {
    setVoiceStatus(
      microphoneReady ? resolveVoiceModeStatusText() : VOICE_STARTING_DETAIL,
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

function initAndroidTapToListenControl() {
  const button = document.getElementById("voice-tap-listen");
  if (!button || button.dataset.bound === "true") {
    return;
  }
  button.dataset.bound = "true";
  button.addEventListener("click", () => {
    void (async () => {
      await connectBrowserMicrophoneIfEnabled({ fromGesture: true });
      if (usesAndroidPiStt()) {
        await beginAndroidTapListenSession();
      } else if (typeof beginRecognitionSession === "function") {
        beginRecognitionSession({ source: "gesture" });
      }
      if (typeof refreshVoiceModeUiAfterMicConnect === "function") {
        refreshVoiceModeUiAfterMicConnect();
      }
    })();
  });
}

function initVoiceModeControl() {
  applyUnsupportedVoiceModeState();
  if (isVoiceRecognitionSupported()) {
    voiceModeEnabled = loadVoiceModeEnabled();
  } else {
    voiceModeEnabled = false;
  }
  syncVoiceModeToggleUi();
  initAndroidTapToListenControl();
  if (typeof syncAndroidTapToListenUi === "function") {
    syncAndroidTapToListenUi();
  }
  if (voiceModeToggle && voiceModeToggle.dataset.bound !== "true") {
    voiceModeToggle.dataset.bound = "true";
    voiceModeToggle.addEventListener("change", () => {
      void setVoiceModeEnabled(voiceModeToggle.checked);
    });
  }
}

let voiceAnswerPrompt = "Listening for your answer.";

