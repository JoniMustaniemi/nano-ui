const ROOM_LIGHT_BRIGHTNESS_STORAGE_KEY = "nano.roomLightBrightness";
const ROOM_LIGHT_WARMTH_STORAGE_KEY = "nano.roomLightWarmth";
const ROOM_LIGHT_BRIGHTNESS_DEFAULT = 50;
const ROOM_LIGHT_WARMTH_DEFAULT = 50;
const ROOM_LIGHT_SET_MESSAGE = "Set the room light";
/** Default fixture id; matches nano-core light_catalog single-room fixture today. */
const ROOM_LIGHT_DEFAULT_LIGHT_ID = "room";

const LIGHT_CHAT_HOME_COMMAND_HINT =
  /\b(?:brightness|warmth|dim|brighter|cooler|coolness|warmer|cool|warm|tone|worm|worth|walmarts?|warmmer|wormer|warners?|watermels?|farmers?|formers?|burma|baltimore|larimer|coalers?|coulers?|on|off|percent|light|lamp|room|ceiling|\d{1,3})\b/i;
const LIGHT_CHAT_WWARMTH = /\bwwarmth\b/gi;
const LIGHT_CHAT_WORM_LEVEL = /\bworm\s+(\d{1,3})\b/gi;
const LIGHT_CHAT_WORTH_LEVEL = /\bworth\s+(\d{1,3})\b/gi;
const LIGHT_CHAT_WALMART_WARMER = /\bwalmarts?\b/gi;
const LIGHT_CHAT_WAL_MART_WARMER = /\bwal\s*marts?\b/gi;
const LIGHT_CHAT_WARMMER = /\bwarmmers?\b/gi;
const LIGHT_CHAT_WORMER = /\bwormers?\b/gi;
const LIGHT_CHAT_WAR_MER = /\bwar\s+mers?\b/gi;
const LIGHT_CHAT_WARM_ER = /\bwarm\s+ers?\b/gi;
const LIGHT_CHAT_WARNER = /\bwarners?\b/gi;
const LIGHT_CHAT_WATERMEL = /\bwatermels?\b/gi;
const LIGHT_CHAT_FARMER = /\bfarmers?\b/gi;
const LIGHT_CHAT_FORMER = /\bformers?\b/gi;
const LIGHT_CHAT_BURMA = /\bburma\b/gi;
const LIGHT_CHAT_BALTIMORE = /\bbaltimore\b/gi;
const LIGHT_CHAT_LARIMER = /\blarimer\b/gi;
const LIGHT_CHAT_COALER = /\bcoalers?\b/gi;
const LIGHT_CHAT_COULER = /\bcoulers?\b/gi;
const LIGHT_CHAT_COOL_ER = /\bcool\s+ers?\b/gi;
const LIGHT_CHAT_SATELLITE_ROOM_LIGHT = /\bsatellite\s+(?:the\s+)?(?:room\s+)?(?:ceiling\s+)?light\b/gi;
const LIGHT_CHAT_SATELLITE_ROOM_LAMP = /\bsatellite\s+(?:the\s+)?(?:room\s+)?(?:ceiling\s+)?lamp\b/gi;
const LIGHT_CHAT_SET_LITE = /\bset\s+lite\b/gi;
const LIGHT_CHAT_SAT_LIGHT = /\bsat\s+light\b/gi;
const LIGHT_CHAT_SATELLITE = /\bsatellite\b/gi;

const ROOM_LIGHT_CANONICAL_MESSAGES = {
  turn_room_light_on: "Turn on the room light",
  turn_room_light_off: "Turn off the room light",
  set_room_light: ROOM_LIGHT_SET_MESSAGE,
};

const ROOM_LIGHT_TOOL_IDS = new Set([
  "turn_room_light_on",
  "turn_room_light_off",
  "set_room_light",
]);

