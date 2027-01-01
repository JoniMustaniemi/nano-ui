function resolveActivityHeadline() {
  const displayState = getDisplayState();
  const intent = resolveListeningIntent();
  let headline = (currentActivitySnapshot.headline || "").trim();
  let detail = (currentActivitySnapshot.detail || "").trim();

  if (displayState === "working") {
    if (
      typeof isAndroidVoiceTranscribing === "function" &&
      isAndroidVoiceTranscribing() &&
      (typeof usesAndroidPiStt !== "function" || !usesAndroidPiStt())
    ) {
      const phrase =
        typeof getAndroidTranscribeAckPhrase === "function"
          ? getAndroidTranscribeAckPhrase()
          : "";
      headline = phrase || WORKING_DETAIL_DEFAULT;
      detail = "";
    } else if (!headline || headline === STANDBY_HEADLINE) {
      headline = detail || WORKING_DETAIL_DEFAULT;
    }
  } else if (intent === "presence") {
    headline = PRESENCE_LISTEN_HEADLINE;
    detail = PRESENCE_LISTEN_DETAIL;
  } else if (waitingForFollowUp || waitingForVoiceAnswer) {
    headline = WAITING_FOR_ANSWER_HEADLINE;
    detail = "";
  } else if (intent === "view_session") {
    headline = VIEW_SESSION_HEADLINE;
    detail = "";
  } else if (intent === "wake_command") {
    headline = VOICE_READY_HEADLINE;
    detail = "";
  } else if (intent === "voice_mode") {
    const needsTap =
      typeof androidVoiceNeedsUserTap === "function" && androidVoiceNeedsUserTap();
    headline = needsTap || !microphoneReady ? VOICE_STARTING_DETAIL : "";
    detail = "";
  } else if (displayState === "listening") {
    if (!headline || headline === STANDBY_HEADLINE) {
      headline = LISTENING_HEADLINE_DEFAULT;
    }
  } else if (!headline) {
    headline = currentStandbyGreeting || STANDBY_HEADLINE;
  }

  if (detail && detail !== headline && !headline.includes(detail)) {
    if (headline === STANDBY_HEADLINE && detail === STANDBY_DETAIL_DEFAULT) {
      return currentStandbyGreeting || STANDBY_HEADLINE;
    }
    return `${headline} — ${detail}`;
  }
  if (headline && headline !== STANDBY_HEADLINE) {
    return headline;
  }
  return currentStandbyGreeting || STANDBY_HEADLINE;
}

function isDefaultStandbyHeadline(headline) {
  if (!headline || headline === STANDBY_HEADLINE) {
    return true;
  }
  if (currentStandbyGreeting && headline === currentStandbyGreeting) {
    return true;
  }
  const standbyWithDetail = `${STANDBY_HEADLINE} — ${STANDBY_DETAIL_DEFAULT}`;
  return headline === standbyWithDetail;
}

function isIdleStandbyGreeting(headline) {
  const cleaned = (headline || "").trim();
  return Boolean(cleaned && currentStandbyGreeting && cleaned === currentStandbyGreeting);
}

function hasCustomStandbyActivityCopy() {
  const state = currentActivitySnapshot.state;
  if (state !== "standby" && state !== "error") {
    return false;
  }
  const headline = (currentActivitySnapshot.headline || "").trim();
  const detail = (currentActivitySnapshot.detail || "").trim();
  if (isTransientActivityCopy(headline, detail)) {
    return true;
  }
  if (isIdleStandbyGreeting(headline)) {
    return false;
  }
  if (!headline || headline === STANDBY_HEADLINE) {
    return Boolean(detail && detail !== STANDBY_DETAIL_DEFAULT);
  }
  return true;
}

function isTransientActivityCopy(headline, detail) {
  const lowered = `${headline || ""} ${detail || ""}`.toLowerCase();
  if (!lowered.trim()) {
    return false;
  }
  return (
    lowered.includes("could not complete")
  );
}

