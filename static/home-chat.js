function shouldSkipRequestAck(message, source, commandHint, context = {}) {
  if (context.isPendingInputAnswer) {
    return true;
  }
  if (isBareTimerStartMessage(message)) {
    return true;
  }
  if (extractTimerDurationSecondsFromMessage(message) > 0) {
    return true;
  }
  if (context.isTimerDurationSubmit) {
    return true;
  }
  if (commandHint && typeof isTimerToolCommand === "function" && isTimerToolCommand(commandHint)) {
    return true;
  }
  if (commandHint && typeof isStopwatchToolCommand === "function" && isStopwatchToolCommand(commandHint)) {
    return true;
  }
  if (isStopwatchStartMessage(message)) {
    return true;
  }
  if (commandHint && typeof isRoomLightToolCommand === "function" && isRoomLightToolCommand(commandHint)) {
    return true;
  }
  return false;
}

function shouldSkipTimerStartSpeech(context = {}) {
  return Boolean(context.isTimerDurationSubmit);
}

async function sendMessage() {
  const message = messageBox.value.trim();
  if (!message) {
    replyStatus.textContent = "Write a message first.";
    return;
  }
  if (isViewSessionActive()) {
    if (tryHandleUiCommand(message, "text")) {
      if (lastUiCommandResult) {
        await completeUiCommand("text");
      }
      messageBox.value = "";
      return;
    }
    replyStatus.textContent = "Type close to dismiss.";
    return;
  }
  if (tryHandleUiCommand(message, "text")) {
    if (lastUiCommandResult) {
      await completeUiCommand("text");
    }
    messageBox.value = "";
    return;
  }
  if (
    requestInFlight &&
    typeof isCancelInFlightTaskPhrase === "function" &&
    isCancelInFlightTaskPhrase(message)
  ) {
    if (typeof showUserSpeech === "function") {
      showUserSpeech(message);
    }
    await cancelInFlightBackendTask("text");
    messageBox.value = "";
    return;
  }
  if (isBusy()) {
    replyStatus.textContent = "I'm still working. Wait for the current task to finish.";
    return;
  }
  await submitMessage(message, "text");
  messageBox.value = "";
  closeKeyboardPanel();
}

async function acknowledgeRequest(source, commandHint) {
  const commandLabel = (commandHint?.label || "").trim();
  const ackText = pickTaskAck();
  currentActivitySnapshot = {
    ...currentActivitySnapshot,
    state: "working",
    headline: ackText,
    detail: commandLabel || RECEIVED_DETAIL,
  };
  setAnswer(ackText, {
    animate: true,
    allowDuringWorking: true,
    isTaskAck: true,
  });
  renderState();
  const shouldSpeakAck = voiceAvailable || source === "voice";
  if (shouldSpeakAck) {
    if (source === "voice") {
      await resumeVoiceAudioContext();
    }
    await playVoice(ackText, {
      skipAnswerUpdate: true,
      allowDuringWorking: true,
      forcePlayback: source === "voice",
    });
  }
}

async function submitDefaultNoAnswer() {
  if (!isWaitingForUserAnswer() || requestInFlight) {
    return;
  }
  clearAnswerTimeoutTimer();
  answerTimeoutPending = false;
  if (typeof isRoomLightFollowUpActive === "function" && isRoomLightFollowUpActive()) {
    const kind =
      typeof getRoomLightFollowUpKind === "function" ? getRoomLightFollowUpKind() : "light_level";
    if (kind === "light_level" && typeof retryRoomLightFollowUp === "function") {
      await retryRoomLightFollowUp("voice");
      return;
    }
    if (typeof retryRoomLightFollowUp === "function") {
      await retryRoomLightFollowUp("voice");
      return;
    }
  }
  await submitMessage(DEFAULT_NO_ANSWER, "voice");
}

async function submitLightLevelFallbackChip(message, commandHint) {
  const text = String(message || "").trim();
  if (!text || reconnectInProgress) {
    return;
  }
  if (!roomLightFallbackButtonsActive) {
    return;
  }
  if (isBusy()) {
    replyStatus.textContent = "I'm still working. Wait for the current task to finish.";
    return;
  }
  if (requestInFlight) {
    return;
  }
  const source = commandHint?.id ? "command" : "text";
  if (messageBox) {
    messageBox.value = text;
  }
  await submitMessage(text, source, commandHint, { skipRoomLightFollowUpGate: true });
  if (messageBox) {
    messageBox.value = "";
  }
  if (typeof closeKeyboardPanel === "function") {
    closeKeyboardPanel();
  }
}

