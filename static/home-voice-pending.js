function clearPendingVoiceBuffer() {
  pendingVoiceBuffer = "";
  syncDebugVoiceBuffer("");
}

function mergeVoiceTranscript(previous, next) {
  const prev = (previous || "").trim();
  const nextText = (next || "").trim();
  if (!nextText) {
    return prev;
  }
  if (!prev) {
    return nextText;
  }
  const prevLower = prev.toLowerCase();
  const nextLower = nextText.toLowerCase();
  if (prevLower === nextLower) {
    return prev;
  }
  if (nextLower.startsWith(prevLower)) {
    return nextText;
  }
  if (prevLower.startsWith(nextLower)) {
    return prev;
  }
  if (nextLower.includes(prevLower)) {
    return nextText;
  }
  if (prevLower.includes(nextLower)) {
    return prev;
  }
  const prevWords = prev.split(/\s+/);
  const nextWords = nextText.split(/\s+/);
  for (let overlap = Math.min(prevWords.length, nextWords.length); overlap > 0; overlap -= 1) {
    const prevSuffix = prevWords.slice(-overlap).join(" ").toLowerCase();
    const nextPrefix = nextWords.slice(0, overlap).join(" ").toLowerCase();
    if (prevSuffix === nextPrefix) {
      const merged = `${prevWords.slice(0, -overlap).join(" ")} ${nextText}`.trim();
      return merged || nextText;
    }
  }
  return nextText.length >= prev.length ? nextText : prev;
}

function updatePendingVoiceBuffer(transcript) {
  pendingVoiceBuffer = mergeVoiceTranscript(pendingVoiceBuffer, transcript);
  syncDebugVoiceBuffer(pendingVoiceBuffer);
}

function clearPendingVoiceSubmit() {
  if (pendingVoiceSubmitTimer !== null) {
    window.clearTimeout(pendingVoiceSubmitTimer);
    pendingVoiceSubmitTimer = null;
  }
}

function resolvePendingVoiceDebounceMs() {
  if (
    wakeCommandArmed &&
    typeof usesAndroidPiStt === "function" &&
    usesAndroidPiStt()
  ) {
    return PENDING_VOICE_DEBOUNCE_ARMED_MS;
  }
  return PENDING_VOICE_DEBOUNCE_MS;
}

function resolveWakeCommandGraceMs() {
  if (lastWakeSource === "kws") {
    return WAKE_COMMAND_GRACE_KWS_MS;
  }
  return WAKE_COMMAND_GRACE_MS;
}

function schedulePendingVoiceSubmit() {
  clearPendingVoiceSubmit();
  const delayMs = resolvePendingVoiceDebounceMs();
  pendingVoiceSubmitTimer = window.setTimeout(() => {
    pendingVoiceSubmitTimer = null;
    void flushPendingVoiceSubmit();
  }, delayMs);
}

function extractVoiceCommandForSubmit(text) {
  const trimmed = (text || "").trim();
  if (!trimmed) {
    return null;
  }
  const match = matchWakeWordPrefix(trimmed);
  if (!match) {
    return null;
  }
  const command = textAfterWakeWord(trimmed, match);
  if (!command || isWakeWordOnlyMessage(command)) {
    return null;
  }
  return command;
}

