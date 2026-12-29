function voiceIdleStatusMessage() {
  return voiceModeEnabled ? resolveVoiceModeStatusText() : "";
}

function isVoiceStatusOverridden() {
  return (
    waitingForVoiceAnswer ||
    waitingForFollowUp ||
    waitingForPresence ||
    waitingForYesNoConfirmation
  );
}

function resolveVoiceModeDetail() {
  if (!voiceModeEnabled) {
    return "";
  }
  return microphoneReady ? VOICE_READY_DETAIL : VOICE_STARTING_DETAIL;
}

function resolveVoiceModeStatusText() {
  if (!voiceModeEnabled) {
    return "";
  }
  if (typeof isAndroidVoiceTranscribing === "function" && isAndroidVoiceTranscribing()) {
    if (typeof usesAndroidPiStt === "function" && usesAndroidPiStt()) {
      return waitingForWakeCommand ? VOICE_READY_HEADLINE : "";
    }
    if (typeof getAndroidTranscribeAckPhrase === "function") {
      const phrase = getAndroidTranscribeAckPhrase();
      if (phrase) {
        return phrase;
      }
    }
    return WORKING_DETAIL_DEFAULT;
  }
  if (waitingForWakeCommand) {
    return VOICE_READY_HEADLINE;
  }
  if (typeof androidVoiceNeedsUserTap === "function" && androidVoiceNeedsUserTap()) {
    return VOICE_STARTING_DETAIL;
  }
  if (!microphoneReady) {
    return VOICE_STARTING_DETAIL;
  }
  return "";
}

function setVoiceStatus(text) {
  const message = String(text || "").trim();
  if (voiceStatus) {
    voiceStatus.textContent = message;
  }
  const appStatus = document.getElementById("voice-app-status");
  if (appStatus) {
    if (message) {
      appStatus.textContent = message;
      appStatus.hidden = false;
    } else {
      appStatus.textContent = "";
      appStatus.hidden = true;
    }
  }
  if (typeof renderState === "function") {
    renderState();
  }
}

async function fetchVoiceStatus() {
  try {
    const response = await nanoFetch("/api/voice/status");
    if (!response.ok) {
      return null;
    }
    const status = await response.json();
    voiceAvailable = Boolean(status.available);
    if (!voiceAvailable && typeof status.detail === "string" && status.detail.trim() && replyStatus) {
      replyStatus.textContent = status.detail.trim();
    }
    return status;
  } catch (_error) {
    return null;
  }
}

async function syncVoiceListeningState() {
  await fetchVoiceStatus();
  if (!isVoiceStatusOverridden() && voiceModeEnabled) {
    setVoiceStatus(resolveVoiceModeStatusText());
  }
  if (voiceModeEnabled && microphoneReady && !shouldPauseWakeWordListening()) {
    ensureWakeWordListeningActive();
  }
  if (typeof renderState === "function") {
    renderState();
  }
}

function refreshVoiceModeUiAfterMicConnect() {
  if (!voiceModeEnabled) {
    return;
  }
  if (!isVoiceStatusOverridden() && typeof setVoiceStatus === "function") {
    setVoiceStatus(resolveVoiceModeStatusText());
  }
  if (typeof renderState === "function") {
    renderState();
  }
}

let maybeStartListeningAfterGesturePromise = null;

