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
  if (stateLine.textContent === "reconnecting" || reconnectInProgress) {
    state =
      connectionOverlayMode === "rebooting" || connectionOverlayMode === "restarting"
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
  if (options.essenceAmbientRelease && typeof releaseEssenceAmbientParticles === "function") {
    const delayMs = Math.max(0, Number(options.essenceAmbientReleaseDelay) || 0);
    if (delayMs > 0) {
      window.setTimeout(() => releaseEssenceAmbientParticles(state), delayMs);
    } else {
      releaseEssenceAmbientParticles(state);
    }
    return;
  }
  if (typeof shouldReduceHeavyMotion === "function" && shouldReduceHeavyMotion()) {
    if (typeof stopEssenceAmbientParticles === "function") {
      stopEssenceAmbientParticles();
    }
    return;
  }
  if (typeof syncEssenceAmbientParticles === "function") {
    syncEssenceAmbientParticles(state);
  }
}

function initEssenceAmbientParticles() {
  if (typeof shouldReduceHeavyMotion === "function" && shouldReduceHeavyMotion()) {
    return;
  }
  if (typeof syncEssenceAmbientParticles === "function") {
    syncEssenceAmbientParticles("standby");
  }
}