async function submitInputAnswer(answer) {
  if (reconnectInProgress) {
    return;
  }
  if (!inputActions || inputActions.hidden) {
    return;
  }
  const isYesNo = answer === "yes" || answer === "no";
  const hint =
    isYesNo && (waitingForYesNoConfirmation || waitingForPresence)
      ? { confirmationAnswer: true }
      : { inputAnswer: true };
  let message = answer;
  if (
    !isYesNo &&
    (currentAnswerPendingKind === "timer_duration" || currentInputKind === "timer_duration")
  ) {
    if (countdownCreateInFlight) {
      return;
    }
    const raw = String(answer || "").trim();
    if (/^cancel$/i.test(raw)) {
      clearTimerDurationPromptState();
      replyStatus.textContent = "";
      if (typeof clearAnswerOutput === "function") {
        clearAnswerOutput();
      }
      return;
    }
    const durationSeconds = parseTimerDurationSeconds(raw);
    await commitDurationSeconds(durationSeconds, { displayMessage: raw, source: "text" });
    return;
  }
  if (requestInFlight) {
    return;
  }
  await submitMessage(message, "text", hint);
}

async function submitConfirmationAnswer(answer) {
  await submitInputAnswer(answer);
}

function findToolCommandById(commandId) {
  const targetId = String(commandId || "").trim().toLowerCase();
  if (!targetId || !Array.isArray(toolCommands)) {
    return null;
  }
  return (
    toolCommands.find((command) => String(command?.id || "").trim().toLowerCase() === targetId) ||
    null
  );
}

async function followUpClearAllTimersOnServer() {
  let snapshot;
  try {
    snapshot = await loadSnapshot();
  } catch (_error) {
    return;
  }
  const remainingStopwatches = extractStopwatchSeedTimers(snapshot);
  const remainingCountdown = extractCountdownTimersFromSnapshot(snapshot);
  if (remainingStopwatches.length > 0) {
    const stopCommand = findToolCommandById("stop_stopwatches");
    const stopMessage = stopCommand ? resolveToolCommandMessage(stopCommand) : "";
    if (stopMessage) {
      await submitMessage(stopMessage, "command", stopCommand, { skipClearAllFollowUp: true });
    }
  }
  if (remainingCountdown.length > 0) {
    const cancelCommand = findToolCommandById("cancel_timers");
    const cancelMessage = cancelCommand ? resolveToolCommandMessage(cancelCommand) : "";
    if (cancelMessage) {
      await submitMessage(cancelMessage, "command", cancelCommand, { skipClearAllFollowUp: true });
    }
  }
}

function armVoiceFollowUpIfNeeded(answerText, { inferCommandFromMessage } = {}) {
  if (!answerNeedsVoiceFollowUp(answerText)) {
    return false;
  }
  if (!pendingSystemCommandId && inferCommandFromMessage) {
    const inferredCommandId =
      inferSystemCommandFromMessage(inferCommandFromMessage) || inferSystemCommandFromText(answerText);
    if (inferredCommandId) {
      setPendingSystemCommand(inferredCommandId);
    }
  }
  const isYesNoConfirmation =
    answerNeedsYesNoConfirmation(answerText) ||
    answerText.toLowerCase().includes("reply yes to proceed or no to cancel") ||
    Boolean(pendingSystemCommandId);
  const isTimerFollowUp = answerNeedsTimerDuration(answerText);
  const isLightTargetFollowUp = answerNeedsLightTargetDisambiguation(answerText);
  const isLightLevelFollowUp = answerNeedsLightLevelFollowUp(answerText);
  let listenStatus = "Listening for your answer.";
  let followUpKind = null;
  if (isYesNoConfirmation) {
    listenStatus = "Listening — say yes or no.";
  } else if (isLightTargetFollowUp) {
    followUpKind = "light_target";
    listenStatus = pendingListenStatus("light_target");
    currentAnswerPendingKind = "light_target";
    if (typeof beginRoomLightFollowUp === "function") {
      beginRoomLightFollowUp("light_target", answerText);
    } else if (typeof beginLightTargetFollowUp === "function") {
      beginLightTargetFollowUp(answerText);
    }
  } else if (isLightLevelFollowUp) {
    followUpKind = "light_level";
    listenStatus = pendingListenStatus("light_level");
    currentAnswerPendingKind = "light_level";
    if (typeof beginRoomLightFollowUp === "function") {
      beginRoomLightFollowUp("light_level", answerText);
    } else if (typeof beginLightLevelFollowUp === "function") {
      beginLightLevelFollowUp(answerText);
    }
  } else if (isTimerFollowUp) {
    followUpKind = "timer_duration";
    listenStatus = pendingListenStatus("timer_duration");
  }
  const followUpPrompt = isYesNoConfirmation
    ? "Reply yes to confirm or no to cancel."
    : listenStatus;
  setVoiceStatus(listenStatus);
  armVoiceFollowUp(followUpPrompt, {
    yesNo: isYesNoConfirmation,
    inputKind: followUpKind,
  });
  return true;
}

