function renderState() {
  const displayState = reconnectInProgress ? "reconnecting" : getDisplayState();
  if (!reconnectInProgress) {
    stateLine.textContent = displayState;
  }
  document.body.dataset.displayState = displayState;
  applyControlsVisibility();
  renderActivityStatus();
  if (displayState === "working") {
    if (!suppressWorkingResponse) {
      startWorkingResponse();
    }
  } else {
    suppressWorkingResponse = false;
    stopWorkingResponse();
    if (answerClearPending) {
      resumeAnswerClearAfterSpeech();
    }
  }
  updateEssenceState();
  updateInputLock();
  syncInputActions();
  syncDebugNanoState();
}

function resetVoiceListeningMode() {
  waitingForVoiceAnswer = false;
  waitingForFollowUp = false;
  waitingForYesNoConfirmation = false;
  currentAnswerPendingKind = null;
}
