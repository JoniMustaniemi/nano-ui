function resolveListeningIntent() {
  if (isViewSessionActive()) {
    return "view_session";
  }
  if (waitingForPresence) {
    return "presence";
  }
  if (waitingForFollowUp || waitingForVoiceAnswer) {
    return "follow_up";
  }
  if (waitingForWakeCommand) {
    return "wake_command";
  }
  if (voiceModeEnabled && !keyboardOpen) {
    return "voice_mode";
  }
  return null;
}

function isListeningStateActive() {
  const intent = resolveListeningIntent();
  return (
    intent === "presence" ||
    intent === "follow_up" ||
    intent === "view_session" ||
    intent === "wake_command" ||
    intent === "voice_mode"
  );
}

function isIdleWakeListeningActivity() {
  if (resolveListeningIntent() !== "voice_mode" || !microphoneReady) {
    return false;
  }
  if (typeof androidVoiceNeedsUserTap === "function" && androidVoiceNeedsUserTap()) {
    return false;
  }
  return true;
}

function isWakeCommandListenActive() {
  return wakeCommandArmed && Date.now() <= wakeCommandArmedUntil;
}

function shouldBlockVoiceCaptureForSpeech() {
  if (wakeAckInFlight) {
    return true;
  }
  if (speakingActive) {
    if (typeof isWaitingForUserAnswer === "function" && isWaitingForUserAnswer()) {
      return false;
    }
    return true;
  }
  if (typeof usesAndroidPiStt === "function" && usesAndroidPiStt()) {
    if (typeof isAndroidVoicePhaseCommand === "function" && isAndroidVoicePhaseCommand()) {
      return false;
    }
    if (typeof androidAcceptsBareCommand === "function" && androidAcceptsBareCommand()) {
      return false;
    }
    if (
      typeof isPostWakeVoiceSubmitEligible === "function" &&
      isPostWakeVoiceSubmitEligible()
    ) {
      return false;
    }
  }
  return false;
}

function isWaitingForUserAnswer() {
  return waitingForPresence || waitingForFollowUp || waitingForVoiceAnswer;
}

function isWaitingForAnswerActivity() {
  return waitingForPresence || waitingForFollowUp;
}

function shouldDeferAnswerClear(options = {}) {
  return Boolean(options.deferClearUntilSpeech || speakingActive);
}