function buildSubmitMessageContext(message, source, commandHint, options = {}) {
  const skipClearAllFollowUp = Boolean(options.skipClearAllFollowUp);
  const confirmationAnswer = Boolean(commandHint?.confirmationAnswer);
  const inputAnswer = Boolean(commandHint?.inputAnswer);
  const typedConfirmationAnswer =
    !confirmationAnswer &&
    (message === "yes" || message === "no") &&
    (waitingForYesNoConfirmation || waitingForPresence);
  const isConfirmationAnswer = confirmationAnswer || typedConfirmationAnswer;
  const isPendingInputAnswer = isConfirmationAnswer || inputAnswer;
  const isVoicePendingAnswer =
    source === "voice" &&
    (waitingForFollowUp ||
      waitingForVoiceAnswer ||
      waitingForYesNoConfirmation ||
      currentAnswerPendingKind === "reboot_confirmation" ||
      currentAnswerPendingKind === "service_restart_confirmation" ||
      currentAnswerPendingKind === "wipe_confirmation" ||
      currentAnswerPendingKind === "timer_duration" ||
      currentInputKind === "timer_duration" ||
      currentAnswerPendingKind === "light_target" ||
      currentInputKind === "light_target" ||
      currentAnswerPendingKind === "light_level" ||
      currentInputKind === "light_level");
  const isTimerDurationSubmit =
    inputAnswer &&
    (currentAnswerPendingKind === "timer_duration" || currentInputKind === "timer_duration");

  return {
    clearAllRequested:
      !skipClearAllFollowUp &&
      (isClearAllTimersCommand(commandHint) || isClearAllTimersMessage(message)),
    confirmationAnswer,
    inputAnswer,
    isConfirmationAnswer,
    isPendingInputAnswer,
    isVoicePendingAnswer,
    isTimerDurationSubmit,
    finalizeLightLevelFallback: Boolean(options.finalizeLightLevelFallback),
  };
}

function prepareSubmitMessageState(message, source, commandHint, context) {
  const { isConfirmationAnswer, inputAnswer, isVoicePendingAnswer } = context;

  if (context.isPendingInputAnswer || isVoicePendingAnswer) {
    suppressPendingRearm = true;
  }

  clearAnswerTimeoutTimer();
  answerTimeoutPending = false;
  waitingForYesNoConfirmation = false;
  syncInputActions();

  if (isConfirmationAnswer) {
    returnToWakeDetection();
  } else if (inputAnswer || isVoicePendingAnswer) {
    waitingForFollowUp = false;
    waitingForVoiceAnswer = false;
    currentInputKind = null;
    if (typeof clearRoomLightFollowUp === "function") {
      clearRoomLightFollowUp();
    } else if (typeof clearLightTargetFollowUp === "function") {
      clearLightTargetFollowUp();
    }
    syncInputActions();
  }

  if (isSystemCommandId(commandHint?.id)) {
    setPendingSystemCommand(commandHint.id);
  }
  if (isClearAllTimersCommand(commandHint) || isClearAllTimersMessage(message)) {
    clearAllLocalTimerState();
  }
}

async function postAgentChatBody(body) {
  const fetchOptions = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  };
  if (activeChatAbortController) {
    fetchOptions.signal = activeChatAbortController.signal;
  }
  const response = await nanoFetch("/api/chat", fetchOptions);
  const data = await response.json();
  return { response, data };
}

async function sendChatRequest(message, source, commandHint, options = {}) {
  replyStatus.textContent = source === "voice" ? "Sending voice command..." : "Sending...";
  if (typeof beginChatAbortController === "function") {
    beginChatAbortController();
  }
  if (typeof beginBackendProcessingNoticeTimer === "function") {
    beginBackendProcessingNoticeTimer();
  }
  try {
    const body = {
      message,
      mode: "agent",
    };
    let usedRoomLightCommandEnvelope = false;
    if (
      options.lightLevelFallback &&
      typeof buildLightLevelFallbackChatBody === "function" &&
      buildLightLevelFallbackChatBody(body, message)
    ) {
      usedRoomLightCommandEnvelope = true;
    } else if (typeof appendRoomLightFastPathToChatBody === "function") {
      usedRoomLightCommandEnvelope = Boolean(
        appendRoomLightFastPathToChatBody(body, source, commandHint, options),
      );
    }
    let { response, data } = await postAgentChatBody(body);
    if (
      !response.ok &&
      usedRoomLightCommandEnvelope &&
      response.status >= 500 &&
      source === "command"
    ) {
      const fallbackMessage = String(options.displayMessage || body.message || message).trim();
      if (fallbackMessage) {
        ({ response, data } = await postAgentChatBody({
          message: fallbackMessage,
          mode: "agent",
        }));
      }
    }
    if (!response.ok) {
      throw new Error(data.detail || data.content || "Chat request failed.");
    }
    return {
      answerText: data.content,
      shouldSpeak: data.speak !== false,
      roomLight: data.room_light ?? null,
      lightFollowUpActions: data.light_follow_up_actions ?? null,
    };
  } finally {
    if (typeof clearBackendProcessingNoticeTimer === "function") {
      clearBackendProcessingNoticeTimer();
    }
    if (typeof clearChatAbortController === "function") {
      clearChatAbortController();
    }
  }
}