async function maybeStartListeningAfterGesture() {
  if (!voiceModeEnabled) {
    return;
  }
  if (maybeStartListeningAfterGesturePromise) {
    return maybeStartListeningAfterGesturePromise;
  }
  maybeStartListeningAfterGesturePromise = (async () => {
    if (typeof waitForInitSessionSpeech === "function") {
      await waitForInitSessionSpeech();
    }
    const streamLive =
      typeof isVoiceInputStreamActive === "function" && isVoiceInputStreamActive();
    if (!microphoneReady || !streamLive) {
      await connectBrowserMicrophoneIfEnabled({ fromGesture: true });
    }
    if (typeof usesAndroidPiStt === "function" && usesAndroidPiStt()) {
      if (typeof primeAndroidVoiceCaptureFromGesture === "function") {
        await primeAndroidVoiceCaptureFromGesture();
      }
    } else if (typeof beginRecognitionSession === "function") {
      beginRecognitionSession({ source: "gesture" });
    } else if (typeof primeVoiceRecognitionFromUserGesture === "function") {
      primeVoiceRecognitionFromUserGesture();
    } else if (!wakeWordRecognition && !shouldPauseWakeWordListening()) {
      syncWakeListening();
    }
    refreshVoiceModeUiAfterMicConnect();
  })();
  try {
    await maybeStartListeningAfterGesturePromise;
  } finally {
    maybeStartListeningAfterGesturePromise = null;
  }
}

let voiceAudioContext = null;
let voiceAnalyser = null;
let voiceAnalyserBuffer = null;
let voiceLevelFrame = null;
const VOICE_AUDIO_CONTEXT_RESUME_MS = 2000;

function ensureVoiceAudioContext() {
  if (voiceAudioContext) {
    return voiceAudioContext;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }
  voiceAudioContext = new AudioCtx();
  return voiceAudioContext;
}

function attachVoiceAnalyserIfRunning() {
  if (voiceAnalyser) {
    return voiceAnalyser;
  }
  const context = voiceAudioContext;
  if (!context || context.state !== "running") {
    return null;
  }
  const source = context.createMediaElementSource(voiceAudio);
  voiceAnalyser = context.createAnalyser();
  voiceAnalyser.fftSize = 512;
  voiceAnalyser.smoothingTimeConstant = 0.8;
  source.connect(voiceAnalyser);
  voiceAnalyser.connect(context.destination);
  voiceAnalyserBuffer = new Uint8Array(voiceAnalyser.fftSize);
  return voiceAnalyser;
}

async function resumeVoiceAudioContext() {
  const context = ensureVoiceAudioContext();
  if (!context || context.state === "closed") {
    return { analyserReady: false, nativePlayback: true };
  }
  if (context.state === "running") {
    const analyser = attachVoiceAnalyserIfRunning();
    return { analyserReady: Boolean(analyser), nativePlayback: !analyser };
  }
  try {
    const resumeTask = context.resume();
    await Promise.race([
      resumeTask,
      new Promise((_resolve, reject) => {
        window.setTimeout(() => reject(new Error("voice-audio-context-resume-timeout")), VOICE_AUDIO_CONTEXT_RESUME_MS);
      }),
    ]);
  } catch (_error) {
    return { analyserReady: false, nativePlayback: true };
  }
  if (context.state !== "running") {
    return { analyserReady: false, nativePlayback: true };
  }
  const analyser = attachVoiceAnalyserIfRunning();
  return { analyserReady: Boolean(analyser), nativePlayback: !analyser };
}

async function waitForInitSessionSpeech() {
  if (typeof nanoEssenceArrivalInFlight !== "undefined" && nanoEssenceArrivalInFlight) {
    await nanoEssenceArrivalInFlight;
  }
  if (typeof bootGreetingSpeechPromise !== "undefined" && bootGreetingSpeechPromise) {
    await bootGreetingSpeechPromise;
  }
  try {
    await voicePlaybackQueue;
  } catch (_error) {
    /* queue errors are swallowed by playVoice callers */
  }
}

window.waitForInitSessionSpeech = waitForInitSessionSpeech;

function measureVoiceLevel() {
  if (!voiceAnalyser || !voiceAnalyserBuffer) {
    return 0;
  }
  voiceAnalyser.getByteTimeDomainData(voiceAnalyserBuffer);
  let sum = 0;
  for (let index = 0; index < voiceAnalyserBuffer.length; index += 1) {
    const sample = (voiceAnalyserBuffer[index] - 128) / 128;
    sum += sample * sample;
  }
  return Math.min(1, Math.sqrt(sum / voiceAnalyserBuffer.length) * 4.0);
}