function resolvePendingVoiceMessage(merged) {
  const text = (merged || "").trim();
  if (!text) {
    return null;
  }
  if (
    typeof usesAndroidPiStt === "function" &&
    usesAndroidPiStt() &&
    !acceptsVoiceWithoutWakeWord() &&
    typeof androidIsPostWakeVoiceCapture === "function" &&
    !androidIsPostWakeVoiceCapture(false)
  ) {
    return extractVoiceCommandForSubmit(text);
  }
  if (acceptsVoiceWithoutWakeWord()) {
    const wakeMatch = matchWakeWordPrefix(text);
    if (wakeMatch) {
      return textAfterWakeWord(text, wakeMatch) || null;
    }
    return text;
  }
  if (
    wakeCommandArmed ||
    (typeof androidAcceptsBareCommand === "function" && androidAcceptsBareCommand()) ||
    (typeof isPostWakeVoiceSubmitEligible === "function" && isPostWakeVoiceSubmitEligible())
  ) {
    return normalizeArmedVoiceCommand(text);
  }
  if (
    typeof isRoomLightFollowUpActive === "function" &&
    isRoomLightFollowUpActive() &&
    typeof normalizeArmedVoiceCommand === "function"
  ) {
    return normalizeArmedVoiceCommand(text);
  }
  if (
    (typeof isWaitingForUserAnswer === "function" && isWaitingForUserAnswer()) &&
    typeof normalizeArmedVoiceCommand === "function"
  ) {
    return normalizeArmedVoiceCommand(text);
  }
  return extractVoiceCommandForSubmit(text);
}

function isWakeWordOnlyUtterance(text) {
  const trimmed =
    typeof normalizeWakeTranscriptForDetection === "function"
      ? normalizeWakeTranscriptForDetection(text)
      : typeof normalizeWakeTranscriptText === "function"
        ? normalizeWakeTranscriptText(text)
        : (text || "").trim();
  if (!trimmed) {
    return false;
  }
  if (WAKE_NAME_ONLY_PATTERN.test(trimmed)) {
    return true;
  }
  const match = matchWakeWordPrefix(trimmed);
  if (!match) {
    return false;
  }
  return !textAfterWakeWord(trimmed, match);
}

function detectWakeWordOnBuffer() {
  expireWakeCommandWindowIfNeeded();
  if (acceptsVoiceWithoutWakeWord() || isWakeCommandListenActive()) {
    return;
  }
  const text = pendingVoiceBuffer.trim();
  if (!text) {
    return;
  }
  if (
    typeof shouldUseStrictAndroidWakeDetection === "function" &&
    shouldUseStrictAndroidWakeDetection()
  ) {
    if (
      typeof matchesStrictAndroidWakePhrase !== "function" ||
      !matchesStrictAndroidWakePhrase(text)
    ) {
      return;
    }
  } else if (!isWakeWordOnlyUtterance(text)) {
    return;
  }
  armWakeCommandWindow({ source: "stt" });
  acknowledgeWakeWordOnly();
}

