function handleVoiceInterim(transcript) {
  const text = (transcript || "").trim();
  if (!text) {
    return;
  }
  pushRecentVoiceSegment(text);
  tryWakeWordOnInterim(text);
  if (requestInFlight || wakeAckInFlight || shouldBlockVoiceCaptureForSpeech()) {
    return;
  }
  if (!shouldCaptureInterimVoice(text)) {
    return;
  }
  updatePendingVoiceBuffer(text);
  detectWakeWordOnBuffer();
  if (wakeCommandArmed && Date.now() > wakeCommandArmedUntil) {
    resetWakeCommandWindow();
    if (
      (typeof androidAcceptsBareCommand !== "function" || !androidAcceptsBareCommand()) &&
      (typeof shouldPreserveVoiceBufferAfterWakeExpiry !== "function" ||
        !shouldPreserveVoiceBufferAfterWakeExpiry())
    ) {
      clearPendingVoiceBuffer();
      return;
    }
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
  if (typeof clearPostWakeVoiceSubmitEligibility === "function") {
    clearPostWakeVoiceSubmitEligibility();
  }
  if (typeof closeAndroidWakeSession === "function") {
    closeAndroidWakeSession();
  }
  if (typeof resetAndroidVoiceSessionPhase === "function") {
    resetAndroidVoiceSessionPhase();
  }
  clearRecentVoiceSegments();
  microphoneReady = false;
  speechRecognitionPrimedUntil = 0;
  if (typeof clearSpeechRecognitionPrimeExpiryTimer === "function") {
    clearSpeechRecognitionPrimeExpiryTimer();
  }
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
  const deferGestureUiRefresh =
    fromGesture && typeof usesAndroidPiStt === "function" && usesAndroidPiStt();
  if (wakeWordRecognition) {
    if (!deferGestureUiRefresh && typeof refreshVoiceModeUiAfterMicConnect === "function") {
      refreshVoiceModeUiAfterMicConnect();
    }
    return true;
  }
  if (!fromGesture) {
    syncWakeListening();
  }
  if (!deferGestureUiRefresh && typeof refreshVoiceModeUiAfterMicConnect === "function") {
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
  if (
    requestInFlight &&
    typeof tryCancelInFlightBackendTaskFromMessage === "function" &&
    (await tryCancelInFlightBackendTaskFromMessage(transcript, "voice"))
  ) {
    clearPendingVoiceBuffer();
    clearPendingVoiceSubmit();
    return;
  }
  if (requestInFlight || wakeAckInFlight || shouldBlockVoiceCaptureForSpeech()) {
    return;
  }
  pushRecentVoiceSegment(transcript);
  updatePendingVoiceBuffer(transcript);
  detectWakeWordOnBuffer();
  if (wakeCommandArmed && Date.now() > wakeCommandArmedUntil) {
    resetWakeCommandWindow();
    if (
      (typeof androidAcceptsBareCommand !== "function" || !androidAcceptsBareCommand()) &&
      (typeof shouldPreserveVoiceBufferAfterWakeExpiry !== "function" ||
        !shouldPreserveVoiceBufferAfterWakeExpiry())
    ) {
      clearPendingVoiceBuffer();
    }
  }
  schedulePendingVoiceSubmit();
}

async function setVoiceModeEnabled(enabled, { persist = true } = {}) {
  const nextEnabled = Boolean(enabled);

  if (!nextEnabled) {
    voiceModeEnabled = false;
    if (typeof stopAndroidKwsMonitor === "function") {
      stopAndroidKwsMonitor();
    }
    if (typeof revokeCachedWakeAckAudio === "function") {
      revokeCachedWakeAckAudio();
    }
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
  if (typeof prefetchWakeAckAudio === "function") {
    void prefetchWakeAckAudio();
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

let voiceAnswerPrompt = "Listening for your answer.";

