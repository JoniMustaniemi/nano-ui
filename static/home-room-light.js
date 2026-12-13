const ROOM_LIGHT_BRIGHTNESS_STORAGE_KEY = "nano.roomLightBrightness";
const ROOM_LIGHT_BRIGHTNESS_DEFAULT = 50;

const ROOM_LIGHT_DIM_ICON_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" opacity="0.45"/></svg>';
const ROOM_LIGHT_BRIGHT_ICON_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>';

function isHomeCommandCategory(category) {
  return String(category || "").trim().toLowerCase() === "home";
}

function getStoredRoomLightBrightness() {
  try {
    const raw = window.localStorage.getItem(ROOM_LIGHT_BRIGHTNESS_STORAGE_KEY);
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return Math.min(100, Math.max(0, Math.round(parsed)));
    }
  } catch (_error) {
    // Ignore storage failures.
  }
  return ROOM_LIGHT_BRIGHTNESS_DEFAULT;
}

function storeRoomLightBrightness(percent) {
  try {
    window.localStorage.setItem(ROOM_LIGHT_BRIGHTNESS_STORAGE_KEY, String(percent));
  } catch (_error) {
    // Ignore storage failures.
  }
}

function roomLightBrightnessMessage(percent) {
  return `Set the room light to ${percent}% brightness`;
}

function formatRoomLightBrightnessLabel(percent) {
  return `${Math.round(percent)}%`;
}

function setRoomLightBrightnessDisabled(disabled) {
  for (const input of document.querySelectorAll(".room-light-brightness-input")) {
    input.disabled = disabled;
  }
}

function updateRoomLightBrightnessValueDisplay(input, valueEl) {
  if (!valueEl || !input) {
    return;
  }
  valueEl.textContent = formatRoomLightBrightnessLabel(Number(input.value));
}

async function applyRoomLightBrightness(percent) {
  if (typeof isBusy === "function" && isBusy()) {
    if (replyStatus) {
      replyStatus.textContent = "I'm still working. Wait for the current task to finish.";
    }
    return;
  }
  const clamped = Math.min(100, Math.max(0, Math.round(Number(percent))));
  storeRoomLightBrightness(clamped);
  const message = roomLightBrightnessMessage(clamped);
  const commandHint = { id: "set_room_light", label: "Brightness", category: "Home" };
  if (isViewSessionActive()) {
    closeViewSession({ reason: "ui", restoreWake: false });
  }
  await submitMessage(message, "command", commandHint);
}

function createRoomLightBrightnessPanel() {
  const panel = document.createElement("div");
  panel.className = "room-light-brightness voice-app-volume-panel";
  panel.dataset.roomLightBrightnessPanel = "true";

  const head = document.createElement("div");
  head.className = "voice-app-volume-panel__head";

  const label = document.createElement("span");
  label.className = "voice-app-volume-panel__label";
  label.textContent = "Brightness";

  const value = document.createElement("span");
  value.className = "voice-app-volume-panel__value room-light-brightness-value";
  value.textContent = formatRoomLightBrightnessLabel(getStoredRoomLightBrightness());

  head.append(label, value);

  const track = document.createElement("div");
  track.className = "voice-app-volume-panel__track";

  const dimIcon = document.createElement("span");
  dimIcon.className = "commands-volume-icon";
  dimIcon.setAttribute("aria-hidden", "true");
  dimIcon.innerHTML = ROOM_LIGHT_DIM_ICON_SVG;

  const input = document.createElement("input");
  input.type = "range";
  input.min = "0";
  input.max = "100";
  input.step = "1";
  input.value = String(getStoredRoomLightBrightness());
  input.className = "voice-volume voice-app-volume room-light-brightness-input";
  input.setAttribute("aria-label", "Room light brightness");

  const brightIcon = document.createElement("span");
  brightIcon.className = "commands-volume-icon commands-volume-icon--loud";
  brightIcon.setAttribute("aria-hidden", "true");
  brightIcon.innerHTML = ROOM_LIGHT_BRIGHT_ICON_SVG;

  track.append(dimIcon, input, brightIcon);
  panel.append(head, track);

  input.addEventListener("input", () => {
    updateRoomLightBrightnessValueDisplay(input, value);
  });
  input.addEventListener("change", () => {
    void applyRoomLightBrightness(Number(input.value));
  });

  const locked =
    typeof getDisplayState === "function" ? getDisplayState() === "working" : false;
  input.disabled = locked || Boolean(reconnectInProgress);

  return panel;
}