function shouldScheduleActivityClear() {
  if (isWaitingForAnswerActivity()) {
    return false;
  }
  if (getDisplayState() === "working") {
    return true;
  }
  const headline = (currentActivitySnapshot.headline || "").trim();
  const detail = (currentActivitySnapshot.detail || "").trim();
  return isTransientActivityCopy(headline, detail) || hasCustomStandbyActivityCopy();
}

function resetTransientActivityCopy() {
  if (isWaitingForAnswerActivity()) {
    return;
  }
  const headline = (currentActivitySnapshot.headline || "").trim();
  const detail = (currentActivitySnapshot.detail || "").trim();
  if (!isTransientActivityCopy(headline, detail)) {
    return;
  }
  resetStandbySnapshot();
  clearActivityStatusDisplay();
}

function cancelStatusReveal() {
  if (statusRevealTimer !== null) {
    window.clearTimeout(statusRevealTimer);
    statusRevealTimer = null;
  }
  activityStatusText.classList.remove("rolling");
}

function revealStatusRolling(content, onComplete) {
  const tokens = content.match(/\S+\s*/gu) || [content];
  let index = 0;
  activityStatusText.textContent = "";
  activityStatusText.classList.add("rolling");

  const step = () => {
    if (index >= tokens.length) {
      activityStatusText.classList.remove("rolling");
      statusRevealTimer = null;
      if (typeof onComplete === "function") {
        onComplete();
      }
      return;
    }
    activityStatusText.textContent += tokens[index];
    index += 1;
    const delay = content.length > 180 ? 14 : content.length > 100 ? 20 : content.length > 50 ? 28 : 36;
    statusRevealTimer = window.setTimeout(step, delay);
  };

  step();
}

function activityStatusDuplicatesAnswer(headline) {
  if (!hasVisibleAnswerContent() || !headline) {
    return false;
  }
  const answer = (answerOutput?.textContent || "").trim();
  const status = headline.trim();
  if (!answer || !status) {
    return false;
  }
  return answer === status || answer.includes(status) || status.includes(answer);
}

function shouldShowActivityStatus() {
  if (getDisplayState() === "working") {
    return false;
  }
  if (isIdleWakeListeningActivity()) {
    return false;
  }
  const headline = resolveActivityHeadline();
  if (!headline) {
    return false;
  }
  if (activityStatusDuplicatesAnswer(headline)) {
    return false;
  }
  if (isWaitingForAnswerActivity()) {
    return true;
  }
  return isListeningStateActive();
}

function isAnimatedListeningIntent(intent) {
  return intent === "wake_command";
}

function animatedListeningStatusKey() {
  return `animated:${VOICE_READY_HEADLINE}`;
}

function hideAnimatedListeningIndicator() {
  if (typeof stopListeningQuestionMarks === "function") {
    stopListeningQuestionMarks();
  }
  if (!activityListeningIndicator) {
    activityStatus?.classList.remove("activity-status--animated-listening");
    return;
  }
  activityListeningIndicator.hidden = true;
  activityStatus.classList.remove("activity-status--animated-listening");
  activityListeningIndicator.classList.remove("activity-listening-indicator--enter");
  if (activityStatusText) {
    activityStatusText.hidden = false;
  }
  if (activityCursor) {
    activityCursor.hidden = false;
  }
}