async function finalizeChatRequest(context) {
  requestInFlight = false;
  if (reconnectInProgress) {
    return;
  }
  await syncRuntimeStatus();
  if (rebootPendingFromStatus && !reconnectInProgress && typeof beginNanoReconnect === "function") {
    void beginNanoReconnect("reboot_pi");
  }
  if (restartPendingFromStatus && !reconnectInProgress && typeof beginNanoReconnect === "function") {
    void beginNanoReconnect("restart_nano");
  }
  if (context.clearAllRequested) {
    await followUpClearAllTimersOnServer();
  }
  if (context.isConfirmationAnswer) {
    returnToWakeDetection();
  }
}

async function handleChatSystemCommand(answerText, shouldSpeak) {
  const systemResponse = handleSystemCommandResponse(answerText);
  if (!systemResponse.handled) {
    return false;
  }
  if (systemResponse.reconnect) {
    returnToWakeDetection();
    if (typeof clearAnswerOutput === "function") {
      clearAnswerOutput();
    }
    if (typeof playSystemCommandVoiceAck === "function") {
      await playSystemCommandVoiceAck(systemResponse.kind, shouldSpeak);
    }
    void beginNanoReconnect(systemResponse.kind);
    return true;
  }
  if (shouldSpeak) {
    await playVoice(answerText);
  }
  returnToWakeDetection();
  return true;
}

async function handleChatConfirmation(answerText, shouldSpeak) {
  resetStandbySnapshot();
  if (shouldSpeak) {
    await playVoice(answerText);
  }
  suppressPendingRearm = false;
}

async function revealLightFollowUpButtonsAfterSpeech() {
  if (typeof revealPendingLightFollowUpButtons !== "function") {
    return;
  }
  if (!revealPendingLightFollowUpButtons()) {
    return;
  }
  const kind = currentInputKind || currentAnswerPendingKind;
  if (
    kind === "light_level" &&
    typeof rearmRoomLightFollowUpListening === "function"
  ) {
    await rearmRoomLightFollowUpListening(kind);
  }
}

async function handleChatVoiceFollowUp(answerText, shouldSpeak, message) {
  if (pendingLightFollowUpFromChat) {
    const introSource = String(
      pendingLightFollowUpFromChat.content || answerText || "",
    ).trim();
    const snarkLine =
      typeof buildRoomLightThirdAttemptSpeechLine === "function"
        ? buildRoomLightThirdAttemptSpeechLine(introSource)
        : introSource;
    if (typeof clearAnswerOutput === "function") {
      clearAnswerOutput();
    }
    if (shouldSpeak && snarkLine && typeof playVoice === "function") {
      await playVoice(snarkLine);
    }
    await revealLightFollowUpButtonsAfterSpeech();
    suppressPendingRearm = false;
    return;
  }

  if (isWaitingForUserAnswer()) {
    if (shouldSpeak) {
      await playVoice(answerText);
    }
    await revealLightFollowUpButtonsAfterSpeech();
    if (!armVoiceFollowUpIfNeeded(answerText)) {
      returnToWakeDetection();
    } else if (typeof rearmVoiceFollowUpListeningIfNeeded === "function") {
      rearmVoiceFollowUpListeningIfNeeded();
    }
    suppressPendingRearm = false;
    return;
  }

  const needsFollowUp = answerNeedsVoiceFollowUp(answerText);
  if (needsFollowUp) {
    if (shouldSpeak) {
      await playVoice(answerText);
    }
    await revealLightFollowUpButtonsAfterSpeech();
    armVoiceFollowUpIfNeeded(answerText, { inferCommandFromMessage: message });
    if (typeof rearmVoiceFollowUpListeningIfNeeded === "function") {
      rearmVoiceFollowUpListeningIfNeeded();
    }
    suppressPendingRearm = false;
    return;
  }

  if (!shouldSpeak) {
    await revealLightFollowUpButtonsAfterSpeech();
    returnToWakeDetection();
    return;
  }

  await playVoice(answerText);
  await revealLightFollowUpButtonsAfterSpeech();
  returnToWakeDetection();
}

