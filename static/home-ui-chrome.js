function isWorkingOnTask() {
  return requestInFlight || currentActivitySnapshot.state === "working";
}


function applyControlsVisibility() {
  document.body.classList.toggle("controls-hidden", shouldSuppressControlsChrome());
  if (getDisplayState() === "working") {
    closeKeyboardPanel();
    const keepDriveViewOpen =
      typeof getActiveViewSession === "function" && getActiveViewSession() === "drive";
    if (!keepDriveViewOpen) {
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

function openKeyboardPanel() {
  if (getDisplayState() === "working") {
    return;
  }
  keyboardOpen = true;
  keyboardPanel.hidden = false;
  document.body.classList.add("keyboard-open");
  messageBox.focus();
}

function closeKeyboardPanel() {
  keyboardOpen = false;
  document.body.classList.remove("keyboard-open");
  keyboardPanel.hidden = true;
}
