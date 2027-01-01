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

function startVoiceLevelMonitor() {
  stopVoiceLevelMonitor();
  const tick = () => {
    if (typeof pushVoiceLevelToEssence === "function") {
      pushVoiceLevelToEssence(measureVoiceLevel());
    }
    voiceLevelFrame = requestAnimationFrame(tick);
  };
  voiceLevelFrame = requestAnimationFrame(tick);
}

function stopVoiceLevelMonitor() {
  if (voiceLevelFrame) {
    cancelAnimationFrame(voiceLevelFrame);
    voiceLevelFrame = null;
  }
  if (typeof pushVoiceLevelToEssence === "function") {
    pushVoiceLevelToEssence(0);
  }
}

async function fetchWakeAckLineText() {
  if (typeof nanoFetch !== "function") {
    return "";
  }
  const wakeResponse = await nanoFetch("/api/chat/wake");
  if (!wakeResponse.ok) {
    return "";
  }
  const wakeData = await wakeResponse.json();
  return String(wakeData.content || "").trim();
}

async function fetchSpokenWavBlob(text) {
  const line = String(text || "").trim();
  if (!line || typeof nanoFetch !== "function") {
    return null;
  }
  const response = await nanoFetch("/api/voice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: line }),
  });
  if (!response.ok) {
    return null;
  }
  return response.blob();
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
    return false;
  }
  if (!voiceAvailable && !forcePlayback) {
    resumeAnswerClearAfterSpeech();
    return false;
  }
  const playback = voicePlaybackQueue.then(() => playVoiceNow(text, options));
  voicePlaybackQueue = playback.catch(() => undefined);
  return playback;
}

async function playVoiceNow(text, options = {}) {
  const forcePlayback = options.forcePlayback === true;
  const suspendListening = options.suspendWakeListening !== false;
  const line = String(text || "").trim();
  if ((!voiceAvailable && !forcePlayback) || !line) {
    return false;
  }
  if (suspendListening) {
    suspendWakeListening("speaking");
  }
  clearVoiceSource();
  speakingActive = true;
  const suppressEssence =
    options.suppressEssenceStateUpdate === true ||
    (typeof isEssenceArrivalLayoutLocked === "function" && isEssenceArrivalLayoutLocked());
  if (!suppressEssence) {
    updateEssenceState();
  }
  try {
    const blob = await fetchSpokenWavBlob(line);
    if (!blob) {
      throw new Error("Voice playback failed.");
    }
    currentVoiceUrl = URL.createObjectURL(blob);
    voiceAudio.src = currentVoiceUrl;
    applyVoiceVolume();
    const playbackMode = await resumeVoiceAudioContext();
    await voiceAudio.play();
    if (playbackMode.analyserReady) {
      startVoiceLevelMonitor();
    }
    await waitForVoicePlayback();
    return true;
  } catch (error) {
    if (options.suppressPlaybackErrorStatus !== true && replyStatus) {
      replyStatus.textContent = `I answered, but voice playback failed: ${error.message}`;
    }
    return false;
  } finally {
    stopVoiceLevelMonitor();
    speakingActive = false;
    const suppressEssenceEnd =
      options.suppressEssenceStateUpdate === true ||
      (typeof isEssenceArrivalLayoutLocked === "function" && isEssenceArrivalLayoutLocked());
    if (!suppressEssenceEnd) {
      updateEssenceState();
    }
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