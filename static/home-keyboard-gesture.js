const DOUBLE_CLICK_MS = 320;
const DOUBLE_CLICK_MAX_DIST_PX = 28;

let essenceZoneEl = null;
let lastTapTime = 0;
let lastTapX = 0;
let lastTapY = 0;

function canOpenKeyboardGesture() {
  if (typeof getDisplayState === "function" && getDisplayState() === "working") {
    return false;
  }
  if (typeof isViewSessionActive === "function" && isViewSessionActive()) {
    return false;
  }
  if (keyboardOpen) {
    return false;
  }
  return true;
}

function openKeyboardFromGesture() {
  if (!canOpenKeyboardGesture()) {
    return;
  }
  if (typeof openKeyboardPanel === "function") {
    openKeyboardPanel();
  }
  navigator.vibrate?.(8);
}

function resetDoubleClickTap() {
  lastTapTime = 0;
}

function onEssencePointerUp(event) {
  if (event.button !== 0 && event.pointerType === "mouse") {
    return;
  }
  if (typeof dismissHubFromEssenceClick === "function" && dismissHubFromEssenceClick()) {
    resetDoubleClickTap();
    return;
  }
  if (!canOpenKeyboardGesture()) {
    resetDoubleClickTap();
    return;
  }

  const now = performance.now();
  const dx = event.clientX - lastTapX;
  const dy = event.clientY - lastTapY;
  const withinWindow = now - lastTapTime <= DOUBLE_CLICK_MS;
  const withinDistance = Math.hypot(dx, dy) <= DOUBLE_CLICK_MAX_DIST_PX;

  if (withinWindow && withinDistance && lastTapTime > 0) {
    resetDoubleClickTap();
    openKeyboardFromGesture();
    return;
  }

  lastTapTime = now;
  lastTapX = event.clientX;
  lastTapY = event.clientY;
}

function initKeyboardComposeGesture() {
  essenceZoneEl = document.querySelector(".essence-zone");
  if (!essenceZoneEl) {
    return;
  }
  essenceZoneEl.addEventListener("pointerup", onEssencePointerUp);
  essenceZoneEl.addEventListener("pointercancel", resetDoubleClickTap);
  essenceZoneEl.addEventListener("pointerleave", resetDoubleClickTap);
}

initKeyboardComposeGesture();