const ROOM_LIGHT_DIM_ICON_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" opacity="0.45"/></svg>';
const ROOM_LIGHT_BRIGHT_ICON_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>';
const ROOM_LIGHT_COOL_ICON_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" opacity="0.45"/></svg>';
const ROOM_LIGHT_WARM_ICON_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></svg>';

function isHomeCommandCategory(category) {
  return String(category || "").trim().toLowerCase() === "home";
}

function clampRoomLightPercent(value, fallback) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(100, Math.max(0, Math.round(parsed)));
}

function looksLikeHomeLightChatCommand(message) {
  const lowered = String(message || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  if (!lowered) {
    return false;
  }
  if (LIGHT_CHAT_HOME_COMMAND_HINT.test(lowered)) {
    return true;
  }
  if (/\b(?:turn|lights?)\s+(?:on|off)\b/.test(lowered)) {
    return true;
  }
  if (/\blights?\s+(?:on|off)\b/.test(lowered)) {
    return true;
  }
  return false;
}

const LIGHT_CHAT_FIX_RULES = [
  { pattern: LIGHT_CHAT_WWARMTH, to: "warmth" },
  { pattern: LIGHT_CHAT_WORM_LEVEL, to: "warmth $1" },
  { pattern: LIGHT_CHAT_WORTH_LEVEL, to: "warmth $1" },
  { pattern: LIGHT_CHAT_WALMART_WARMER, to: "warmer" },
  { pattern: LIGHT_CHAT_WAL_MART_WARMER, to: "warmer" },
  { pattern: LIGHT_CHAT_WARMMER, to: "warmer" },
  { pattern: LIGHT_CHAT_WORMER, to: "warmer" },
  { pattern: LIGHT_CHAT_WAR_MER, to: "warmer" },
  { pattern: LIGHT_CHAT_WARM_ER, to: "warmer" },
  { pattern: LIGHT_CHAT_WARNER, to: "warmer" },
  { pattern: LIGHT_CHAT_WATERMEL, to: "warmer" },
  { pattern: LIGHT_CHAT_FARMER, to: "warmer" },
  { pattern: LIGHT_CHAT_FORMER, to: "warmer" },
  { pattern: LIGHT_CHAT_BURMA, to: "warmer" },
  { pattern: LIGHT_CHAT_BALTIMORE, to: "warmer" },
  { pattern: LIGHT_CHAT_LARIMER, to: "warmer" },
  { pattern: LIGHT_CHAT_COALER, to: "cooler" },
  { pattern: LIGHT_CHAT_COULER, to: "cooler" },
  { pattern: LIGHT_CHAT_COOL_ER, to: "cooler" },
  { pattern: LIGHT_CHAT_SATELLITE_ROOM_LIGHT, to: "set the room light" },
  { pattern: LIGHT_CHAT_SATELLITE_ROOM_LAMP, to: "set the room lamp" },
  { pattern: LIGHT_CHAT_SET_LITE, to: "set light" },
  { pattern: LIGHT_CHAT_SAT_LIGHT, to: "set light" },
  { pattern: LIGHT_CHAT_SATELLITE, to: "set light" },
];

function escapeHtmlForUserSpeech(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeRegExpForUserSpeech(text) {
  return String(text || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function applyLightChatFixRules(text) {
  let normalized = text;
  const corrections = [];
  for (const rule of LIGHT_CHAT_FIX_RULES) {
    const flags = rule.pattern.flags.includes("g") ? rule.pattern.flags : `${rule.pattern.flags}g`;
    const pattern = new RegExp(rule.pattern.source, flags);
    normalized = normalized.replace(pattern, (match, ...groups) => {
      let to = rule.to;
      for (let index = 0; index < groups.length; index += 1) {
        const group = groups[index];
        if (group === undefined) {
          continue;
        }
        to = to.replace(new RegExp(`\\$${index + 1}`, "g"), group);
      }
      corrections.push({ from: match, to });
      return to;
    });
  }
  return { normalized, corrections };
}

function normalizeLightChatTranscriptDetailed(transcript) {
  const cleaned = String(transcript || "").replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return { normalized: cleaned, corrections: [] };
  }
  if (!looksLikeHomeLightChatCommand(cleaned)) {
    return { normalized: cleaned, corrections: [] };
  }
  return applyLightChatFixRules(cleaned.toLowerCase());
}

function normalizeLightChatTranscript(transcript) {
  return normalizeLightChatTranscriptDetailed(transcript).normalized;
}

function buildUserSpeechCorrectionHtml(normalized, corrections) {
  const text = String(normalized || "").trim();
  if (!text || !corrections.length) {
    return null;
  }
  let html = escapeHtmlForUserSpeech(text);
  const marked = new Set();
  for (const fix of corrections) {
    const heard = escapeHtmlForUserSpeech(fix.from);
    const replacement = String(fix.to || "").trim();
    if (!replacement) {
      continue;
    }
    const words = replacement.split(/\s+/).filter(Boolean);
    for (const word of words) {
      const key = word.toLowerCase();
      if (marked.has(key)) {
        continue;
      }
      const re = new RegExp(`\\b(${escapeRegExpForUserSpeech(word)})\\b`, "i");
      if (!re.test(html)) {
        continue;
      }
      html = html.replace(
        re,
        `<span class="user-speech-fix" title="Heard: ${heard}">$1</span>`,
      );
      marked.add(key);
    }
  }
  return html.includes("user-speech-fix") ? html : null;
}

function collapseTranscriptForCompare(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function resolveVisibleLightTranscript(raw, normalized) {
  return resolveUserLightSpeechDisplay(raw, normalized, []).text;
}

function resolveUserLightSpeechDisplay(raw, normalized, corrections = []) {
  const rawCmp = collapseTranscriptForCompare(raw);
  const normCmp = collapseTranscriptForCompare(normalized);
  if (!rawCmp) {
    const text = String(normalized || "").trim();
    return { text, html: buildUserSpeechCorrectionHtml(text, corrections) };
  }
  if (normCmp && normCmp !== rawCmp) {
    const text = String(normalized || "").trim();
    return { text, html: buildUserSpeechCorrectionHtml(text, corrections) };
  }
  const text = String(raw || "").trim();
  return { text, html: null };
}

function beginLightTargetFollowUp() {
  localLightTargetPromptActive = true;
}

function clearLightTargetFollowUp() {
  localLightTargetPromptActive = false;
}

function getStoredRoomLightBrightness() {
  try {
    const raw = window.localStorage.getItem(ROOM_LIGHT_BRIGHTNESS_STORAGE_KEY);
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return clampRoomLightPercent(parsed, ROOM_LIGHT_BRIGHTNESS_DEFAULT);
    }
  } catch (_error) {
    // Ignore storage failures.
  }
  return ROOM_LIGHT_BRIGHTNESS_DEFAULT;
}

function getStoredRoomLightWarmth() {
  try {
    const raw = window.localStorage.getItem(ROOM_LIGHT_WARMTH_STORAGE_KEY);
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return clampRoomLightPercent(parsed, ROOM_LIGHT_WARMTH_DEFAULT);
    }
  } catch (_error) {
    // Ignore storage failures.
  }
  return ROOM_LIGHT_WARMTH_DEFAULT;
}

function storeRoomLightBrightness(percent) {
  try {
    window.localStorage.setItem(ROOM_LIGHT_BRIGHTNESS_STORAGE_KEY, String(percent));
  } catch (_error) {
    // Ignore storage failures.
  }
}

function storeRoomLightWarmth(percent) {
  try {
    window.localStorage.setItem(ROOM_LIGHT_WARMTH_STORAGE_KEY, String(percent));
  } catch (_error) {
    // Ignore storage failures.
  }
}

function isRoomLightToolId(toolId) {
  const normalized = String(toolId || "").trim().toLowerCase();
  return normalized && ROOM_LIGHT_TOOL_IDS.has(normalized);
}

function isRoomLightToolCommand(command) {
  return isRoomLightToolId(command?.id);
}

function roomLightCanonicalMessage(toolId) {
  const normalized = String(toolId || "").trim().toLowerCase();
  return ROOM_LIGHT_CANONICAL_MESSAGES[normalized] || null;
}

function isRoomLightCommandBusyBlocked() {
  return Boolean(requestInFlight || reconnectInProgress);
}

function resolveRoomLightToolCommand(command) {
  const id = String(command?.id || command?.name || "").trim().toLowerCase();
  if (!isRoomLightToolId(id)) {
    return command;
  }
  let resolved = command && typeof command === "object" ? { ...command } : { id };
  if (typeof findToolCommandById === "function") {
    const fromRegistry = findToolCommandById(id);
    if (fromRegistry && typeof fromRegistry === "object") {
      resolved = { ...fromRegistry, ...resolved, id };
    }
  }
  resolved.id = id;
  const canonicalMessage = roomLightCanonicalMessage(id);
  if (canonicalMessage) {
    resolved.message = canonicalMessage;
  }
  return resolved;
}

function getCurrentRoomLightSliderValues() {
  const brightnessInput = document.querySelector(".room-light-brightness-input");
  const warmthInput = document.querySelector(".room-light-warmth-input");
  const brightness = clampRoomLightPercent(
    brightnessInput ? brightnessInput.value : getStoredRoomLightBrightness(),
    getStoredRoomLightBrightness(),
  );
  const warmth = clampRoomLightPercent(
    warmthInput ? warmthInput.value : getStoredRoomLightWarmth(),
    getStoredRoomLightWarmth(),
  );
  return { brightness, warmth };
}

function buildRoomLightCommandArguments(commandHint, options = {}) {
  const toolId = String(commandHint?.id || "").trim().toLowerCase();
  if (!isRoomLightToolId(toolId)) {
    return null;
  }
  if (toolId === "set_room_light") {
    const fromOptions = options.roomLightArguments;
    if (fromOptions && typeof fromOptions === "object") {
      return {
        light_id:
          String(fromOptions.light_id || "").trim() || ROOM_LIGHT_DEFAULT_LIGHT_ID,
        brightness: clampRoomLightPercent(
          fromOptions.brightness,
          getStoredRoomLightBrightness(),
        ),
        warmth: clampRoomLightPercent(fromOptions.warmth, getStoredRoomLightWarmth()),
      };
    }
    const current = getCurrentRoomLightSliderValues();
    return {
      light_id: ROOM_LIGHT_DEFAULT_LIGHT_ID,
      brightness: current.brightness,
      warmth: current.warmth,
    };
  }
  return {};
}

function usesRoomLightCommandEnvelope(toolId) {
  return String(toolId || "").trim().toLowerCase() === "set_room_light";
}

function appendRoomLightFastPathToChatBody(body, source, commandHint, options = {}) {
  if (source !== "command" || !body || typeof body !== "object") {
    return false;
  }
  const toolId = String(commandHint?.id || "").trim().toLowerCase();
  if (!isRoomLightToolId(toolId)) {
    return false;
  }
  const canonicalMessage = roomLightCanonicalMessage(toolId);
  if (canonicalMessage) {
    body.message = canonicalMessage;
  }
  if (!usesRoomLightCommandEnvelope(toolId)) {
    return false;
  }
  const argumentsPayload = buildRoomLightCommandArguments(commandHint, options);
  body.source = "command";
  body.tool_id = toolId;
  body.arguments = argumentsPayload ?? {};
  return true;
}

function roomLightBrightnessDisplayMessage(percent) {
  return `Set the room light to ${percent}% brightness`;
}

function roomLightWarmthDisplayMessage(percent) {
  return `Set the room light to ${percent}% warmth`;
}

function formatRoomLightPercentLabel(percent) {
  return `${Math.round(percent)}%`;
}

function setRoomLightControlsDisabled(disabled) {
  for (const input of document.querySelectorAll(
    ".room-light-brightness-input, .room-light-warmth-input",
  )) {
    input.disabled = disabled;
  }
}

function updateRoomLightSliderValueDisplay(input, valueEl) {
  if (!valueEl || !input) {
    return;
  }
  valueEl.textContent = formatRoomLightPercentLabel(Number(input.value));
}

function normalizeRoomLightChatPayload(payload) {
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const patch = {};
  if (payload.brightness !== undefined && payload.brightness !== null) {
    patch.brightness = payload.brightness;
  }
  if (payload.warmth !== undefined && payload.warmth !== null) {
    patch.warmth = payload.warmth;
  }
  return Object.keys(patch).length ? patch : null;
}

function parseRoomLightStateFromAnswer(content) {
  const text = String(content || "").toLowerCase();
  const patch = {};
  const brightnessMatch = text.match(/\bbrightness\s+(\d{1,3})\s*%/);
  if (brightnessMatch) {
    patch.brightness = Number(brightnessMatch[1]);
  }
  const warmthMatch = text.match(/\bwarmth\s+(\d{1,3})\s*%/);
  if (warmthMatch) {
    patch.warmth = Number(warmthMatch[1]);
  }
  return Object.keys(patch).length ? patch : null;
}

function applyRoomLightSliderState(patch = {}) {
  if (!patch || typeof patch !== "object") {
    return false;
  }
  let changed = false;

  if (patch.brightness !== undefined && patch.brightness !== null) {
    const next = clampRoomLightPercent(patch.brightness, getStoredRoomLightBrightness());
    storeRoomLightBrightness(next);
    const brightnessInput = document.querySelector(".room-light-brightness-input");
    if (brightnessInput) {
      brightnessInput.value = String(next);
      const valueEl = brightnessInput
        .closest(".room-light-brightness")
        ?.querySelector(".room-light-brightness-value");
      updateRoomLightSliderValueDisplay(brightnessInput, valueEl);
    }
    changed = true;
  }

  if (patch.warmth !== undefined && patch.warmth !== null) {
    const next = clampRoomLightPercent(patch.warmth, getStoredRoomLightWarmth());
    storeRoomLightWarmth(next);
    const warmthInput = document.querySelector(".room-light-warmth-input");
    if (warmthInput) {
      warmthInput.value = String(next);
      const valueEl = warmthInput
        .closest(".room-light-warmth")
        ?.querySelector(".room-light-warmth-value");
      updateRoomLightSliderValueDisplay(warmthInput, valueEl);
    }
    changed = true;
  }

  return changed;
}

function syncRoomLightFromChatPayload(payload, answerText) {
  const fromPayload = normalizeRoomLightChatPayload(payload);
  if (fromPayload && applyRoomLightSliderState(fromPayload)) {
    return true;
  }
  const fromAnswer = parseRoomLightStateFromAnswer(answerText);
  if (fromAnswer && applyRoomLightSliderState(fromAnswer)) {
    return true;
  }
  return false;
}

async function applyRoomLightSettings({ brightness, warmth, displayMessage } = {}) {
  if (isRoomLightCommandBusyBlocked()) {
    if (replyStatus) {
      replyStatus.textContent = "I'm still working. Wait for the current task to finish.";
    }
    return;
  }
  const current = getCurrentRoomLightSliderValues();
  const nextBrightness =
    brightness !== undefined
      ? clampRoomLightPercent(brightness, current.brightness)
      : current.brightness;
  const nextWarmth =
    warmth !== undefined ? clampRoomLightPercent(warmth, current.warmth) : current.warmth;
  storeRoomLightBrightness(nextBrightness);
  storeRoomLightWarmth(nextWarmth);
  const resolvedDisplay =
    String(displayMessage || "").trim() ||
    roomLightBrightnessDisplayMessage(nextBrightness);
  const commandHint = resolveRoomLightToolCommand({
    id: "set_room_light",
    label: "Room light",
    category: "Home",
    message: ROOM_LIGHT_SET_MESSAGE,
  });
  await submitMessage(ROOM_LIGHT_SET_MESSAGE, "command", commandHint, {
    displayMessage: resolvedDisplay,
    roomLightArguments: { brightness: nextBrightness, warmth: nextWarmth },
  });
}

function createRoomLightSliderRow({
  panelClass,
  inputClass,
  valueClass,
  labelText,
  ariaLabel,
  initialValue,
  lowIconSvg,
  highIconSvg,
  onChange,
}) {
  const panel = document.createElement("div");
  panel.className = `${panelClass} voice-app-volume-panel`;

  const head = document.createElement("div");
  head.className = "voice-app-volume-panel__head";

  const label = document.createElement("span");
  label.className = "voice-app-volume-panel__label";
  label.textContent = labelText;

  const value = document.createElement("span");
  value.className = `voice-app-volume-panel__value ${valueClass}`;
  value.textContent = formatRoomLightPercentLabel(initialValue);

  head.append(label, value);

  const track = document.createElement("div");
  track.className = "voice-app-volume-panel__track";

  const lowIcon = document.createElement("span");
  lowIcon.className = "commands-volume-icon";
  lowIcon.setAttribute("aria-hidden", "true");
  lowIcon.innerHTML = lowIconSvg;

  const input = document.createElement("input");
  input.type = "range";
  input.min = "0";
  input.max = "100";
  input.step = "1";
  input.value = String(initialValue);
  input.className = `voice-volume voice-app-volume ${inputClass}`;
  input.setAttribute("aria-label", ariaLabel);

  const highIcon = document.createElement("span");
  highIcon.className = "commands-volume-icon commands-volume-icon--loud";
  highIcon.setAttribute("aria-hidden", "true");
  highIcon.innerHTML = highIconSvg;

  track.append(lowIcon, input, highIcon);
  panel.append(head, track);

  input.addEventListener("input", () => {
    updateRoomLightSliderValueDisplay(input, value);
  });
  input.addEventListener("change", () => {
    void onChange(Number(input.value));
  });

  const locked =
    typeof getDisplayState === "function" ? getDisplayState() === "working" : false;
  input.disabled = locked || Boolean(reconnectInProgress);

  return panel;
}

function createRoomLightBrightnessPanel() {
  const root = document.createElement("div");
  root.className = "room-light-controls";
  root.dataset.roomLightControls = "true";

  const brightnessPanel = createRoomLightSliderRow({
    panelClass: "room-light-brightness",
    inputClass: "room-light-brightness-input",
    valueClass: "room-light-brightness-value",
    labelText: "Brightness",
    ariaLabel: "Room light brightness",
    initialValue: getStoredRoomLightBrightness(),
    lowIconSvg: ROOM_LIGHT_DIM_ICON_SVG,
    highIconSvg: ROOM_LIGHT_BRIGHT_ICON_SVG,
    onChange: (percent) =>
      applyRoomLightSettings({
        brightness: percent,
        displayMessage: roomLightBrightnessDisplayMessage(percent),
      }),
  });

  const warmthPanel = createRoomLightSliderRow({
    panelClass: "room-light-warmth",
    inputClass: "room-light-warmth-input",
    valueClass: "room-light-warmth-value",
    labelText: "Warmth",
    ariaLabel: "Room light warmth",
    initialValue: getStoredRoomLightWarmth(),
    lowIconSvg: ROOM_LIGHT_COOL_ICON_SVG,
    highIconSvg: ROOM_LIGHT_WARM_ICON_SVG,
    onChange: (percent) =>
      applyRoomLightSettings({
        warmth: percent,
        displayMessage: roomLightWarmthDisplayMessage(percent),
      }),
  });

  root.append(brightnessPanel, warmthPanel);
  return root;
}