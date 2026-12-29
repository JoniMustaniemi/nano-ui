const NANO_LOW_SPEC_STORAGE_KEY = "nano.lowSpecMode";

function prefersOsReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function loadLowSpecModeEnabled() {
  try {
    const stored = window.localStorage.getItem(NANO_LOW_SPEC_STORAGE_KEY);
    if (stored === "false") {
      return false;
    }
    if (stored === "true") {
      return true;
    }
  } catch (_error) {
    return false;
  }
  return false;
}

function saveLowSpecModeEnabled(enabled) {
  try {
    window.localStorage.setItem(NANO_LOW_SPEC_STORAGE_KEY, enabled ? "true" : "false");
  } catch (_error) {
    return;
  }
}

function isLowSpecModeEnabled() {
  if (typeof lowSpecModeEnabled !== "undefined") {
    return Boolean(lowSpecModeEnabled);
  }
  return document.documentElement.classList.contains("nano-low-spec");
}

function shouldReduceHeavyMotion() {
  return isLowSpecModeEnabled() || prefersOsReducedMotion();
}

function applyLowSpecDocumentState(enabled = isLowSpecModeEnabled()) {
  document.documentElement.classList.toggle("nano-low-spec", Boolean(enabled));
}

function syncLowSpecEffects() {
  if (typeof mainEssence !== "undefined" && mainEssence?.setLowPower) {
    mainEssence.setLowPower(isLowSpecModeEnabled());
  }
  if (typeof updateEssenceState === "function") {
    updateEssenceState();
  }
  if (shouldReduceHeavyMotion()) {
    if (typeof stopConnectionParticles === "function") {
      stopConnectionParticles();
    }
    if (typeof stopEssenceAmbientParticles === "function") {
      stopEssenceAmbientParticles();
    }
  }
}

function syncLowSpecToggleUi() {
  if (typeof lowSpecModeToggle === "undefined" || !lowSpecModeToggle) {
    return;
  }
  lowSpecModeToggle.checked = isLowSpecModeEnabled();
  lowSpecModeToggle.setAttribute("aria-checked", isLowSpecModeEnabled() ? "true" : "false");
}

function setLowSpecModeEnabled(enabled, { persist = true } = {}) {
  if (typeof lowSpecModeEnabled !== "undefined") {
    lowSpecModeEnabled = Boolean(enabled);
  }
  if (persist) {
    saveLowSpecModeEnabled(Boolean(enabled));
  }
  applyLowSpecDocumentState(Boolean(enabled));
  syncLowSpecToggleUi();
  syncLowSpecEffects();
}

function initLowSpecControl() {
  const enabled = loadLowSpecModeEnabled();
  if (typeof lowSpecModeEnabled !== "undefined") {
    lowSpecModeEnabled = enabled;
  }
  applyLowSpecDocumentState(enabled);
  syncLowSpecToggleUi();
  if (typeof lowSpecModeToggle !== "undefined" && lowSpecModeToggle?.dataset.bound !== "true") {
    lowSpecModeToggle.dataset.bound = "true";
    lowSpecModeToggle.addEventListener("change", () => {
      setLowSpecModeEnabled(lowSpecModeToggle.checked);
    });
  }
}

window.prefersOsReducedMotion = prefersOsReducedMotion;
window.shouldReduceHeavyMotion = shouldReduceHeavyMotion;
window.isLowSpecModeEnabled = isLowSpecModeEnabled;
window.setLowSpecModeEnabled = setLowSpecModeEnabled;
window.initLowSpecControl = initLowSpecControl;

(function applyLowSpecBootState() {
  const enabled = loadLowSpecModeEnabled();
  document.documentElement.classList.toggle("nano-low-spec", enabled);
})();