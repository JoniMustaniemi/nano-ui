function startWorkingResponse() {
  if (answerOutput.classList.contains("working")) {
    return;
  }
  if (answerOutput.dataset.taskAck === "true") {
    return;
  }
  if (suppressWorkingResponse || isWaitingForUserAnswer()) {
    return;
  }
  cancelAnswerReveal();
  cancelStatusReveal();
  clearAnswerClearTimer();
  clearStatusClearTimer();
  if (!answerOutput.classList.contains("empty")) {
    savedResponseBeforeWorking = answerOutput.textContent;
  } else {
    savedResponseBeforeWorking = null;
  }
  answerOutput.classList.add("working");
  answerOutput.classList.remove("empty");
  applyResponseTypography(3);
  let step = 0;
  const tick = () => {
    step = (step % 3) + 1;
    answerOutput.textContent = ".".repeat(step);
  };
  tick();
  workingDotsTimer = window.setInterval(tick, 450);
}

function stopWorkingResponse({ restore = true } = {}) {
  if (workingDotsTimer !== null) {
    window.clearInterval(workingDotsTimer);
    workingDotsTimer = null;
  }
  if (!answerOutput.classList.contains("working")) {
    savedResponseBeforeWorking = null;
    return;
  }
  answerOutput.classList.remove("working");
  if (!restore) {
    savedResponseBeforeWorking = null;
    return;
  }
  if (savedResponseBeforeWorking) {
    answerOutput.textContent = savedResponseBeforeWorking;
    answerOutput.classList.remove("empty");
    applyResponseTypography(savedResponseBeforeWorking.length);
    savedResponseBeforeWorking = null;
    return;
  }
  if (!hasScheduledAnswerContent()) {
    restoreBaseAnswer();
  }
}

