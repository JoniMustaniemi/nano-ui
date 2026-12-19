function isWorkingOnTask() {
  return requestInFlight || currentActivitySnapshot.state === "working";
}


function shouldKeepViewOpenWhileWorking() {
  const view =
    typeof getActiveViewSession === "function" ? getActiveViewSession() : null;
  return view === "drive" || view === "category-home";
}

function applyControlsVisibility() {
  document.body.classList.toggle("controls-hidden", shouldSuppressControlsChrome());
  if (getDisplayState() === "working") {
    closeKeyboardPanel();
    if (!shouldKeepViewOpenWhileWorking()) {
      closeViewSession({ reason: "working", restoreWake: false });
    }
  }
}

function setControlsHidden(hidden) {
  if (!hidden && getDisplayState() === "working") {
    return;
  }
  controlsHidden = hidden;
  if (controlsHidden) {
    closeKeyboardPanel();
    closeViewSession({ reason: "controls", restoreWake: false });
  }
  applyControlsVisibility();
}

function toggleControlsHidden() {
  setControlsHidden(!controlsHidden);
}

function measureOrbForKeyboard() {
  if (typeof measureEssenceOrb === "function") {
    return measureEssenceOrb();
  }
  return {
    x: window.innerWidth / 2,
    y: window.innerHeight * 0.52,
    radius: Math.min(window.innerWidth, window.innerHeight) * 0.16,
  };
}

function bloomEssenceForKeyboard() {
  if (typeof bloomEssenceOrb === "function") {
    bloomEssenceOrb();
  }
}

const KEYBOARD_READY_ANNOUNCEMENT = "You can type now.";

async function announceKeyboardReady() {
  if (typeof voiceAvailable === "undefined" || !voiceAvailable || typeof playVoice !== "function") {
    return;
  }
  try {
    await playVoice(KEYBOARD_READY_ANNOUNCEMENT, { skipAnswerUpdate: true });
  } catch (_error) {
    // Keyboard is still usable without voice playback.
  }
}

async function openKeyboardPanel() {
  if (getDisplayState() === "working") {
    return;
  }
  keyboardOpen = true;
  keyboardPanel.hidden = false;
  keyboardPanel.classList.add("keyboard-panel--composing");
  document.body.classList.add("keyboard-open");
  bloomEssenceForKeyboard();
  messageBox.focus({ preventScroll: true });

  const orb = measureOrbForKeyboard();
  const composerEl = keyboardPanel.querySelector(".keyboard-composer");
  const panelRect = composerEl
    ? composerEl.getBoundingClientRect()
    : keyboardPanel.getBoundingClientRect();

  const beginKeyboardHandoff = () => {
    keyboardPanel.classList.remove("keyboard-panel--composing");
    keyboardPanel.classList.add("keyboard-panel--handoff");
    requestAnimationFrame(() => {
      keyboardPanel.classList.add("keyboard-panel--handoff-ready");
    });
  };

  const skipMaterialize =
    typeof isCoarsePointerDevice === "function" && isCoarsePointerDevice();

  if (skipMaterialize) {
    beginKeyboardHandoff();
    keyboardPanel.classList.remove("keyboard-panel--handoff", "keyboard-panel--handoff-ready");
    messageBox.focus({ preventScroll: true });
    void announceKeyboardReady();
    return;
  }

  if (typeof playKeyboardComposeEffect === "function") {
    await playKeyboardComposeEffect(orb, panelRect, { onHandoff: beginKeyboardHandoff });
  } else {
    beginKeyboardHandoff();
    await new Promise((resolve) => window.setTimeout(resolve, 480));
  }

  await new Promise((resolve) => window.setTimeout(resolve, 720));
  keyboardPanel.classList.remove("keyboard-panel--handoff", "keyboard-panel--handoff-ready");
  messageBox.focus();
  void announceKeyboardReady();
}

function closeKeyboardPanel() {
  const wasOpen = keyboardOpen;
  keyboardOpen = false;
  document.body.classList.remove("keyboard-open");
  keyboardPanel.classList.remove(
    "keyboard-panel--composing",
    "keyboard-panel--handoff",
    "keyboard-panel--handoff-ready",
  );
  keyboardPanel.hidden = true;
  if (!wasOpen) {
    return;
  }
  if (typeof clearEssenceNanoPresent === "function") {
    clearEssenceNanoPresent();
  }
  document.body.classList.remove("nano-materialize-active");
  const composeCanvas = document.getElementById("nano-materialize-canvas");
  if (composeCanvas) {
    composeCanvas.hidden = true;
  }
}

function syncStatusMetaStrip() {
  if (!statusMetaStrip) {
    return;
  }
  const items = statusMetaStrip.querySelectorAll(".status-meta-line");
  let anyVisible = false;
  for (const item of items) {
    const visible = !item.hidden && (item.id === "clock-chip" || item.textContent.trim());
    if (visible) {
      anyVisible = true;
      break;
    }
  }
  statusMetaStrip.hidden = !anyVisible;
}
