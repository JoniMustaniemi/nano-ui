function setYesNoConfirmationActive(active) {
  waitingForYesNoConfirmation = active;
  syncInputActions();
}

function getInputActionsForCurrentState() {
  if (waitingForPresence) {
    return YES_NO_INPUT_ACTIONS;
  }
  if (currentAnswerPendingKind && BUTTON_YES_NO_PENDING_KINDS.has(currentAnswerPendingKind)) {
    return YES_NO_INPUT_ACTIONS;
  }
  if (currentAnswerPendingKind === "timer_duration" || currentInputKind === "timer_duration") {
    return TIMER_DURATION_INPUT_ACTIONS;
  }
  if (roomLightFallbackButtonsActive && (currentAnswerPendingKind === "light_level" || currentInputKind === "light_level")) {
    return LIGHT_LEVEL_FALLBACK_ACTIONS;
  }
  if (
    isWaitingForUserAnswer() &&
    currentAnswerPendingKind !== "light_level" &&
    currentInputKind !== "light_level"
  ) {
    return GENERIC_INPUT_ACTIONS;
  }
  return [];
}

function renderInputActionButton(action, disabled) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "confirmation-btn input-action-btn";
  if (action.variant === "yes") {
    button.classList.add("confirmation-btn-yes");
  }
  button.textContent = action.label;
  button.disabled = disabled;
  button.dataset.inputAction = action.inputAction || action.action || "submit";
  if (action.value) {
    button.dataset.inputValue = action.value;
  }
  if (action.toolId) {
    button.dataset.toolId = action.toolId;
  }
  if (action.arguments) {
    button.dataset.toolArgs = JSON.stringify(action.arguments);
  }
  if (action.message) {
    button.dataset.toolMessage = action.message;
  }
  if (action.id) {
    button.dataset.fallbackActionId = action.id;
  }
  return button;
}

function syncInputActions() {
  if (!inputActions) {
    return;
  }
  const actions = getInputActionsForCurrentState();
  const disabled = requestInFlight || reconnectInProgress;
  const isLightLevelFallbackRow =
    roomLightFallbackButtonsActive &&
    (currentAnswerPendingKind === "light_level" || currentInputKind === "light_level");
  inputActions.hidden = !actions.length;
  inputActions.classList.toggle(
    "input-actions--light-level",
    Boolean(roomLightFallbackButtonsActive && actions.length),
  );
  inputActions.replaceChildren();
  if (!actions.length) {
    return;
  }
  const fragment = document.createDocumentFragment();
  for (const action of actions) {
    fragment.appendChild(renderInputActionButton(action, isLightLevelFallbackRow ? false : disabled));
  }
  inputActions.appendChild(fragment);
}

function setCommandButtonsDisabled(disabled) {
  const root = document;
  for (const button of root.querySelectorAll(".command-button")) {
    if (
      disabled &&
      typeof isRoomLightToolId === "function" &&
      isRoomLightToolId(button.dataset.commandId) &&
      typeof isRoomLightCommandBusyBlocked === "function" &&
      !isRoomLightCommandBusyBlocked()
    ) {
      button.disabled = false;
      continue;
    }
    button.disabled = disabled;
  }
}

function isBusy() {
  if (waitingForVoiceAnswer || waitingForPresence || waitingForFollowUp) {
    return false;
  }
  if (requestInFlight) {
    return true;
  }
  if (typeof isAndroidVoiceTranscribing === "function" && isAndroidVoiceTranscribing()) {
    return true;
  }
  return currentActivitySnapshot.state === "working";
}

function getDisplayState() {
  if (requestInFlight) {
    return "working";
  }
  if (typeof isAndroidVoiceTranscribing === "function" && isAndroidVoiceTranscribing()) {
    if (typeof usesAndroidPiStt === "function" && usesAndroidPiStt()) {
      return isListeningStateActive() ? "listening" : "standby";
    }
    return "working";
  }
  if (currentActivitySnapshot.state === "working") {
    return "working";
  }
  if (isListeningStateActive()) {
    return "listening";
  }
  return "standby";
}

function shouldSuppressControlsChrome() {
  return controlsHidden || getDisplayState() === "working";
}

function updateInputLock() {
  const locked = getDisplayState() === "working" || reconnectInProgress;
  messageBox.disabled = locked;
  sendButton.disabled = locked;
  commandsToggle.disabled = locked;
  if (typeof debugToggleTop !== "undefined" && debugToggleTop) {
    debugToggleTop.disabled = locked;
  }
  if (voiceModeToggle) {
    const voiceSupported =
      typeof isVoiceRecognitionSupported === "function"
        ? isVoiceRecognitionSupported()
        : Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
    voiceModeToggle.disabled = locked || !voiceSupported;
  }
  setCommandButtonsDisabled(locked);
  if (typeof setRoomLightControlsDisabled === "function") {
    const roomLightLocked =
      typeof isRoomLightCommandBusyBlocked === "function" && isRoomLightCommandBusyBlocked();
    setRoomLightControlsDisabled(roomLightLocked);
  }
  syncInputActions();
  document.body.classList.toggle("inputs-locked", locked);
}