function pushVoiceLevelToEssence(level) {
  if (mainEssence) {
    mainEssence.setAudioLevel(level);
  }
}

function startVoiceLevelMonitor() {
  stopVoiceLevelMonitor();
  const tick = () => {
    pushVoiceLevelToEssence(measureVoiceLevel());
    voiceLevelFrame = requestAnimationFrame(tick);
  };
  voiceLevelFrame = requestAnimationFrame(tick);
}

function stopVoiceLevelMonitor() {
  if (voiceLevelFrame) {
    cancelAnimationFrame(voiceLevelFrame);
    voiceLevelFrame = null;
  }
  pushVoiceLevelToEssence(0);
}

function shouldPauseRecognitionForWakeAck() {
  if (typeof isAndroidVoiceDevice === "function" && isAndroidVoiceDevice()) {
    return false;
  }
  return typeof isMobileVoiceDevice === "function" && isMobileVoiceDevice();
}

const WAKE_ACK_STATIC_URL = "static/audio/wake-ack.webm";

let cachedWakeAckAudioUrl = null;
let wakeAckPrefetchInFlight = null;
let lastWakeAckAudioAt = 0;
const WAKE_ACK_AUDIO_DEBOUNCE_MS = 2000;

function revokeCachedWakeAckAudio() {
  if (!cachedWakeAckAudioUrl) {
    return;
  }
  URL.revokeObjectURL(cachedWakeAckAudioUrl);
  cachedWakeAckAudioUrl = null;
}

function scheduleWakeAckCacheRefresh() {
  if (!voiceModeEnabled) {
    return;
  }
  window.setTimeout(() => {
    if (!voiceModeEnabled || wakeAckInFlight) {
      return;
    }
    revokeCachedWakeAckAudio();
    void prefetchWakeAckAudio();
  }, 800);
}

function shouldPreferPiWakeAckAudio() {
  if (typeof isAndroidVoiceDevice === "function" && isAndroidVoiceDevice()) {
    return true;
  }
  return typeof isMobileVoiceDevice === "function" && isMobileVoiceDevice();
}

function finishWakeAckPlayback() {
  wakeAckInFlight = false;
  if (typeof clearPendingVoiceSubmit === "function") {
    clearPendingVoiceSubmit();
  }
  if (typeof clearPendingVoiceBuffer === "function") {
    clearPendingVoiceBuffer();
  }
  if (typeof clearRecentVoiceSegments === "function") {
    clearRecentVoiceSegments();
  }
  if (typeof refreshPostWakeVoiceSubmitEligibility === "function") {
    refreshPostWakeVoiceSubmitEligibility();
  }
  if (typeof syncWakeListening === "function") {
    syncWakeListening();
  }
  if (typeof resumeAndroidMicAfterWakeAck === "function") {
    void resumeAndroidMicAfterWakeAck();
  }
  scheduleWakeAckCacheRefresh();
  if (wakeCommandArmed) {
    if (typeof scheduleEnterAndroidCommandPhaseAfterWakeAck === "function") {
      scheduleEnterAndroidCommandPhaseAfterWakeAck();
    } else if (typeof enterAndroidCommandPhase === "function") {
      enterAndroidCommandPhase();
    }
  }
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
}

async function playCachedWakeEarcon() {
  if (!cachedWakeAckAudioUrl) {
    return false;
  }
  try {
    wakeAckInFlight = true;
    speakingActive = true;
    updateEssenceState();
    clearVoiceSource();
    voiceAudio.src = cachedWakeAckAudioUrl;
    applyVoiceVolume();
    const playbackMode = await resumeVoiceAudioContext();
    await voiceAudio.play();
    if (playbackMode.analyserReady) {
      startVoiceLevelMonitor();
    }
    await waitForVoicePlayback();
    return true;
  } catch (_error) {
    return false;
  } finally {
    speakingActive = false;
    updateEssenceState();
    if (voiceAudio.getAttribute("src") === cachedWakeAckAudioUrl) {
      voiceAudio.removeAttribute("src");
      if (typeof voiceAudio.load === "function") {
        voiceAudio.load();
      }
    }
    finishWakeAckPlayback();
  }
}