async function completePiVoiceCommandResult(result) {
  if (
    typeof getActiveViewSession === "function" &&
    getActiveViewSession() === "drive"
  ) {
    return false;
  }
  if (requestInFlight || countdownCreateInFlight || stopwatchCreateInFlight) {
    if (typeof setAndroidLastSubmitDebug === "function") {
      setAndroidLastSubmitDebug("skipped", "busy");
    }
    return false;
  }
  const rawTranscript = String(result?.transcript || "").trim();
  if (typeof updateDebugVoiceSttRaw === "function") {
    updateDebugVoiceSttRaw(rawTranscript);
  }
  if (
    typeof usesAndroidPiStt === "function" &&
    usesAndroidPiStt() &&
    typeof androidIsPostWakeVoiceCapture === "function" &&
    !androidIsPostWakeVoiceCapture(false)
  ) {
    if (typeof tryWakeWordOnInterim === "function") {
      tryWakeWordOnInterim(rawTranscript);
    }
    if (typeof setAndroidLastSubmitDebug === "function") {
      setAndroidLastSubmitDebug("skipped", "awaiting wake");
    }
    return false;
  }
  let message = rawTranscript;
  const postWake =
    wakeCommandArmed ||
    (typeof isPostWakeVoiceSubmitEligible === "function" && isPostWakeVoiceSubmitEligible());
  if (postWake && typeof normalizeArmedVoiceCommand === "function") {
    message = normalizeArmedVoiceCommand(rawTranscript) || "";
  }
  if (!message) {
    message = String(result?.normalized_transcript || rawTranscript).trim();
  }
  if (
    !message &&
    typeof isWakeWordOnlyUtterance === "function" &&
    isWakeWordOnlyUtterance(rawTranscript)
  ) {
    if (typeof setAndroidLastSubmitDebug === "function") {
      setAndroidLastSubmitDebug("skipped", "wake only");
    }
    if (typeof tryWakeWordOnInterim === "function") {
      tryWakeWordOnInterim(rawTranscript);
    }
    return false;
  }
  if (!message) {
    if (typeof setAndroidLastSubmitDebug === "function") {
      setAndroidLastSubmitDebug("skipped", "empty message");
    }
    return false;
  }
  if (typeof resetWakeCommandWindow === "function") {
    resetWakeCommandWindow();
  }
  if (typeof clearPendingVoiceBuffer === "function") {
    clearPendingVoiceBuffer();
  }
  if (typeof clearRecentVoiceSegments === "function") {
    clearRecentVoiceSegments();
  }

  if (
    typeof isRoomLightFollowUpActive === "function" &&
    isRoomLightFollowUpActive() &&
    typeof handleRoomLightPendingFollowUp === "function"
  ) {
    const followUpResult = await handleRoomLightPendingFollowUp(message, "voice");
    if (followUpResult.handled) {
      if (typeof setAndroidLastSubmitDebug === "function") {
        setAndroidLastSubmitDebug("ok", "light-follow-up");
      }
      let visibleSpeech = rawTranscript || message;
      if (typeof normalizeLightChatTranscriptDetailed === "function") {
        const detailed = normalizeLightChatTranscriptDetailed(message);
        if (typeof resolveUserLightSpeechDisplay === "function") {
          visibleSpeech = resolveUserLightSpeechDisplay(
            rawTranscript || message,
            detailed.normalized,
            detailed.corrections,
          ).text;
        }
      }
      showUserSpeech(visibleSpeech);
      return true;
    }
  }

  const context = buildSubmitMessageContext(message, "voice", null, {});
  prepareSubmitMessageState(message, "voice", null, context);

  let visibleSpeech = rawTranscript || message;
  if (typeof normalizeLightChatTranscriptDetailed === "function") {
    const detailed = normalizeLightChatTranscriptDetailed(message);
    if (typeof resolveUserLightSpeechDisplay === "function") {
      visibleSpeech = resolveUserLightSpeechDisplay(
        rawTranscript || message,
        detailed.normalized,
        detailed.corrections,
      ).text;
    }
  }
  showUserSpeech(visibleSpeech);

  requestInFlight = true;

  const answerText = String(result?.content || "").trim();
  const shouldSpeak = result?.speak !== false;
  let requestFailed = false;
  if (typeof suspendWakeListening === "function") {
    suspendWakeListening("request");
  }
  try {
    if (!answerText) {
      throw new Error("Voice command returned no answer.");
    }
    setAnswer(answerText, { deferClearUntilSpeech: shouldSpeak, allowDuringWorking: true });
    replyStatus.textContent = "";
    await refreshStorage();
  } catch (error) {
    requestFailed = true;
    replyStatus.textContent = error.message;
    returnToWakeDetection();
  } finally {
    if (typeof resumeWakeListening === "function") {
      resumeWakeListening("request");
    }
    if (typeof syncWakeListening === "function") {
      syncWakeListening();
    }
    await finalizeChatRequest(context);
  }

  if (requestFailed || !answerText) {
    returnToWakeDetection();
    return false;
  }
  if (typeof clearPostWakeVoiceSubmitEligibility === "function") {
    const keepCaptureWindow =
      (typeof isRoomLightFollowUpActive === "function" && isRoomLightFollowUpActive()) ||
      (typeof isWaitingForUserAnswer === "function" && isWaitingForUserAnswer());
    if (!keepCaptureWindow) {
      clearPostWakeVoiceSubmitEligibility();
    }
  }
  if (await handleChatSystemCommand(answerText, shouldSpeak)) {
    return true;
  }
  await handleChatVoiceFollowUp(answerText, shouldSpeak, message);
  return true;
}