function isExcludedToolCommand(command) {
  const category = String(command?.category || "").trim().toLowerCase();
  if (EXCLUDED_COMMAND_CATEGORIES.has(category)) {
    return true;
  }
  const id = String(command?.id || "").trim().toLowerCase();
  if (EXCLUDED_TOOL_COMMAND_IDS.has(id)) {
    return true;
  }
  const searchable = `${command?.id || ""} ${command?.message || ""} ${command?.label || ""}`;
  return (
    GIT_PR_COMMAND_PATTERN.test(searchable) ||
    ACTIVE_TIMERS_COMMAND_PATTERN.test(searchable) ||
    WEATHER_COMMAND_PATTERN.test(searchable) ||
    HIDDEN_TOOL_COMMAND_PATTERN.test(searchable)
  );
}

function filterToolCommands(commands) {
  if (!Array.isArray(commands)) {
    return [];
  }
  return commands.filter((command) => !isExcludedToolCommand(command));
}

function supplementToolCommands(commands) {
  const normalized = Array.isArray(commands) ? [...commands] : [];
  const ids = new Set(
    normalized.map((command) => String(command?.id || "").trim().toLowerCase()).filter(Boolean),
  );
  for (const command of SUPPLEMENTAL_TOOL_COMMANDS) {
    const id = String(command.id || "").trim().toLowerCase();
    if (id && !ids.has(id)) {
      normalized.push(command);
      ids.add(id);
    }
  }
  return normalized;
}

async function loadToolCommands() {
  const response = await nanoFetch("/api/tool-commands");
  if (!response.ok) {
    throw new Error("Could not load tool commands.");
  }
  const commands = await response.json();
  return filterToolCommands(supplementToolCommands(commands));
}

function isStopwatchToolCommand(command) {
  const id = String(command?.id || "").toLowerCase();
  if (EXCLUDED_TOOL_COMMAND_IDS.has(id)) {
    return false;
  }
  if (id.includes("stopwatch")) {
    return id !== "stop_stopwatches" && id !== "rename_stopwatch";
  }
  const action = String(command?.client_action || "").toLowerCase();
  const message = String(command?.message || "").toLowerCase();
  const label = String(command?.label || "").toLowerCase();
  return (
    action.includes("stopwatch") ||
    /\bstopwatch\b/.test(message) ||
    /\bstopwatch\b/.test(label)
  );
}

function isTimerToolCommand(command) {
  const id = String(command?.id || "").toLowerCase();
  if (EXCLUDED_TOOL_COMMAND_IDS.has(id)) {
    return false;
  }
  if (id.includes("stopwatch")) {
    return false;
  }
  const action = String(command?.client_action || "").toLowerCase();
  const message = String(command?.message || "").toLowerCase();
  const label = String(command?.label || "").toLowerCase();
  return (
    action.includes("timer") ||
    id.includes("timer") ||
    /\btimer\b/.test(message) ||
    /\btimer\b/.test(label)
  );
}

function resolveToolCommandMessage(command) {
  if (typeof roomLightCanonicalMessage === "function") {
    const canonical = roomLightCanonicalMessage(command?.id);
    if (canonical) {
      return canonical;
    }
  }
  const message = String(command?.message || "").trim();
  if (message) {
    return message;
  }
  if (typeof isStopwatchToolCommand === "function" && isStopwatchToolCommand(command)) {
    return "Start a stopwatch";
  }
  if (isTimerToolCommand(command)) {
    return "Start a timer";
  }
  const label = String(command?.label || "").trim();
  if (label) {
    return label;
  }
  return String(command?.id || "")
    .replace(/_/g, " ")
    .trim();
}

async function runToolCommand(command) {
  const resolvedCommand =
    typeof resolveRoomLightToolCommand === "function"
      ? resolveRoomLightToolCommand(command)
      : command;
  const roomLightCommand =
    typeof isRoomLightToolCommand === "function" && isRoomLightToolCommand(resolvedCommand);
  const blocked = roomLightCommand
    ? typeof isRoomLightCommandBusyBlocked === "function" && isRoomLightCommandBusyBlocked()
    : isBusy();
  if (blocked) {
    replyStatus.textContent = "I'm still working. Wait for the current task to finish.";
    return;
  }
  const clientAction = String(command?.client_action || "").trim();
  if (clientAction === "toggle_controls") {
    toggleControlsHidden();
    if (isViewSessionActive()) {
      closeViewSession({ reason: "ui" });
    }
    return;
  }
  const view = resolveViewClientAction(command);
  if (view) {
    await openViewSession(view, { source: "ui" });
    return;
  }
  const message = resolveToolCommandMessage(resolvedCommand);
  if (!message) {
    replyStatus.textContent = "This command has no message configured.";
    return;
  }
  if (isViewSessionActive() && !roomLightCommand) {
    await closeViewSession({ reason: "ui", restoreWake: false });
  }
  const stopwatchCommandResult = await handleStopwatchToolCommand(resolvedCommand, message);
  if (stopwatchCommandResult.handled) {
    return;
  }
  const timerCommandResult = await handleTimerToolCommand(resolvedCommand, message);
  if (timerCommandResult.handled) {
    return;
  }
  await submitMessage(message, "command", resolvedCommand);
}