async function prefetchWakeAckAudioFromStatic() {
  try {
    const response = await fetch(WAKE_ACK_STATIC_URL, { cache: "force-cache" });
    if (!response.ok) {
      return false;
    }
    const blob = await response.blob();
    return storeWakeAckAudioBlob(blob);
  } catch (_error) {
    return false;
  }
}

async function storeWakeAckAudioBlob(blob) {
  if (!blob || !blob.size) {
    return false;
  }
  revokeCachedWakeAckAudio();
  cachedWakeAckAudioUrl = URL.createObjectURL(blob);
  return true;
}

async function prefetchWakeAckAudioFromPi() {
  if (typeof nanoFetch !== "function") {
    return false;
  }
  const wakeResponse = await nanoFetch("/api/chat/wake");
  if (!wakeResponse.ok) {
    return false;
  }
  const wakeData = await wakeResponse.json();
  const text = String(wakeData.content || "").trim();
  if (!text) {
    return false;
  }
  const voiceResponse = await nanoFetch("/api/voice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!voiceResponse.ok) {
    return false;
  }
  const blob = await voiceResponse.blob();
  return storeWakeAckAudioBlob(blob);
}

async function prefetchWakeAckAudio() {
  if (!voiceModeEnabled) {
    return;
  }
  if (cachedWakeAckAudioUrl) {
    return;
  }
  if (wakeAckPrefetchInFlight) {
    await wakeAckPrefetchInFlight;
    return;
  }
  wakeAckPrefetchInFlight = (async () => {
    try {
      if (shouldPreferPiWakeAckAudio()) {
        if (await prefetchWakeAckAudioFromPi()) {
          return;
        }
        await prefetchWakeAckAudioFromStatic();
        return;
      }
      if (await prefetchWakeAckAudioFromStatic()) {
        return;
      }
      await prefetchWakeAckAudioFromPi();
    } catch (_error) {
      /* warm cache when Pi is reachable */
    } finally {
      wakeAckPrefetchInFlight = null;
    }
  })();
  await wakeAckPrefetchInFlight;
}

async function playWakeAckSpokenFallback() {
  if (typeof nanoFetch !== "function" || typeof playVoice !== "function") {
    return false;
  }
  try {
    const wakeResponse = await nanoFetch("/api/chat/wake");
    if (!wakeResponse.ok) {
      return false;
    }
    const wakeData = await wakeResponse.json();
    const text = String(wakeData.content || "").trim();
    if (!text) {
      return false;
    }
    wakeAckInFlight = true;
    await playVoice(text, {
      skipAnswerUpdate: true,
      forcePlayback: true,
      suspendWakeListening: true,
    });
    return true;
  } catch (_error) {
    return false;
  } finally {
    finishWakeAckPlayback();
  }
}

async function playImmediateWakeAckAudio() {
  if (shouldPreferPiWakeAckAudio() && !cachedWakeAckAudioUrl) {
    await prefetchWakeAckAudioFromPi();
  }
  if (await playCachedWakeEarcon()) {
    return;
  }
  await prefetchWakeAckAudio();
  if (await playCachedWakeEarcon()) {
    return;
  }
  await playWakeAckSpokenFallback();
}

async function resolveVoiceTranscribeAckText() {
  if (typeof nanoFetch === "function") {
    try {
      const response = await nanoFetch("/api/chat/transcribe-ack");
      if (response.ok) {
        const data = await response.json();
        const text = String(data.content || "").trim();
        if (text) {
          return text;
        }
      }
    } catch (_error) {
      /* use local pool */
    }
  }
  if (typeof pickVoiceTranscribeAck === "function") {
    return pickVoiceTranscribeAck();
  }
  return WORKING_DETAIL_DEFAULT;
}