function showAnimatedListeningIndicator(_options = {}) {
  if (activityListeningLabel) {
    activityListeningLabel.textContent = VOICE_READY_HEADLINE;
  }
  if (activityCursor) {
    activityCursor.hidden = true;
  }
  if (activityListeningIndicator) {
    activityListeningIndicator.hidden = false;
  }

  const reducedMotion =
    typeof prefersOsReducedMotion === "function"
      ? prefersOsReducedMotion()
      : (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  if (reducedMotion) {
    activityStatus.classList.remove("activity-status--animated-listening");
    if (activityStatusText) {
      activityStatusText.textContent = VOICE_READY_HEADLINE;
      activityStatusText.hidden = false;
    }
    return;
  }

  activityStatus.classList.add("activity-status--animated-listening");
  if (typeof startListeningQuestionMarks === "function") {
    startListeningQuestionMarks();
  }
  if (activityStatusText) {
    activityStatusText.textContent = VOICE_READY_HEADLINE;
    activityStatusText.hidden = false;
    activityStatusText.classList.remove("activity-status-text--live");
  }
}

function isBaseAnswerContent(content) {
  return (content || "").trim() === IDLE_RESPONSE;
}

function restoreBaseAnswer() {
  if (
    typeof isEssenceArrivalSuppressingCopy === "function" &&
    isEssenceArrivalSuppressingCopy()
  ) {
    if (typeof clearAnswerOutput === "function") {
      clearAnswerOutput();
    }
    return;
  }
  if (getDisplayState() === "working" || requestInFlight) {
    answerClearPending = true;
    return;
  }
  resetTransientActivityCopy();
  setAnswer(IDLE_RESPONSE, {
    animate: false,
    bypassSpeechGuard: true,
    isBaseState: true,
  });
}

function hasVisibleAnswerContent() {
  if (answerOutput.classList.contains("working")) {
    return false;
  }
  return hasScheduledAnswerContent();
}

function clearActivityStatusDisplay() {
  cancelStatusReveal();
  lastRenderedStatusText = "";
  activityStatusText.textContent = "";
  activityStatusText.classList.remove("activity-status-text--live");
  hideAnimatedListeningIndicator();
  activityStatus.hidden = true;
}

function renderActivityStatus(options = {}) {
  if (typeof isEssenceArrivalLayoutLocked === "function" && isEssenceArrivalLayoutLocked()) {
    clearActivityStatusDisplay();
    return;
  }
  if (
    typeof isEssenceArrivalSuppressingCopy === "function" &&
    isEssenceArrivalSuppressingCopy()
  ) {
    clearActivityStatusDisplay();
    return;
  }
  const intent = typeof resolveListeningIntent === "function" ? resolveListeningIntent() : null;

  if (!shouldShowActivityStatus()) {
    clearActivityStatusDisplay();
    clearStatusClearTimer();
    statusClearPending = false;
    return;
  }

  activityStatus.hidden = false;

  if (isAnimatedListeningIntent(intent)) {
    lastRenderedStatusText = animatedListeningStatusKey();
    showAnimatedListeningIndicator(options);
    if (shouldScheduleActivityClear()) {
      scheduleStatusClear();
      return;
    }
    clearStatusClearTimer();
    statusClearPending = false;
    return;
  }

  hideAnimatedListeningIndicator();

  const animate = options.animate !== false;
  const headline = resolveActivityHeadline();
  const displayState = getDisplayState();

  if (activityStatusText) {
    const liveText = intent === "follow_up";
    activityStatusText.classList.toggle("activity-status-text--live", liveText);
  }

  if (headline !== lastRenderedStatusText) {
    const shouldAnimate =
      animate &&
      headline &&
      !(displayState === "working" && lastRenderedStatusText);

    cancelStatusReveal();
    lastRenderedStatusText = headline;
    if (shouldAnimate) {
      revealStatusRolling(headline);
    } else {
      activityStatusText.textContent = headline;
    }
  }

  if (shouldScheduleActivityClear()) {
    scheduleStatusClear();
    return;
  }
  clearStatusClearTimer();
  statusClearPending = false;
}

function shouldDeferStatusClear() {
  return isListeningStateActive() || isViewSessionActive();
}

function resetActivityStatusIfIdle() {
  if (shouldDeferStatusClear()) {
    statusClearPending = true;
    return;
  }
  statusClearPending = false;
  if (getDisplayState() === "working") {
    currentActivitySnapshot = {
      ...currentActivitySnapshot,
      detail: null,
    };
    renderActivityStatus({ animate: false });
    return;
  }
  const hadCustomCopy = hasCustomStandbyActivityCopy();
  if (hadCustomCopy) {
    resetStandbySnapshot();
    void acknowledgePresenceDismissal();
    return;
  }
  clearActivityStatusDisplay();
}
