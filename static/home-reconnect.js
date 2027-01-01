const SYSTEM_COMMAND_IDS = new Set(["reboot_pi", "restart_nano"]);

const RECONNECT_SUCCESS = {
  reboot_pi: /rebooting(?:\s+the)?\s+(?:raspberry\s+)?pi(?:\s+now)?/i,
  restart_nano: /restarting(?:\s+(?:nano|the\s+service))?(?:\s+now)?/i,
};
const RECONNECT_CANCEL = {
  reboot_pi: /reboot cancelled/i,
  restart_nano: /service restart cancelled/i,
};
const RECONNECT_DISABLED = {
  reboot_pi: /reboot is disabled/i,
  restart_nano: /service restart is disabled/i,
};
const RECONNECT_TIMEOUT_MS = {
  reboot_pi: 180_000,
  restart_nano: 120_000,
};

const REBOOT_MIN_RESTORE_MS = 20_000;
const CONNECTION_RECOVERY_POLL_MS = 2_000;
const CONNECTION_RECOVERY_TIMEOUT_MS = 120_000;
const SYSTEM_COMMAND_VOICE_ACK = {
  reboot_pi: "Rebooting the Pi now.",
  restart_nano: "Restarting Nano now.",
};
const REBOOT_RECOVERY_FAILURE_COPY =
  "Nano is taking longer than expected to come back. It may still be rebooting — give it a moment, then refresh.";

let connectionRecoveryPromise = null;

function isSystemCommandId(commandId) {
  return SYSTEM_COMMAND_IDS.has(String(commandId || "").trim());
}

function inferSystemCommandFromText(text) {
  const content = String(text || "");
  for (const commandId of SYSTEM_COMMAND_IDS) {
    if (RECONNECT_SUCCESS[commandId].test(content)) {
      return commandId;
    }
    if (RECONNECT_CANCEL[commandId].test(content)) {
      return commandId;
    }
    if (RECONNECT_DISABLED[commandId].test(content)) {
      return commandId;
    }
  }
  return null;
}

function inferSystemCommandFromMessage(message) {
  const lowered = String(message || "").toLowerCase();
  if (
    lowered.includes("restart the raspberry pi") ||
    lowered.includes("reboot the raspberry pi") ||
    lowered.includes("reboot the pi") ||
    lowered.includes("reboot")
  ) {
    return "reboot_pi";
  }
  if (
    lowered.includes("restart yourself") ||
    lowered.includes("restart nano") ||
    lowered.includes("restart the service") ||
    lowered.includes("restart")
  ) {
    return "restart_nano";
  }
  return null;
}

function matchSystemCommandPhrase(text, patterns, commandId = null) {
  const content = String(text || "");
  if (commandId && patterns[commandId]?.test(content)) {
    return commandId;
  }
  for (const id of SYSTEM_COMMAND_IDS) {
    if (patterns[id].test(content)) {
      return id;
    }
  }
  return null;
}

function clearPendingSystemCommand() {
  pendingSystemCommandId = null;
}

function setPendingSystemCommand(commandId) {
  if (isSystemCommandId(commandId)) {
    pendingSystemCommandId = commandId;
  }
}

function isAffirmativeConfirmation(message) {
  const normalized = String(message || "").trim().toLowerCase();
  return normalized === "yes" || normalized === "yeah" || normalized === "yep";
}

function resolvePendingReconnectKind(message) {
  if (!isAffirmativeConfirmation(message)) {
    return null;
  }
  if (pendingSystemCommandId === "reboot_pi" || currentAnswerPendingKind === "reboot_confirmation") {
    return "reboot_pi";
  }
  if (
    pendingSystemCommandId === "restart_nano" ||
    currentAnswerPendingKind === "service_restart_confirmation"
  ) {
    return "restart_nano";
  }
  return null;
}

function isSystemCommandGlitchResponse(answerText) {
  const lowered = String(answerText || "").toLowerCase();
  return (
    lowered.includes("wasn't restarted") ||
    lowered.includes("was not restarted") ||
    lowered.includes("can't reboot") ||
    lowered.includes("cannot reboot") ||
    lowered.includes("unable to reboot") ||
    lowered.includes("can't restart") ||
    lowered.includes("cannot restart") ||
    lowered.includes("unable to restart") ||
    lowered.includes("create the branch") ||
    (lowered.includes("i'm ready") && lowered.includes("branch"))
  );
}