async function submitMessage(message, source, commandHint, options = {}) {
  if (
    !options.skipInFlightCancelCheck &&
    requestInFlight &&
    typeof isCancelInFlightTaskPhrase === "function" &&
    isCancelInFlightTaskPhrase(message)
  ) {
    await cancelInFlightBackendTask(source);
    return;
  }
  if (
    source === "voice" &&
    typeof getActiveViewSession === "function" &&
    getActiveViewSession() === "drive"
  ) {
    return;
  }
  if (
    !options.skipRoomLightFollowUpGate &&
    typeof handleRoomLightPendingFollowUp === "function"
  ) {
    const followUpResult = await handleRoomLightPendingFollowUp(message, source);
    if (followUpResult.handled) {
      return;
    }
  }
  if (
    !options.skipLocalLightIntentGate &&
    !options.skipRoomLightFollowUpGate &&
    !commandHint?.inputAnswer &&
    typeof handleLocalLightIntentBeforeChat === "function"
  ) {
    const localLightResult = await handleLocalLightIntentBeforeChat(message, source, options);
    if (localLightResult.handled) {
      return;
    }
  }
  const context = buildSubmitMessageContext(message, source, commandHint, options);
  const pendingReconnectKind = resolvePendingReconnectKind(message);
  if (!pendingReconnectKind) {
    const timerResult = await handleTimerUserMessage(message, source, options, context);
    if (timerResult.handled) {
      return;
    }
    const stopwatchResult = await handleStopwatchUserMessage(message, source, options, context);
    if (stopwatchResult.handled) {
      return;
    }
  }
  prepareSubmitMessageState(message, source, commandHint, context);

  if (tryHandleUiCommand(message, source)) {
    if (lastUiCommandResult) {
      await completeUiCommand(source);
    }
    return;
  }
  if (isViewSessionActive() && source !== "command" && source !== "voice") {
    return;
  }

  const explicitDisplay = String(options.displayMessage || "").trim();
  const displayMessage = explicitDisplay || message;
  let chatMessage = message;
  let speechCorrections = [];
  if (
    (source === "voice" || source === "text") &&
    typeof normalizeLightChatTranscriptDetailed === "function"
  ) {
    const detailed = normalizeLightChatTranscriptDetailed(message);
    chatMessage = detailed.normalized;
    speechCorrections = detailed.corrections;
  } else if (
    (source === "voice" || source === "text") &&
    typeof normalizeLightChatTranscript === "function"
  ) {
    chatMessage = normalizeLightChatTranscript(message);
  }
  let visibleSpeech = explicitDisplay || displayMessage;
  let visibleSpeechHtml = null;
  if (typeof resolveUserLightSpeechDisplay === "function") {
    const displayDetailed =
      typeof normalizeLightChatTranscriptDetailed === "function"
        ? normalizeLightChatTranscriptDetailed(displayMessage)
        : { normalized: chatMessage, corrections: speechCorrections };
    const visible = resolveUserLightSpeechDisplay(
      displayMessage,
      displayDetailed.normalized,
      displayDetailed.corrections,
    );
    if (!explicitDisplay) {
      visibleSpeech = visible.text || displayMessage;
      visibleSpeechHtml = visible.html;
    }
  } else if (typeof resolveVisibleLightTranscript === "function") {
    visibleSpeech = resolveVisibleLightTranscript(displayMessage, chatMessage);
  }
  if (!options.skipShowUserSpeech) {
    showUserSpeech(visibleSpeech, { html: visibleSpeechHtml });
  }
  requestInFlight = true;
  if (!shouldSkipRequestAck(message, source, commandHint, context)) {
    await acknowledgeRequest(source, commandHint);
  }

  let answerText = "";
  let shouldSpeak = true;
  let roomLight = null;
  let requestFailed = false;
  try {
    const result = await sendChatRequest(chatMessage, source, commandHint, options);
    answerText = result.answerText;
    shouldSpeak = result.shouldSpeak;
    roomLight = result.roomLight ?? null;
    let stashedLightFallbackButtons = false;
    if (
      result.lightFollowUpActions?.length &&
      !context.finalizeLightLevelFallback &&
      typeof stashLightFollowUpFromChat === "function"
    ) {
      stashedLightFallbackButtons = stashLightFollowUpFromChat({
        content: answerText,
        light_follow_up_actions: result.lightFollowUpActions,
      });
    }
    if (shouldSkipTimerStartSpeech(context)) {
      shouldSpeak = false;
    }
    if (!pendingReconnectKind) {
      if (stashedLightFallbackButtons && typeof clearAnswerOutput === "function") {
        clearAnswerOutput();
      } else {
        setAnswer(answerText, { deferClearUntilSpeech: shouldSpeak, allowDuringWorking: true });
      }
    }
    replyStatus.textContent = "";
    await refreshStorage();
  } catch (error) {
    if (chatAbortRequestedByUser || error?.name === "AbortError") {
      chatAbortRequestedByUser = false;
      return;
    }
    requestFailed = true;
    replyStatus.textContent = error.message;
    returnToWakeDetection();
    if (context.isPendingInputAnswer) {
      suppressPendingRearm = false;
    }
  } finally {
    if (!chatAbortRequestedByUser) {
      await finalizeChatRequest(context);
    }
  }

  if (requestFailed) {
    if (source === "voice") {
      returnToWakeDetection();
    }
    return;
  }

  if (!answerText && !pendingLightFollowUpFromChat) {
    if (source === "voice") {
      returnToWakeDetection();
    }
    return;
  }

  if (pendingReconnectKind) {
    returnToWakeDetection();
    if (typeof clearAnswerOutput === "function") {
      clearAnswerOutput();
    }
    if (typeof playSystemCommandVoiceAck === "function") {
      await playSystemCommandVoiceAck(pendingReconnectKind, shouldSpeak);
    }
    void beginNanoReconnect(pendingReconnectKind);
    return;
  }

  if (typeof syncRoomLightFromChatPayload === "function") {
    syncRoomLightFromChatPayload(roomLight, answerText);
  }

  if (await handleChatSystemCommand(answerText, shouldSpeak)) {
    return;
  }

  if (context.isConfirmationAnswer) {
    await handleChatConfirmation(answerText, shouldSpeak);
    return;
  }

  if (context.finalizeLightLevelFallback) {
    suppressPendingRearm = true;
    waitingForFollowUp = false;
    waitingForVoiceAnswer = false;
    if (typeof clearRoomLightFollowUp === "function") {
      clearRoomLightFollowUp();
    }
    if (shouldSpeak && answerText && typeof playVoice === "function") {
      await playVoice(answerText);
    }
    returnToWakeDetection();
    return;
  }

  await handleChatVoiceFollowUp(answerText, shouldSpeak, message);
}