async function playVoiceTranscribeAck(text) {
  const content = String(text || "").trim();
  if (!content || !voiceModeEnabled) {
    return;
  }
  if (typeof resumeVoiceAudioContext === "function") {
    await resumeVoiceAudioContext();
  }
  await playVoice(content, {
    skipAnswerUpdate: true,
    forcePlayback: true,
    suspendWakeListening: false,
  });
}

async function playWakeAcknowledgment() {
  if (!voiceModeEnabled) {
    return;
  }
  if (typeof clearPendingVoiceSubmit === "function") {
    clearPendingVoiceSubmit();
  }
  if (typeof clearPendingVoiceBuffer === "function") {
    clearPendingVoiceBuffer();
  }
  if (typeof clearRecentVoiceSegments === "function") {
    clearRecentVoiceSegments();
  }
  const now = Date.now();
  if (now - lastWakeAckAudioAt < WAKE_ACK_AUDIO_DEBOUNCE_MS) {
    if (wakeCommandArmed) {
      wakeCommandArmedAt = now;
    }
    if (typeof syncWakeListening === "function") {
      syncWakeListening();
    }
    if (wakeCommandArmed) {
      if (typeof scheduleEnterAndroidCommandPhaseAfterWakeAck === "function") {
        scheduleEnterAndroidCommandPhaseAfterWakeAck();
      } else if (typeof enterAndroidCommandPhase === "function") {
        enterAndroidCommandPhase();
      }
    }
    return;
  }
  lastWakeAckAudioAt = now;
  await playImmediateWakeAckAudio();
  if (wakeCommandArmed) {
    wakeCommandArmedAt = Date.now();
    if (typeof refreshPostWakeVoiceSubmitEligibility === "function") {
      refreshPostWakeVoiceSubmitEligibility();
    }
  }
  if (typeof schedulePendingVoiceSubmit === "function") {
    schedulePendingVoiceSubmit();
  }
  if (typeof syncWakeListening === "function") {
    syncWakeListening();
  }
}

async function playVoice(text, options = {}) {
  const content = (text || "").trim();
  const forcePlayback = options.forcePlayback === true;
  if (content && !options.skipAnswerUpdate) {
    setAnswer(content, {
      animate: false,
      allowDuringWorking: options.allowDuringWorking === true,
      deferClearUntilSpeech: Boolean(voiceAvailable || forcePlayback),
    });
  }
  if (!content) {
    resumeAnswerClearAfterSpeech();
    return;
  }
  if (!voiceAvailable && !forcePlayback) {
    resumeAnswerClearAfterSpeech();
    return;
  }
  const playback = voicePlaybackQueue.then(() => playVoiceNow(text, options));
  voicePlaybackQueue = playback.catch(() => undefined);
  return playback;
}

async function playVoiceNow(text, options = {}) {
  const forcePlayback = options.forcePlayback === true;
  const suspendListening = options.suspendWakeListening !== false;
  if ((!voiceAvailable && !forcePlayback) || !text.trim()) {
    return;
  }
  if (suspendListening) {
    suspendWakeListening("speaking");
  }
  clearVoiceSource();
  speakingActive = true;
  updateEssenceState();
  try {
    const response = await nanoFetch("/api/voice", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new Error(data?.detail || "Voice playback failed.");
    }
    const blob = await response.blob();
    currentVoiceUrl = URL.createObjectURL(blob);
    voiceAudio.src = currentVoiceUrl;
    applyVoiceVolume();
    const playbackMode = await resumeVoiceAudioContext();
    await voiceAudio.play();
    if (playbackMode.analyserReady) {
      startVoiceLevelMonitor();
    }
    await waitForVoicePlayback();
  } catch (error) {
    replyStatus.textContent = `I answered, but voice playback failed: ${error.message}`;
  } finally {
    stopVoiceLevelMonitor();
    speakingActive = false;
    updateEssenceState();
    clearVoiceSource();
    resumeAnswerClearAfterSpeech();
    if (suspendListening) {
      resumeWakeListening("speaking");
    }
    syncWakeListening();
    if (wakeCommandArmed && typeof schedulePendingVoiceSubmit === "function") {
      schedulePendingVoiceSubmit();
    }
  }
}

