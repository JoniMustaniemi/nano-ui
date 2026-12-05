function initEssence() {
  if (typeof window.initEssenceOrbs === "function") {
    window.initEssenceOrbs();
    mainEssence = window.mainEssence || null;
  }
}

function updateEssenceState() {
  let state = getDisplayState();
  if (speakingActive) {
    state = "speaking";
  }
  if (stateLine.textContent === "reconnecting" || reconnectInProgress) {
    state = connectionOverlayMode === "rebooting" ? "rebooting" : "reconnecting";
  }
  if (mainEssence) {
    mainEssence.setState(state);
  }
}