async function stopActiveStopwatch(timer) {
  if (!timer) {
    return;
  }

  if (!isServerBackedStopwatch(timer)) {
    stopLocalStopwatch(timer);
    return;
  }

  const id = timer?.id != null ? String(timer.id).trim() : "";
  if (!id) {
    replyStatus.textContent = "This stopwatch cannot be stopped yet.";
    return;
  }

  const timerKey = getTimerAnnouncementKey(timer);
  const previousStopwatch = { ...timer };

  clearStopwatchState(timer);
  refreshTimerDisplays();

  if (isBusy() || requestInFlight || reconnectInProgress) {
    restoreStopwatchState(previousStopwatch, timerKey);
    replyStatus.textContent = "Wait for the current task to finish.";
    return;
  }

  await persistStopwatchStop({ id, previousStopwatch, timerKey });
}

async function postTimerAgentCommandSilently(message) {
  const response = await nanoFetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message,
      mode: "agent",
    }),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.detail || "Timer command failed.");
  }
  const errorText = String(data.content || "").trim();
  if (errorText) {
    throw new Error(errorText);
  }
  return data;
}

async function postTimerRenameSilently(message) {
  return postTimerAgentCommandSilently(message);
}

async function waitForServerTimerLabel(timerKey, expectedLabel, defaultLabel) {
  const expected = sanitizeTimerLabel(expectedLabel, defaultLabel);
  for (let attempt = 0; attempt < TIMER_SERVER_SYNC_MAX_ATTEMPTS; attempt += 1) {
    if (attempt > 0) {
      await new Promise((resolve) => {
        window.setTimeout(resolve, TIMER_SERVER_SYNC_POLL_MS);
      });
    }
    await syncRuntimeStatus();
    const timer = findActiveTimerByKey(timerKey);
    if (timer && sanitizeTimerLabel(timer.label, defaultLabel) === expected) {
      return true;
    }
  }
  return false;
}

async function persistTimerRename({
  timerKey,
  id,
  sanitized,
  defaultLabel,
  previousLabel,
  updateLabel,
  patchFn,
  buildMessage,
}) {
  const persistViaSilentChat = async () => {
    await postTimerRenameSilently(buildMessage(id, sanitized));
    const persisted = await waitForServerTimerLabel(timerKey, sanitized, defaultLabel);
    if (!persisted) {
      throw new Error("Timer rename did not save.");
    }
  };

  try {
    const updated = await patchFn(id, sanitized);
    updateLabel(timerKey, sanitizeTimerLabel(updated.label, defaultLabel));
    return;
  } catch (_error) {
    // Fall through to silent chat when PATCH is unavailable.
  }

  try {
    await persistViaSilentChat();
  } catch (error) {
    updateLabel(timerKey, previousLabel);
    replyStatus.textContent = error.message || "Could not save timer name.";
  }
}