async function flushPendingVoiceSubmit() {
  if (
    typeof getActiveViewSession === "function" &&
    getActiveViewSession() === "drive"
  ) {
    clearPendingVoiceBuffer();
    return;
  }
  const merged = pendingVoiceBuffer.trim();
  if (requestInFlight) {
    const candidate = resolvePendingVoiceMessage(merged) || merged;
    if (
      typeof tryCancelInFlightBackendTaskFromMessage === "function" &&
      (await tryCancelInFlightBackendTaskFromMessage(candidate, "voice"))
    ) {
      clearPendingVoiceSubmit();
      clearPendingVoiceBuffer();
      return;
    }
    return;
  }
  if (countdownCreateInFlight || stopwatchCreateInFlight) {
    return;
  }
  if (typeof wakeAckInFlight !== "undefined" && wakeAckInFlight) {
    return;
  }
  if (
    speakingActive &&
    !(typeof isWaitingForUserAnswer === "function" && isWaitingForUserAnswer())
  ) {
    return;
  }
  if (!merged) {
    return;
  }
  if (wakeCommandArmed) {
    const now = Date.now();
    if (now > wakeCommandArmedUntil) {
      resetWakeCommandWindow();
      if (
        (typeof androidAcceptsBareCommand !== "function" || !androidAcceptsBareCommand()) &&
        (typeof shouldPreserveVoiceBufferAfterWakeExpiry !== "function" ||
          !shouldPreserveVoiceBufferAfterWakeExpiry())
      ) {
        clearPendingVoiceBuffer();
        return;
      }
    } else {
      const graceMs = resolveWakeCommandGraceMs();
      if (now - wakeCommandArmedAt < graceMs) {
        const retryMs = Math.max(50, graceMs - (now - wakeCommandArmedAt) + 40);
        clearPendingVoiceSubmit();
        pendingVoiceSubmitTimer = window.setTimeout(() => {
          pendingVoiceSubmitTimer = null;
          void flushPendingVoiceSubmit();
        }, retryMs);
        return;
      }
    }
  }
  const message = resolvePendingVoiceMessage(merged);
  if (!message) {
    if (isWakeWordOnlyUtterance(merged)) {
      clearPendingVoiceBuffer();
    }
    return;
  }
  if (shouldIgnoreDuplicateVoiceMessage(message)) {
    return;
  }
  let debugSubmitted = message;
  if (typeof normalizeLightChatTranscriptDetailed === "function") {
    const detailed = normalizeLightChatTranscriptDetailed(message);
    if (typeof resolveUserLightSpeechDisplay === "function") {
      debugSubmitted = resolveUserLightSpeechDisplay(
        message,
        detailed.normalized,
        detailed.corrections,
      ).text;
    } else if (typeof resolveVisibleLightTranscript === "function") {
      debugSubmitted = resolveVisibleLightTranscript(message, detailed.normalized);
    }
  }
  updateDebugVoiceSubmitted(debugSubmitted);
  clearPendingVoiceSubmit();
  clearPendingVoiceBuffer();
  if (wakeCommandArmed) {
    resetWakeCommandWindow();
  }
  clearRecentVoiceSegments();
  if (typeof submitMessage !== "function") {
    return;
  }
  suspendWakeListening("request");
  try {
    await submitMessage(message, "voice");
    if (typeof clearPostWakeVoiceSubmitEligibility === "function") {
      const keepCaptureWindow =
        (typeof isRoomLightFollowUpActive === "function" && isRoomLightFollowUpActive()) ||
        (typeof isWaitingForUserAnswer === "function" && isWaitingForUserAnswer());
      if (!keepCaptureWindow) {
        clearPostWakeVoiceSubmitEligibility();
      }
    }
    if (typeof setAndroidLastSubmitDebug === "function") {
      setAndroidLastSubmitDebug("ok", "pending");
    }
    if (typeof resetAndroidVoiceSessionPhase === "function") {
      resetAndroidVoiceSessionPhase();
    }
  } finally {
    resumeWakeListening("request");
    syncWakeListening();
  }
}

function expireWakeCommandWindowIfNeeded() {
  if (!wakeCommandArmed || wakeCommandArmedUntil <= 0) {
    return false;
  }
  if (Date.now() <= wakeCommandArmedUntil) {
    return false;
  }
  resetWakeCommandWindow();
  return true;
}

function armWakeCommandWindow(options = {}) {
  clearPendingVoiceBuffer();
  const source = String(options.source || lastWakeSource || "stt").trim();
  lastWakeSource = source;
  if (
    typeof shouldUseAndroidWebSpeechWake === "function" &&
    shouldUseAndroidWebSpeechWake() &&
    typeof stopWakeWordRecognitionOnly === "function" &&
    wakeWordRecognition
  ) {
    stopWakeWordRecognitionOnly();
  }
  wakeCommandArmed = true;
  wakeCommandArmedAt = Date.now();
  wakeCommandArmedUntil = wakeCommandArmedAt + WAKE_COMMAND_WINDOW_MS;
  waitingForWakeCommand = true;
  if (typeof enterAndroidWakeAckPhase === "function") {
    enterAndroidWakeAckPhase();
  }
  if (typeof refreshPostWakeVoiceSubmitEligibility === "function") {
    refreshPostWakeVoiceSubmitEligibility();
  }
  if (typeof scheduleAndroidArmedCommandCapture === "function") {
    scheduleAndroidArmedCommandCapture();
  }
  if (typeof renderState === "function") {
    renderState();
  }
  if (typeof syncDebugNanoState === "function") {
    syncDebugNanoState();
  }
}

