const DOUBLE_CLICK_MS = 320;
const DOUBLE_CLICK_MS_TOUCH = 460;
const DOUBLE_CLICK_MAX_DIST_PX = 28;
const DOUBLE_CLICK_MAX_DIST_TOUCH_PX = 44;

let essenceZoneEl = null;
let lastTapTime = 0;
let lastTapX = 0;
let lastTapY = 0;

function isTouchLikePointer(event) {
  return event.pointerType === "touch" || event.pointerType === "pen";
}

function resolveDoubleTapWindowMs(event) {
  if (isTouchLikePointer(event)) {
    return DOUBLE_CLICK_MS_TOUCH;
  }
  if (typeof isCoarsePointerDevice === "function" && isCoarsePointerDevice()) {
    return DOUBLE_CLICK_MS_TOUCH;
  }
  return DOUBLE_CLICK_MS;
}

function resolveDoubleTapMaxDistPx(event) {
  if (isTouchLikePointer(event)) {
    return DOUBLE_CLICK_MAX_DIST_TOUCH_PX;
  }
  if (typeof isCoarsePointerDevice === "function" && isCoarsePointerDevice()) {
    return DOUBLE_CLICK_MAX_DIST_TOUCH_PX;
  }
  return DOUBLE_CLICK_MAX_DIST_PX;
}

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

function onEssencePointerDown(event) {
  if (event.button !== 0 && event.pointerType === "mouse") {
    return;
  }
  if (typeof maybeStartListeningAfterGesture === "function") {
    void maybeStartListeningAfterGesture();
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
  const withinWindow = now - lastTapTime <= resolveDoubleTapWindowMs(event);
  const withinDistance = Math.hypot(dx, dy) <= resolveDoubleTapMaxDistPx(event);

  if (withinWindow && withinDistance && lastTapTime > 0) {
    resetDoubleClickTap();
    event.preventDefault();
    openKeyboardFromGesture();
    return;
  }

  lastTapTime = now;
  lastTapX = event.clientX;
  lastTapY = event.clientY;
}

function onEssencePointerLeave(event) {
  if (isTouchLikePointer(event)) {
    return;
  }
  resetDoubleClickTap();
}

function initKeyboardComposeGesture() {
  essenceZoneEl = document.querySelector(".essence-zone");
  if (!essenceZoneEl) {
    return;
  }
  essenceZoneEl.addEventListener("pointerdown", onEssencePointerDown, { capture: true, passive: false });
  essenceZoneEl.addEventListener("pointercancel", resetDoubleClickTap);
  essenceZoneEl.addEventListener("pointerleave", onEssencePointerLeave);
}

initKeyboardComposeGesture();