function clearVoiceSource() {
  if (currentVoiceUrl) {
    URL.revokeObjectURL(currentVoiceUrl);
    currentVoiceUrl = null;
  }
  try {
    voiceAudio.pause();
    voiceAudio.currentTime = 0;
  } catch (_error) {
    /* ignore reset failures */
  }
  voiceAudio.removeAttribute("src");
  if (typeof voiceAudio.load === "function") {
    voiceAudio.load();
  }
}

function waitForVoicePlayback() {
  return new Promise((resolve) => {
    if (voiceAudio.ended) {
      resolve();
      return;
    }

    const finish = () => {
      voiceAudio.removeEventListener("ended", finish);
      voiceAudio.removeEventListener("error", finish);
      voiceAudio.removeEventListener("pause", onPause);
      resolve();
    };

    const onPause = () => {
      if (voiceAudio.ended) {
        finish();
        return;
      }
      const duration = Number(voiceAudio.duration);
      if (Number.isFinite(duration) && duration > 0 && voiceAudio.currentTime >= duration - 0.05) {
        finish();
      }
    };

    voiceAudio.addEventListener("ended", finish, { once: true });
    voiceAudio.addEventListener("error", finish, { once: true });
    if (!voiceAudio.paused) {
      voiceAudio.addEventListener("pause", onPause);
    }
  });
}

function answerNeedsYesNoConfirmation(text) {
  const lowered = text.toLowerCase();
  return lowered.includes("yes") && lowered.includes("no");
}

function answerNeedsTimerDuration(text) {
  const lowered = text.toLowerCase();
  return (
    lowered.includes("how long should the timer run") ||
    lowered.includes("didn't catch a duration") ||
    lowered.includes("how long should i set the timer") ||
    lowered.includes("what duration") ||
    (/\bhow long\b/.test(lowered) && /\btimer\b/.test(lowered)) ||
    (/\bhow many\b/.test(lowered) &&
      /\b(minute|minutes|second|seconds|hour|hours)\b/.test(lowered))
  );
}

function answerNeedsLightTargetDisambiguation(text) {
  const lowered = String(text || "").toLowerCase();
  return /\bwhich light\b/.test(lowered) || lowered.includes("which light did you mean");
}

function answerNeedsLightLevelFollowUp(text) {
  const lowered = String(text || "").toLowerCase();
  const snark =
    typeof LIGHT_LEVEL_THIRD_ATTEMPT_SNARK === "string"
      ? LIGHT_LEVEL_THIRD_ATTEMPT_SNARK.toLowerCase()
      : "take three";
  return (
    lowered.includes(snark.slice(0, 24)) ||
    lowered.includes("pick a command below") ||
    lowered.includes("tell me how to adjust the light") ||
    lowered.includes("how to adjust the light") ||
    lowered.includes("how would you like to adjust the light") ||
    lowered.includes("how would you like to adjust the lights") ||
    (lowered.includes("brightness") && lowered.includes("warmth") && lowered.includes("adjust"))
  );
}

function rearmVoiceFollowUpListeningIfNeeded() {
  if (!isWaitingForUserAnswer()) {
    return;
  }
  const kind = currentInputKind || currentAnswerPendingKind;
  if (!kind || typeof pendingListenStatus !== "function") {
    return;
  }
  if (
    kind === "timer_duration" ||
    kind === "light_target" ||
    kind === "light_level" ||
    kind.endsWith("_confirmation")
  ) {
    ensureDirectAnswerListening(pendingListenStatus(kind));
  }
}

function answerNeedsVoiceFollowUp(text) {
  const lowered = text.toLowerCase();
  return (
    answerNeedsTimerDuration(text) ||
    answerNeedsLightTargetDisambiguation(text) ||
    answerNeedsLightLevelFollowUp(text) ||
    lowered.includes("reply yes to proceed or no to cancel") ||
    answerNeedsYesNoConfirmation(text)
  );
}