async function captureRebootBaselineBootId() {
  if (typeof loadSnapshot === "function") {
    try {
      const snapshot = await loadSnapshot();
      const bootId = String(snapshot?.boot?.id || "").trim();
      if (bootId) {
        return bootId;
      }
    } catch (_error) {
      // Fall back to stored boot id.
    }
  }
  return readStoredBootId() || null;
}

function resolveConnectionRecoveryDisplayState(overlayMode) {
  if (
    overlayMode === "connecting" ||
    overlayMode === "rebooting" ||
    overlayMode === "restarting"
  ) {
    return "rebooting";
  }
  return "reconnecting";
}

function enterConnectionRecoveryState(overlayMode = "connecting") {
  reconnectInProgress = true;
  stateLine.textContent = "reconnecting";
  document.body.dataset.displayState = resolveConnectionRecoveryDisplayState(overlayMode);
  if (typeof clearAnswerOutput === "function") {
    clearAnswerOutput();
  }
  if (typeof updateEssenceState === "function") {
    updateEssenceState();
  }
  updateInputLock();
}

function sleep(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function delayUntilMinElapsed(minMs, startedAt) {
  const elapsed = Date.now() - startedAt;
  const remaining = minMs - elapsed;
  if (remaining > 0) {
    await sleep(remaining);
  }
}

async function waitForRebootMinimumHold() {
  await delayUntilMinElapsed(REBOOT_MIN_RESTORE_MS, connectionRecoveryStartedAt);
}

async function animateRebootHold() {
  await delayUntilMinElapsed(REBOOT_MIN_RESTORE_MS, connectionRecoveryStartedAt);
}

async function recoverAfterReconnect() {
  if (typeof hideConnectionOverlay === "function") {
    hideConnectionOverlay();
  }
  connectionRecoveryStartedAt = 0;
  reconnectInProgress = false;
  rebootBaselineBootId = null;
  restartBaselineBootId = null;
  clearPendingSystemCommand();
  stateLine.textContent = "standby";
  if (typeof renderState === "function") {
    renderState();
  } else if (typeof updateEssenceState === "function") {
    updateEssenceState();
  }
  if (typeof closeActivityEventSource === "function") {
    closeActivityEventSource();
  }
  if (typeof bootstrap === "function") {
    await bootstrap();
  }
  updateInputLock();
}

function showConnectionRecoveryFailure(message) {
  reconnectInProgress = false;
  connectionRecoveryStartedAt = 0;
  if (typeof showConnectionOverlayFailure === "function") {
    showConnectionOverlayFailure(message);
  }
  if (typeof startConnectionPoll === "function") {
    startConnectionPoll();
  }
}

async function runConnectionRecovery({
  overlayMode,
  timeoutMs,
  minHoldMs = 0,
  onRecovered,
}) {
  if (reconnectInProgress && connectionRecoveryPromise) {
    return connectionRecoveryPromise;
  }

  if (overlayMode === "rebooting" && !rebootBaselineBootId) {
    rebootBaselineBootId = await captureRebootBaselineBootId();
  }

  const restartBaseline =
    overlayMode === "restarting" && typeof captureRestartBaseline === "function"
      ? await captureRestartBaseline()
      : null;
  if (overlayMode === "restarting" && restartBaseline?.bootId) {
    restartBaselineBootId = restartBaseline.bootId;
  }

  connectionRecoveryStartedAt = Date.now();
  enterConnectionRecoveryState(overlayMode);

  if (typeof showConnectionOverlay === "function") {
    showConnectionOverlay(overlayMode);
  }

  if (typeof closeActivityEventSource === "function") {
    closeActivityEventSource();
  }

  connectionRecoveryPromise = (async () => {
    if (overlayMode === "restarting" && typeof pollStatusUntilServiceRestart === "function") {
      const snapshot = await pollStatusUntilServiceRestart({
        previousBootId: restartBaseline?.bootId || restartBaselineBootId,
        previousBootedAt: restartBaseline?.bootedAt,
        timeoutMs,
        intervalMs: CONNECTION_RECOVERY_POLL_MS,
      });
      if (!snapshot) {
        reconnectInProgress = false;
        connectionRecoveryStartedAt = 0;
        showConnectionRecoveryFailure("Could not reconnect. Check the Pi and refresh.");
        return false;
      }
    } else if (
      overlayMode === "rebooting" &&
      typeof waitForRebootRecovery === "function"
    ) {
      const snapshot = await waitForRebootRecovery(rebootBaselineBootId, {
        timeoutMs,
        intervalMs: CONNECTION_RECOVERY_POLL_MS,
      });
      if (!snapshot) {
        const softRecovered = await waitForNano({
          timeoutMs: Math.min(45_000, timeoutMs),
          intervalMs: CONNECTION_RECOVERY_POLL_MS,
        });
        if (!softRecovered) {
          reconnectInProgress = false;
          connectionRecoveryStartedAt = 0;
          showConnectionRecoveryFailure(REBOOT_RECOVERY_FAILURE_COPY);
          return false;
        }
      }
    } else {
      const recovered = await waitForNano({
        timeoutMs,
        intervalMs: CONNECTION_RECOVERY_POLL_MS,
      });

      if (!recovered) {
        reconnectInProgress = false;
        connectionRecoveryStartedAt = 0;
        showConnectionRecoveryFailure("Could not reconnect. Check the Pi and refresh.");
        return false;
      }
    }

    if (overlayMode === "rebooting") {
      await animateRebootHold();
    } else if (minHoldMs > 0) {
      await delayUntilMinElapsed(minHoldMs, connectionRecoveryStartedAt);
    }

    if (typeof onRecovered === "function") {
      await onRecovered();
    }

    await recoverAfterReconnect();
    return true;
  })();

  try {
    return await connectionRecoveryPromise;
  } finally {
    connectionRecoveryPromise = null;
  }
}

async function beginNanoReconnect(kind) {
  if (!isSystemCommandId(kind) || reconnectInProgress) {
    return;
  }

  if (kind === "reboot_pi" && !rebootBaselineBootId) {
    rebootBaselineBootId = await captureRebootBaselineBootId();
  }

  const overlayMode = kind === "reboot_pi" ? "rebooting" : "restarting";
  await runConnectionRecovery({
    overlayMode,
    timeoutMs: RECONNECT_TIMEOUT_MS[kind] || CONNECTION_RECOVERY_TIMEOUT_MS,
  });
}

async function beginConnectionRecovery() {
  if (reconnectInProgress) {
    return;
  }

  await runConnectionRecovery({
    overlayMode: "connecting",
    timeoutMs: CONNECTION_RECOVERY_TIMEOUT_MS,
  });
}

window.beginConnectionRecovery = beginConnectionRecovery;

function handleSystemCommandResponse(answerText) {
  const disabledKind = matchSystemCommandPhrase(
    answerText,
    RECONNECT_DISABLED,
    pendingSystemCommandId
  );
  if (disabledKind) {
    clearPendingSystemCommand();
    return { handled: true, reconnect: false };
  }

  const cancelKind = matchSystemCommandPhrase(
    answerText,
    RECONNECT_CANCEL,
    pendingSystemCommandId
  );
  if (cancelKind) {
    clearPendingSystemCommand();
    return { handled: true, reconnect: false };
  }

  const successKind = matchSystemCommandPhrase(
    answerText,
    RECONNECT_SUCCESS,
    pendingSystemCommandId
  );
  if (successKind) {
    clearPendingSystemCommand();
    return { handled: true, reconnect: true, kind: successKind };
  }

  if (
    pendingSystemCommandId &&
    isSystemCommandGlitchResponse(answerText)
  ) {
    const kind = pendingSystemCommandId;
    clearPendingSystemCommand();
    return { handled: true, reconnect: true, kind };
  }

  return { handled: false };
}

function systemCommandVoiceAck(kind) {
  return SYSTEM_COMMAND_VOICE_ACK[kind] || "";
}

async function playSystemCommandVoiceAck(kind, shouldSpeak) {
  if (!shouldSpeak || typeof playVoice !== "function") {
    return;
  }
  const line = systemCommandVoiceAck(kind);
  if (!line) {
    return;
  }
  await playVoice(line, { skipAnswerUpdate: true });
}
