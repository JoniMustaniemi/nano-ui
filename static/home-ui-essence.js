function initEssence() {
  if (typeof window.initEssenceOrbs === "function") {
    window.initEssenceOrbs();
    mainEssence = window.mainEssence || null;
  }
  initEssenceAmbientParticles();
}

function resolveEssenceAmbientEssenceState() {
  let state = getDisplayState();
  if (speakingActive) {
    state = "speaking";
  }
  if (
    (document.body.classList.contains("nano-connection-active") &&
      connectionOverlayMode === "connecting") ||
    stateLine.textContent === "reconnecting" ||
    reconnectInProgress
  ) {
    state =
      connectionOverlayMode === "rebooting" ||
      connectionOverlayMode === "restarting" ||
      connectionOverlayMode === "connecting"
        ? "rebooting"
        : "reconnecting";
  }
  return state;
}

function updateEssenceState(options = {}) {
  const state = resolveEssenceAmbientEssenceState();
  if (mainEssence) {
    mainEssence.setState(state);
  }
  if (options.essenceAmbientRelease === false) {
    return;
  }
  if (options.essenceAmbientRelease && typeof releaseEssenceAmbientParticles === "function") {
    const delayMs = Math.max(0, Number(options.essenceAmbientReleaseDelay) || 0);
    if (delayMs > 0) {
      window.setTimeout(() => releaseEssenceAmbientParticles(state), delayMs);
    } else {
      releaseEssenceAmbientParticles(state);
    }
    return;
  }
  if (typeof syncEssenceAmbientParticles === "function") {
    syncEssenceAmbientParticles(state);
  }
}

function initEssenceAmbientParticles() {
  if (typeof syncEssenceAmbientParticles === "function") {
    syncEssenceAmbientParticles("standby");
  }
}
