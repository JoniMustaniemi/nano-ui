sendButton.addEventListener("click", sendMessage);
if (inputActions) {
  inputActions.addEventListener(
    "pointerdown",
    (event) => {
      if (!roomLightFallbackButtonsActive) {
        return;
      }
      if (event.button !== 0 && event.pointerType === "mouse") {
        return;
      }
      const button = event.target.closest("[data-input-action]");
      if (!button || button.disabled) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (typeof submitRoomLightLevelFallbackFromButton === "function") {
        void submitRoomLightLevelFallbackFromButton(button);
      }
    },
    { capture: true },
  );
  inputActions.addEventListener("click", (event) => {
    if (roomLightFallbackButtonsActive) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const button = event.target.closest("[data-input-action]");
    if (!button || button.disabled) {
      return;
    }
    const value = button.dataset.inputValue;
    const action = button.dataset.inputAction;
    if (action === "open_keyboard") {
      openKeyboardPanel();
      messageBox.focus();
      return;
    }
    if (value) {
      void submitInputAnswer(value);
    }
  });
}
commandsToggle.addEventListener("click", () => {
  if (getDisplayState() === "working") {
    return;
  }
  if (isViewSessionActive()) {
    closeViewSession({ reason: "ui" });
    return;
  }
  void openHubSession({ source: "ui" });
});
if (typeof initHubPanel === "function") {
  initHubPanel();
}
if (viewModalClose) {
  const closeViewModal =
    typeof handleViewModalCloseRequest === "function"
      ? handleViewModalCloseRequest
      : () => closeViewSession({ reason: "ui" });
  viewModalClose.addEventListener("click", closeViewModal);
}
if (viewModalBack) {
  viewModalBack.addEventListener("click", () => {
    void goBackViewSession();
  });
}
if (viewModalPanel) {
  viewModalPanel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (typeof handleViewModalCloseRequest === "function") {
        handleViewModalCloseRequest();
      } else {
        closeViewSession({ reason: "ui" });
      }
    }
  });
}
messageBox.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    if (isBusy()) {
      return;
    }
    sendMessage();
  }
  if (event.key === "Escape") {
    closeKeyboardPanel();
  }
});
brainsClearButton.addEventListener("click", clearActivityLog);
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && controlsHidden && getDisplayState() !== "working") {
    setControlsHidden(false);
  }
});
async function handleStartupGesture() {
  await maybeStartListeningAfterGesture();
  await retryPendingEssenceArrivalSpeech();
  await retryPendingBootGreetingSpeech();
}

window.addEventListener("pointerdown", handleStartupGesture, { passive: true });
window.addEventListener("keydown", handleStartupGesture);
window.addEventListener("beforeunload", () => {
  releaseMicrophone();
  if (mainEssence) {
    mainEssence.destroy();
  }
});

const nanoVersion = document.getElementById("nano-version");

function formatClockTime(date = new Date()) {
  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function updateClockChip() {
  if (!clockChip) {
    return;
  }
  clockChip.textContent = formatClockTime();
}

function startClockChip() {
  updateClockChip();
  if (typeof syncStatusMetaStrip === "function") {
    syncStatusMetaStrip();
  }
  window.setInterval(updateClockChip, 1000);
}

async function loadNanoVersionFromBackend() {
  if (!nanoVersion) {
    return;
  }
  try {
    const response = await nanoFetch("/api/health");
    if (!response.ok) {
      nanoVersion.textContent = "";
      return;
    }
    const data = await response.json();
    const version = String(data?.version || "").trim();
    nanoVersion.textContent = version ? `v${version}` : "";
    nanoVersion.setAttribute("hidden", "");
    if (typeof syncStatusMetaStrip === "function") {
      syncStatusMetaStrip();
    }
    if (typeof syncDebugVersionFromChip === "function") {
      syncDebugVersionFromChip();
    }
  } catch {
    nanoVersion.textContent = "";
    nanoVersion.setAttribute("hidden", "");
  }
}

window.loadNanoVersionFromBackend = loadNanoVersionFromBackend;

async function initApp() {
  await loadNanoVersionFromBackend();
  void initVoiceVolumeControl();
  initVoiceModeControl();
  initDebugControl();
  void initMeetingReminders();
  const skipIdleRestore =
    typeof isBaseAnswerContent === "function" &&
    typeof answerOutput !== "undefined" &&
    answerOutput &&
    isBaseAnswerContent((answerOutput.textContent || "").trim());
  if (!skipIdleRestore) {
    restoreBaseAnswer();
  }
  setVoiceStatus("");
  syncVoiceListeningState();
  await bootstrap();
}

async function initAppWithEssenceArrival() {
  if (typeof fetchVoiceStatus === "function") {
    await fetchVoiceStatus();
  }
  if (typeof maybePlayNanoEssenceArrivalIntro === "function") {
    await maybePlayNanoEssenceArrivalIntro();
  }
  if (typeof waitForEssenceArrivalSettle === "function") {
    await waitForEssenceArrivalSettle();
  }
  await initApp();
}

async function completeStartupAfterConnection() {
  await initAppWithEssenceArrival();
}

window.completeStartupAfterConnection = completeStartupAfterConnection;

function startNanoApp() {
  startClockChip();
  if (
    typeof shouldPlayNanoEssenceArrival === "function" &&
    shouldPlayNanoEssenceArrival() &&
    typeof beginNanoEssenceArrivalChrome === "function"
  ) {
    beginNanoEssenceArrivalChrome();
  }
  requestAnimationFrame(async () => {
    initEssence();
    applyControlsVisibility();
    const connected = await ensureApiConnection();
    if (!connected) {
      return;
    }
    await initAppWithEssenceArrival();
  });
}

if (document.readyState === "complete") {
  startNanoApp();
} else {
  window.addEventListener("load", startNanoApp, { once: true });
}