function shouldPlayWakeAckForTranscript(text) {
  const trimmed = (text || "").trim();
  if (!trimmed) {
    return false;
  }
  if (isWakeWordOnlyUtterance(trimmed)) {
    return true;
  }
  for (const candidate of voiceTranscriptCandidates(trimmed)) {
    if (isWakeWordOnlyUtterance(candidate)) {
      return true;
    }
  }
  return false;
}

function normalizeArmedVoiceCommand(text) {
  const trimmed = (text || "").trim();
  if (!trimmed) {
    return null;
  }
  const wakeMatch = matchWakeWordPrefix(trimmed);
  if (wakeMatch) {
    const afterWake = textAfterWakeWord(trimmed, wakeMatch);
    return afterWake || null;
  }
  if (WAKE_FRAGMENT_PATTERN.test(trimmed)) {
    return null;
  }
  if (trimmed.length < 3) {
    return null;
  }
  if (/^(?:um+|uh+|hmm+)$/i.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function clearRecentVoiceSegments() {
  recentVoiceSegments = [];
}

function pruneRecentVoiceSegments(now = Date.now()) {
  recentVoiceSegments = recentVoiceSegments.filter(
    (segment) => now - segment.at <= VOICE_SEGMENT_BUFFER_MS,
  );
}

function pushRecentVoiceSegment(text) {
  const trimmed = (text || "").trim();
  if (!trimmed) {
    return;
  }
  const now = Date.now();
  pruneRecentVoiceSegments(now);
  recentVoiceSegments.push({ text: trimmed, at: now });
}

function combinedRecentVoiceText() {
  pruneRecentVoiceSegments();
  return recentVoiceSegments.map((segment) => segment.text).join(" ");
}

function voiceTranscriptCandidates(transcript) {
  const text = (transcript || "").trim();
  if (!text) {
    return [];
  }
  const candidates = [text];
  const combined = combinedRecentVoiceText();
  if (combined && combined !== text && !candidates.includes(combined)) {
    candidates.unshift(combined);
  }
  if (recentVoiceSegments.length > 0) {
    const previous = recentVoiceSegments[recentVoiceSegments.length - 1].text;
    if (previous.toLowerCase() !== text.toLowerCase()) {
      const withPrevious = `${previous} ${text}`.trim();
      if (withPrevious && !candidates.includes(withPrevious)) {
        candidates.unshift(withPrevious);
      }
    }
  }
  return candidates;
}

function isWakeWordOnlyMessage(text) {
  const trimmed = (text || "").trim();
  if (!trimmed) {
    return true;
  }
  if (WAKE_FRAGMENT_PATTERN.test(trimmed)) {
    return true;
  }
  const match = matchWakeWordPrefix(trimmed);
  if (!match) {
    return false;
  }
  return !textAfterWakeWord(trimmed, match);
}

function acknowledgeWakeWordOnly() {
  if (typeof wakeAckInFlight !== "undefined" && wakeAckInFlight) {
    return;
  }
  if (typeof setVoiceStatus === "function") {
    setVoiceStatus(VOICE_READY_HEADLINE);
  }
  if (typeof renderState === "function") {
    renderState();
  }
  if (typeof playWakeAcknowledgment === "function") {
    void playWakeAcknowledgment();
  }
}

function textAfterWakeWord(text, match) {
  return text.slice(match.index + match[0].length).replace(/^[\s,.:;-]+/, "").trim();
}

function acceptsVoiceWithoutWakeWord() {
  return (
    waitingForVoiceAnswer ||
    waitingForFollowUp ||
    waitingForPresence ||
    waitingForYesNoConfirmation
  );
}

function shouldIgnoreDuplicateVoiceMessage(message) {
  const now = Date.now();
  if (message === lastVoiceSubmission.text && now - lastVoiceSubmission.at < 4000) {
    return true;
  }
  lastVoiceSubmission = { text: message, at: now };
  return false;
}