async function renameActiveStopwatch(timer, newLabel) {
  if (!timer) {
    return;
  }
  const defaultLabel = "Stopwatch";
  const sanitized = sanitizeTimerLabel(newLabel, defaultLabel);
  const currentLabel = sanitizeTimerLabel(timer.label, defaultLabel);
  if (sanitized === currentLabel) {
    return;
  }

  const timerKey = getTimerAnnouncementKey(timer);
  const previousLabel = timer.label;
  updateLocalStopwatchLabel(timerKey, sanitized);

  if (!isServerBackedStopwatch(timer)) {
    return;
  }

  const id = String(timer.id || "").trim();
  if (!id) {
    return;
  }

  await persistTimerRename({
    timerKey,
    id,
    sanitized,
    defaultLabel,
    previousLabel,
    updateLabel: updateLocalStopwatchLabel,
    patchFn: patchStopwatchLabel,
    buildMessage: buildRenameStopwatchMessage,
  });
}

async function renameActiveTimer(timer, newLabel) {
  if (!timer) {
    return;
  }
  if (isStopwatchTimer(timer)) {
    await renameActiveStopwatch(timer, newLabel);
    return;
  }

  const defaultLabel = "Timer";
  const sanitized = sanitizeTimerLabel(newLabel, defaultLabel);
  const currentLabel = sanitizeTimerLabel(timer.label, defaultLabel);
  if (sanitized === currentLabel) {
    return;
  }

  const timerKey = getTimerAnnouncementKey(timer);
  const previousLabel = timer.label;
  updateCountdownTimerLabel(timerKey, sanitized);

  const id = String(timer.id || "").trim();
  if (!id) {
    return;
  }

  await persistTimerRename({
    timerKey,
    id,
    sanitized,
    defaultLabel,
    previousLabel,
    updateLabel: updateCountdownTimerLabel,
    patchFn: patchTimerLabel,
    buildMessage: buildRenameTimerMessage,
  });
}

async function persistTimerCancel({ id, previousTimer, timerKey }) {
  const persistViaSilentChat = async () => {
    await postTimerAgentCommandSilently(buildCancelTimerMessage(id));
    const removed = await waitForServerTimerRemoved(id);
    if (!removed) {
      throw new Error("Timer cancel did not complete.");
    }
  };

  try {
    await deleteTimerById(id);
    const removed = await waitForServerTimerRemoved(id);
    if (!removed) {
      throw new Error("Timer cancel did not complete.");
    }
    return;
  } catch (_error) {
    // Fall through to silent chat when DELETE is unavailable.
  }

  try {
    await persistViaSilentChat();
  } catch (error) {
    restoreCountdownTimerState(previousTimer, timerKey);
    replyStatus.textContent = error.message || "Could not cancel timer.";
  }
}

async function persistStopwatchStop({ id, previousStopwatch, timerKey }) {
  const persistViaSilentChat = async () => {
    await postTimerAgentCommandSilently(buildStopStopwatchMessage(id));
    const removed = await waitForServerStopwatchRemoved(id);
    if (!removed) {
      throw new Error("Stopwatch stop did not complete.");
    }
  };

  try {
    await deleteStopwatchById(id);
    const removed = await waitForServerStopwatchRemoved(id);
    if (!removed) {
      throw new Error("Stopwatch stop did not complete.");
    }
    return;
  } catch (error) {
    if (isStopwatchNotFoundError(error)) {
      restoreStopwatchState(previousStopwatch, timerKey);
      replyStatus.textContent = error.message || "Stopwatch not found.";
      return;
    }
    // Fall through to silent chat when DELETE is unavailable.
  }

  try {
    await persistViaSilentChat();
  } catch (error) {
    restoreStopwatchState(previousStopwatch, timerKey);
    replyStatus.textContent = error.message || "Could not stop stopwatch.";
  }
}

async function cancelActiveTimer(timer) {
  if (isStopwatchTimer(timer)) {
    await stopActiveStopwatch(timer);
    return;
  }
  const id = timer?.id != null ? String(timer.id).trim() : "";
  if (!id) {
    replyStatus.textContent = "This timer cannot be cancelled yet.";
    return;
  }

  const timerKey = getTimerAnnouncementKey(timer);
  const previousTimer = { ...timer };

  clearCountdownTimerState(timer, { suppress: true });
  refreshTimerDisplays();

  if (isBusy() || requestInFlight || reconnectInProgress) {
    restoreCountdownTimerState(previousTimer, timerKey);
    replyStatus.textContent = "Wait for the current task to finish.";
    return;
  }

  await persistTimerCancel({ id, previousTimer, timerKey });
}