function pendingListenStatus(kind) {
  const labels = {
    timer_duration: "Listening — say a duration.",
    light_target: "Listening — say which light.",
    light_level: "Listening — say brightness, warmth, warmer, cooler, or off.",
    wipe_confirmation: "Listening — say yes or no.",
    reboot_confirmation: "Listening — say yes or no.",
    service_restart_confirmation: "Listening — say yes or no.",
  };
  return labels[kind] || "Listening for your answer.";
}

function directAnswerListenStatus() {
  if (waitingForPresence) {
    return "Yes or no?";
  }
  return voiceAnswerPrompt;
}

function ensureDirectAnswerListening(statusText) {
  clearPendingVoiceSubmit();
  clearPendingVoiceBuffer();
  waitingForVoiceAnswer = true;
  voiceAnswerPrompt = statusText || directAnswerListenStatus();
  if (typeof refreshPostWakeVoiceSubmitEligibility === "function") {
    refreshPostWakeVoiceSubmitEligibility();
  }
  setVoiceStatus(voiceAnswerPrompt);
  syncVoiceListeningState();
  renderState();
  syncInputActions();
  if (!speakingActive) {
    scheduleAnswerTimeout();
  } else {
    answerTimeoutPending = true;
  }
}

async function enterPresenceListenMode(prompt) {
  const text = (prompt || "Are you there?").trim();
  waitingForFollowUp = false;
  waitingForPresence = true;
  setYesNoConfirmationActive(true);
  setAnswer(text, { animate: false, deferClearUntilSpeech: Boolean(voiceAvailable && text) });
  renderState();
  try {
    if (voiceAvailable && text) {
      await playVoice(text);
    }
  } finally {
    if (!waitingForPresence) {
      return;
    }
    ensureDirectAnswerListening("Yes or no?");
  }
}

function exitPresenceListenMode() {
  if (!waitingForPresence) {
    return;
  }
  waitingForPresence = false;
  waitingForVoiceAnswer = false;
  renderState();
}

async function handlePresenceDismissal(message) {
  const text = (message || "").trim();
  exitPresenceListenMode();
  if (text) {
    setAnswer(text, {
      animate: false,
      deferClearUntilSpeech: Boolean(voiceAvailable),
    });
    if (voiceAvailable) {
      await playVoice(text);
    }
  }
  returnToWakeDetection();
}

function armVoiceFollowUp(text, { yesNo = false, inputKind = null } = {}) {
  if (yesNo) {
    setYesNoConfirmationActive(true);
    currentInputKind = null;
  } else {
    waitingForFollowUp = true;
    currentInputKind = inputKind;
  }
  ensureDirectAnswerListening(text || "Listening for your answer.");
  syncInputActions();
}

function resetLocalActivityAfterVoiceResponse() {
  if (requestInFlight) {
    return;
  }
  if (currentActivitySnapshot.state === "working") {
    currentActivitySnapshot = {
      ...currentActivitySnapshot,
      state: "standby",
      detail: null,
    };
  }
}

function returnToWakeDetection({ skipRenderState = false } = {}) {
  if (typeof clearRoomLightFollowUp === "function") {
    clearRoomLightFollowUp();
  } else if (typeof clearLightTargetFollowUp === "function") {
    clearLightTargetFollowUp();
  }
  waitingForVoiceAnswer = false;
  waitingForFollowUp = false;
  waitingForPresence = false;
  waitingForYesNoConfirmation = false;
  currentAnswerPendingKind = null;
  currentPendingSnapshot = null;
  currentInputKind = null;
  suppressPendingRearm = false;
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
  lastInterimWakeCheck = { text: "", at: 0 };
  syncInputActions();
  resetLocalActivityAfterVoiceResponse();
  clearDebugVoiceCapture();
  if (voiceModeEnabled) {
    setVoiceStatus(resolveVoiceModeStatusText());
    ensureWakeWordListeningActive();
  } else {
    setVoiceStatus(voiceIdleStatusMessage());
  }
  if (!skipRenderState) {
    renderState();
  }
}