function renderState() {
  const arrivalLocked =
    typeof isEssenceArrivalLayoutLocked === "function" && isEssenceArrivalLayoutLocked();
  const displayState = reconnectInProgress ? "reconnecting" : getDisplayState();
  if (!reconnectInProgress) {
    stateLine.textContent = displayState;
  }
  document.body.dataset.displayState = arrivalLocked ? "standby" : displayState;
  applyControlsVisibility();
  if (!arrivalLocked) {
    renderActivityStatus();
  }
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
  if (!arrivalLocked) {
    updateEssenceState();
  }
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

const rollingRevealTimers = new WeakMap();

const rollingRevealDelay = (contentLength) => {
  if (contentLength > 420) {
    return 18;
  }
  if (contentLength > 240) {
    return 24;
  }
  if (contentLength > 120) {
    return 32;
  }
  return 42;
};

const cancelRollingTextReveal = (targetEl) => {
  if (!targetEl) {
    return;
  }
  const timer = rollingRevealTimers.get(targetEl);
  if (timer != null) {
    window.clearTimeout(timer);
    rollingRevealTimers.delete(targetEl);
  }
  targetEl.classList.remove("rolling");
};

const revealRollingText = (targetEl, content, { onStep, onComplete, rollingClass = true } = {}) => {
  if (!targetEl) {
    if (typeof onComplete === "function") {
      onComplete();
    }
    return;
  }
  cancelRollingTextReveal(targetEl);
  const text = String(content || "");
  const tokens = text.match(/\S+\s*/gu) || (text ? [text] : []);
  if (!tokens.length) {
    targetEl.textContent = "";
    if (typeof onComplete === "function") {
      onComplete();
    }
    return;
  }
  let index = 0;
  targetEl.textContent = "";
  if (rollingClass) {
    targetEl.classList.add("rolling");
  }

  const step = () => {
    if (index >= tokens.length) {
      rollingRevealTimers.delete(targetEl);
      targetEl.classList.remove("rolling");
      if (typeof onComplete === "function") {
        onComplete();
      }
      return;
    }
    targetEl.textContent += tokens[index];
    index += 1;
    if (typeof onStep === "function") {
      onStep();
    }
    const timer = window.setTimeout(step, rollingRevealDelay(text.length));
    rollingRevealTimers.set(targetEl, timer);
  };

  step();
};

function cancelAnswerReveal() {
  if (answerRevealTimer !== null) {
    window.clearTimeout(answerRevealTimer);
    answerRevealTimer = null;
  }
  cancelRollingTextReveal(answerOutput);
  answerOutput.classList.remove("response-headline--fading-in");
}

function computeResponseFontSize(length) {
  if (length <= 90) {
    return "clamp(1.35rem, 3.5vw + 0.6rem, 2.6rem)";
  }
  if (length <= 180) {
    return "clamp(1.15rem, 2.8vw + 0.45rem, 2.1rem)";
  }
  if (length <= 320) {
    return "clamp(1rem, 2.2vw + 0.3rem, 1.65rem)";
  }
  if (length <= 480) {
    return "clamp(0.92rem, 1.8vw + 0.2rem, 1.35rem)";
  }
  return "clamp(0.82rem, 1.4vw + 0.15rem, 1.1rem)";
}

function applyResponseTypography(length) {
  const locked =
    typeof isEssenceArrivalLayoutLocked === "function" && isEssenceArrivalLayoutLocked();
  const effectiveLength =
    locked && typeof IDLE_RESPONSE === "string" ? IDLE_RESPONSE.length : length;
  answerOutput.style.setProperty(
    "--response-font-size",
    computeResponseFontSize(effectiveLength),
  );
}

function revealAnswerRolling(content, onComplete) {
  revealRollingText(answerOutput, content, {
    onComplete: () => {
      answerRevealTimer = null;
      if (typeof onComplete === "function") {
        onComplete();
      }
    },
  });
}

function revealAnswerFade(content, onComplete) {
  answerOutput.textContent = content;
  answerOutput.classList.add("response-headline--fading-in");

  let settled = false;
  const settle = () => {
    if (settled) {
      return;
    }
    settled = true;
    answerOutput.classList.remove("response-headline--fading-in");
    answerRevealTimer = null;
    if (typeof onComplete === "function") {
      onComplete();
    }
  };

  const onAnimEnd = (event) => {
    if (event.target !== answerOutput || event.animationName !== "essenceWelcomeHeadlineIn") {
      return;
    }
    answerOutput.removeEventListener("animationend", onAnimEnd);
    settle();
  };

  answerOutput.addEventListener("animationend", onAnimEnd);
  answerRevealTimer = window.setTimeout(() => {
    answerOutput.removeEventListener("animationend", onAnimEnd);
    settle();
  }, 720);
}

function clearAnswerClearTimer() {
  if (answerClearTimer !== null) {
    window.clearTimeout(answerClearTimer);
    answerClearTimer = null;
  }
}

function clearStatusClearTimer() {
  if (statusClearTimer !== null) {
    window.clearTimeout(statusClearTimer);
    statusClearTimer = null;
  }
}

function scheduleStatusClear() {
  if (speakingActive) {
    statusClearPending = true;
    return;
  }
  clearStatusClearTimer();
  statusClearPending = false;
  statusClearTimer = window.setTimeout(() => {
    statusClearTimer = null;
    if (speakingActive) {
      statusClearPending = true;
      return;
    }
    resetActivityStatusIfIdle();
  }, ANSWER_CLEAR_DELAY_MS);
}

function clearAnswerTimeoutTimer() {
  if (answerTimeoutTimer !== null) {
    window.clearTimeout(answerTimeoutTimer);
    answerTimeoutTimer = null;
  }
}

function scheduleAnswerTimeout() {
  if (!isWaitingForUserAnswer()) {
    clearAnswerTimeoutTimer();
    answerTimeoutPending = false;
    return;
  }
  if (speakingActive) {
    answerTimeoutPending = true;
    return;
  }
  clearAnswerTimeoutTimer();
  answerTimeoutPending = false;
  answerTimeoutTimer = window.setTimeout(() => {
    answerTimeoutTimer = null;
    if (speakingActive || requestInFlight) {
      answerTimeoutPending = true;
      return;
    }
    if (!isWaitingForUserAnswer()) {
      return;
    }
    void submitDefaultNoAnswer();
  }, ANSWER_CLEAR_DELAY_MS);
}

function scheduleAnswerClear() {
  if (isWaitingForUserAnswer()) {
    answerClearPending = false;
    return;
  }
  if (getDisplayState() === "working" || requestInFlight) {
    answerClearPending = true;
    return;
  }
  if (speakingActive) {
    answerClearPending = true;
    return;
  }
  clearAnswerClearTimer();
  answerClearPending = false;
  answerClearTimer = window.setTimeout(() => {
    answerClearTimer = null;
    if (speakingActive) {
      answerClearPending = true;
      return;
    }
    if (isWaitingForUserAnswer()) {
      return;
    }
    restoreBaseAnswer();
  }, ANSWER_TEXT_CLEAR_DELAY_MS);
}

function resumeStatusClearIfPending() {
  if (speakingActive || shouldDeferStatusClear()) {
    statusClearPending = true;
    return;
  }
  if (
    !statusClearPending &&
    getDisplayState() !== "working" &&
    !hasCustomStandbyActivityCopy()
  ) {
    return;
  }
  statusClearPending = false;
  scheduleStatusClear();
}

function hasScheduledAnswerContent() {
  const content = (answerOutput.textContent || "").trim();
  return Boolean(content && !isBaseAnswerContent(content));
}

function resumeAnswerClearAfterSpeech() {
  resumeStatusClearIfPending();
  if (isWaitingForUserAnswer()) {
    answerClearPending = false;
    if (speakingActive) {
      answerTimeoutPending = true;
      return;
    }
    scheduleAnswerTimeout();
    return;
  }
  if (!hasScheduledAnswerContent()) {
    answerClearPending = false;
    return;
  }
  if (getDisplayState() === "working" || requestInFlight) {
    answerClearPending = true;
    return;
  }
  answerClearPending = false;
  scheduleAnswerClear();
}

function isConfusedReply(text) {
  const lowered = String(text || "").toLowerCase();
  return (
    /does not resolve/.test(lowered) ||
    /not in my catalog/.test(lowered) ||
    /can't help with that/.test(lowered) ||
    /don't understand/.test(lowered) ||
    /not sure what you mean/.test(lowered)
  );
}

function clearAnswerOutput() {
  stopWorkingResponse({ restore: false });
  clearAnswerClearTimer();
  clearAnswerTimeoutTimer();
  answerClearPending = false;
  cancelAnswerReveal();
  if (!answerOutput) {
    return;
  }
  answerOutput.textContent = "";
  answerOutput.classList.add("empty");
  answerOutput.classList.remove("working", "rolling");
  delete answerOutput.dataset.taskAck;
  delete answerOutput.dataset.confused;
  savedResponseBeforeWorking = null;
  applyResponseTypography(IDLE_RESPONSE.length);
  renderActivityStatus();
}

function setAnswer(text, options = {}) {
  if (
    !options.bypassEssenceArrivalSuppress &&
    typeof isEssenceArrivalSuppressingCopy === "function" &&
    isEssenceArrivalSuppressingCopy()
  ) {
    return;
  }
  const content = text.trim();
  const animate = options.animate !== false;
  const bypassSpeechGuard = options.bypassSpeechGuard === true;
  const isTaskAck = options.isTaskAck === true;
  const isBaseState = options.isBaseState === true || isBaseAnswerContent(content);
  const preserveWorkingDots =
    !options.allowDuringWorking &&
    isWorkingOnTask();

  if (preserveWorkingDots) {
    renderActivityStatus();
    return;
  }

  if (!content && speakingActive && !bypassSpeechGuard) {
    answerClearPending = true;
    return;
  }

  if (content) {
    suppressWorkingResponse = true;
    stopWorkingResponse({ restore: false });
  }

  if (!isWaitingForUserAnswer()) {
    clearAnswerClearTimer();
    answerClearPending = false;
  }
  cancelAnswerReveal();
  if (!content) {
    answerOutput.textContent = "";
    answerOutput.classList.add("empty");
    delete answerOutput.dataset.taskAck;
    delete answerOutput.dataset.confused;
    applyResponseTypography(IDLE_RESPONSE.length);
    renderActivityStatus();
    return;
  }
  if (isTaskAck) {
    answerOutput.dataset.taskAck = "true";
  } else {
    delete answerOutput.dataset.taskAck;
  }
  if (options.confused === true || isConfusedReply(content)) {
    answerOutput.dataset.confused = "true";
  } else {
    delete answerOutput.dataset.confused;
  }
  answerOutput.classList.remove("empty");
  applyResponseTypography(content.length);

  const finish = () => {
    if (options.suppressActivityRender !== true) {
      renderActivityStatus();
    }
    if (typeof options.onRevealComplete === "function") {
      options.onRevealComplete();
    }
    if (isBaseState || isWaitingForUserAnswer() || isTaskAck) {
      return;
    }
    if (shouldDeferAnswerClear(options)) {
      answerClearPending = true;
      return;
    }
    scheduleAnswerClear();
  };

  if (!animate) {
    answerOutput.textContent = content;
    finish();
    return;
  }

  const revealStyle = options.revealStyle === "fade" ? "fade" : "roll";
  if (revealStyle === "fade") {
    revealAnswerFade(content, finish);
    return;
  }

  revealAnswerRolling(content, finish);
}

window.revealRollingText = revealRollingText;
window.cancelRollingTextReveal = cancelRollingTextReveal;
