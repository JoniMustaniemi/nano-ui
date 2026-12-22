const ROOM_LIGHT_BRIGHTNESS_STORAGE_KEY = "nano.roomLightBrightness";
const ROOM_LIGHT_WARMTH_STORAGE_KEY = "nano.roomLightWarmth";
const ROOM_LIGHT_BRIGHTNESS_DEFAULT = 50;
const ROOM_LIGHT_WARMTH_DEFAULT = 50;
const ROOM_LIGHT_SET_MESSAGE = "Set the room light";
/** Default fixture id; matches nano-core light_catalog single-room fixture today. */
const ROOM_LIGHT_DEFAULT_LIGHT_ID = "room";

const LIGHT_CHAT_HOME_COMMAND_HINT =
  /\b(?:brightness|warmth|dim|dimmer|brighter|brighten|increase|raise|adjust|cooler|coolness|warmer|cool|warm|tone|worm|worth|walmarts?|warmmer|wormer|warners?|watermels?|farmers?|formers?|burma|baltimore|larimer|coalers?|coulers?|on|off|percent|lighting|light|lamp|room|ceiling|\d{1,3})\b/i;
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
const LIGHT_CHAT_LEVEL_TAIL_SOURCE =
  "(?:\\s+(?:warmer|cooler|cool|warm|bright(?:er)?|dim(?:mer)?|darker|brighten))+";
const LIGHT_CHAT_SATELLITE_ROOM_LIGHT = new RegExp(
  `\\bsatellite\\s+(?:the\\s+)?(?:room\\s+)?(?:ceiling\\s+)?light\\b(${LIGHT_CHAT_LEVEL_TAIL_SOURCE})?`,
  "gi",
);
const LIGHT_CHAT_SATELLITE_ROOM_LAMP = new RegExp(
  `\\bsatellite\\s+(?:the\\s+)?(?:room\\s+)?(?:ceiling\\s+)?lamp\\b(${LIGHT_CHAT_LEVEL_TAIL_SOURCE})?`,
  "gi",
);
const LIGHT_CHAT_SET_LITE = /\bset\s+lite\b/gi;
const LIGHT_CHAT_SAT_LIGHT = /\bsat\s+light\b/gi;
const LIGHT_CHAT_SATELLITE =
  /\bsatellite\b(?!\s+(?:the\s+)?(?:room\s+)?(?:ceiling\s+)?(?:light|lamp)\b)/gi;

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
  if (
    /\b(?:change|alter|adjust|fix|modify|tweak|update)\s+(?:the\s+)?(?:room\s+)?(?:ceiling\s+)?(?:lighting|lights?|lamps?)\b/.test(
      lowered,
    )
  ) {
    return true;
  }
  if (
    /\b(?:talk|chat|discuss|speak|think)\s+about\s+(?:the\s+)?(?:room\s+)?(?:ceiling\s+)?(?:lighting|lights?|lamps?)\b/.test(
      lowered,
    )
  ) {
    return true;
  }
  if (
    /\b(?:let'?s|lets|can we|could we)\s+(?:(?:talk|chat|discuss|speak|think)\s+about|adjust|change|alter)\s+(?:the\s+)?(?:room\s+)?(?:ceiling\s+)?(?:lighting|lights?|lamps?)\b/.test(
      lowered,
    )
  ) {
    return true;
  }
  return false;
}

function mentionsLightWord(message) {
  const lowered = String(message || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  if (/\bstatus\s+lights?\b/.test(lowered)) {
    return false;
  }
  return /\b(?:lights?|lamps?|lighting)\b/.test(lowered);
}

function mentionsConversationalLightIntent(message) {
  const lowered = String(message || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  if (!mentionsLightWord(message)) {
    return false;
  }
  if (
    /\b(?:talk|chat|discuss|speak|think)\s+about\s+(?:the\s+)?(?:room\s+)?(?:ceiling\s+)?(?:lighting|lights?|lamps?)\b/.test(
      lowered,
    )
  ) {
    return true;
  }
  if (
    /\b(?:change|alter|adjust|fix|modify|tweak|update)\s+(?:the\s+)?(?:room\s+)?(?:ceiling\s+)?(?:lighting|lights?|lamps?)\b/.test(
      lowered,
    )
  ) {
    return true;
  }
  if (
    /\b(?:let'?s|lets|can we|could we)\s+(?:(?:talk|chat|discuss|speak|think)\s+about|adjust|change|alter)\s+(?:the\s+)?(?:room\s+)?(?:ceiling\s+)?(?:lighting|lights?|lamps?)\b/.test(
      lowered,
    )
  ) {
    return true;
  }
  return false;
}

function isActionableRoomLightRequest(message) {
  const text = parseRoomLightLevelTranscript(message);
  if (!text) {
    return false;
  }
  if (isTurnRoomLightOffUtterance(text, { followUp: false })) {
    return true;
  }
  if (isTurnRoomLightOnUtterance(text, { followUp: false })) {
    return true;
  }
  return parseRoomLightLevelArgs(text, { followUp: false }) !== null;
}

function needsLocalLightIntentClarification(message) {
  const text = parseRoomLightLevelTranscript(message);
  if (!mentionsLightWord(text)) {
    return false;
  }
  if (isActionableRoomLightRequest(text)) {
    return false;
  }
  if (/\b(?:tell|write|read)\s+(?:me\s+)?(?:a\s+)?story\b/.test(text)) {
    return false;
  }
  if (mentionsConversationalLightIntent(text)) {
    return true;
  }
  return true;
}

function resolveInitialRoomLightCommand(transcript) {
  return parseRoomLightFollowUpCommand(transcript, "light_level");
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
  { pattern: LIGHT_CHAT_SATELLITE_ROOM_LIGHT, to: "set the room light$1" },
  { pattern: LIGHT_CHAT_SATELLITE_ROOM_LAMP, to: "set the room lamp$1" },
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

function roomLightPhraseHasLevelAdjective(text) {
  return /\b(?:warmer|cooler|cool|warm|bright(?:er)?|dim(?:mer)?|darker|brighten)\b/i.test(
    String(text || ""),
  );
}

function resolveRoomLightSettingsSubmitMessage(spokenText) {
  const spoken = String(spokenText || "").replace(/\s+/g, " ").trim();
  if (spoken && roomLightPhraseHasLevelAdjective(spoken)) {
    return spoken;
  }
  return ROOM_LIGHT_SET_MESSAGE;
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

const ROOM_LIGHT_LEVEL_REPROMPT =
  "Tell me how to adjust the light: brightness, warmth, warmer, cooler, or say turn the light off.";

function beginRoomLightFollowUp(kind, promptText = "", options = {}) {
  const normalizedKind = kind === "light_target" ? "light_target" : "light_level";
  const preserveInvalidCount = Boolean(options.preserveInvalidCount);
  roomLightFollowUpKind = normalizedKind;
  roomLightFollowUpPrompt = String(promptText || "").trim();
  if (!preserveInvalidCount) {
    roomLightFollowUpInvalidCount = 0;
  }
  localLightTargetPromptActive = normalizedKind === "light_target";
  localLightLevelPromptActive = normalizedKind === "light_level";
  if (typeof refreshPostWakeVoiceSubmitEligibility === "function") {
    refreshPostWakeVoiceSubmitEligibility();
  }
}

function beginLightTargetFollowUp(promptText = "") {
  beginRoomLightFollowUp("light_target", promptText);
}

function beginLightLevelFollowUp(promptText = "") {
  beginRoomLightFollowUp("light_level", promptText);
}

function setRoomLightLevelFallbackChromeActive(active) {
  document.body.classList.toggle("light-level-fallback-active", Boolean(active));
}

function clearRoomLightFollowUp() {
  roomLightFollowUpKind = null;
  roomLightFollowUpPrompt = "";
  roomLightFollowUpInvalidCount = 0;
  roomLightFallbackButtonsActive = false;
  roomLightFallbackSubmitLocked = false;
  pendingLightFollowUpFromChat = null;
  localLightTargetPromptActive = false;
  localLightLevelPromptActive = false;
  setRoomLightLevelFallbackChromeActive(false);
  if (typeof syncInputActions === "function") {
    syncInputActions();
  }
}

function findLightLevelFallbackAction(button) {
  if (!Array.isArray(LIGHT_LEVEL_FALLBACK_ACTIONS)) {
    return null;
  }
  const actionId = String(button?.dataset?.fallbackActionId || "").trim();
  if (actionId) {
    const byId = LIGHT_LEVEL_FALLBACK_ACTIONS.find((entry) => entry.id === actionId);
    if (byId) {
      return byId;
    }
  }
  const message = String(
    button?.dataset?.toolMessage || button?.dataset?.inputValue || "",
  ).trim();
  if (!message) {
    return null;
  }
  return (
    LIGHT_LEVEL_FALLBACK_ACTIONS.find(
      (entry) => entry.message === message || entry.value === message,
    ) || null
  );
}

function buildLightLevelFallbackChatBody(body, message) {
  if (!body || typeof body !== "object" || !Array.isArray(LIGHT_LEVEL_FALLBACK_ACTIONS)) {
    return false;
  }
  const normalized = String(message || "").trim();
  const action = LIGHT_LEVEL_FALLBACK_ACTIONS.find((entry) => entry.message === normalized);
  if (!action) {
    return false;
  }
  body.message = action.message;
  body.mode = "agent";
  body.source = "command";
  body.tool_id = action.toolId;
  body.arguments = { ...(action.arguments || {}) };
  return true;
}

async function submitRoomLightLevelFallbackFromButton(button) {
  if (!roomLightFallbackButtonsActive || roomLightFallbackSubmitLocked) {
    return;
  }
  const action = findLightLevelFallbackAction(button);
  if (!action?.message || !action?.toolId || typeof submitMessage !== "function") {
    return;
  }
  const toolMessage = String(action.message).trim();
  if (isBusy()) {
    replyStatus.textContent = "I'm still working. Wait for the current task to finish.";
    return;
  }
  if (requestInFlight) {
    return;
  }

  roomLightFallbackSubmitLocked = true;
  roomLightFallbackButtonsActive = false;
  setRoomLightLevelFallbackChromeActive(false);
  waitingForFollowUp = false;
  waitingForVoiceAnswer = false;
  currentAnswerPendingKind = null;
  currentInputKind = null;
  pendingLightFollowUpFromChat = null;
  if (typeof syncInputActions === "function") {
    syncInputActions();
  }

  try {
    if (messageBox) {
      messageBox.value = toolMessage;
    }
    await submitMessage(toolMessage, "command", null, {
      skipRoomLightFollowUpGate: true,
      skipLocalLightIntentGate: true,
      finalizeLightLevelFallback: true,
      lightLevelFallback: true,
    });
    if (messageBox) {
      messageBox.value = "";
    }
    roomLightFollowUpKind = null;
    roomLightFollowUpPrompt = "";
    roomLightFollowUpInvalidCount = 0;
    localLightTargetPromptActive = false;
    localLightLevelPromptActive = false;
  } finally {
    roomLightFallbackSubmitLocked = false;
  }
}

function buildRoomLightThirdAttemptSpeechLine(sourceText) {
  const raw = String(sourceText || "").trim();
  const fallbackSnark =
    typeof LIGHT_LEVEL_THIRD_ATTEMPT_SNARK === "string"
      ? LIGHT_LEVEL_THIRD_ATTEMPT_SNARK
      : "This is take three, so I'll show you the buttons since we're clearly not vibing on words.";
  if (!raw) {
    return fallbackSnark;
  }
  const prompt =
    typeof LIGHT_LEVEL_FALLBACK_PROMPT === "string"
      ? LIGHT_LEVEL_FALLBACK_PROMPT
      : "Pick a command below, or say brightness, warmth, warmer, cooler, or turn the light off.";
  if (raw.includes(prompt)) {
    const stripped = raw.replace(prompt, "").trim();
    return stripped || fallbackSnark;
  }
  const pickIdx = raw.toLowerCase().indexOf("pick a command below");
  if (pickIdx >= 0) {
    const stripped = raw.slice(0, pickIdx).trim();
    return stripped || fallbackSnark;
  }
  return raw;
}

function buildRoomLightThirdAttemptPrompt() {
  const snark = buildRoomLightThirdAttemptSpeechLine();
  const tail =
    typeof LIGHT_LEVEL_FALLBACK_PROMPT === "string"
      ? LIGHT_LEVEL_FALLBACK_PROMPT
      : "Pick a command below, or say brightness, warmth, warmer, cooler, or turn the light off.";
  return `${snark} ${tail}`;
}

function showRoomLightLevelFallbackButtons(promptText) {
  const prompt = String(promptText || "").trim() || buildRoomLightThirdAttemptPrompt();
  if (typeof clearAnswerOutput === "function") {
    clearAnswerOutput();
  }
  roomLightFallbackButtonsActive = true;
  roomLightFallbackSubmitLocked = false;
  setRoomLightLevelFallbackChromeActive(true);
  currentAnswerPendingKind = "light_level";
  currentInputKind = "light_level";
  beginRoomLightFollowUp("light_level", prompt, { preserveInvalidCount: true });
  if (typeof syncInputActions === "function") {
    syncInputActions();
  }
  if (typeof renderState === "function") {
    renderState();
  }
}

function stashLightFollowUpFromChat(payload) {
  const actions = payload?.light_follow_up_actions;
  if (!Array.isArray(actions) || !actions.length) {
    pendingLightFollowUpFromChat = null;
    return false;
  }
  pendingLightFollowUpFromChat = payload;
  return true;
}

function revealPendingLightFollowUpButtons() {
  if (!pendingLightFollowUpFromChat) {
    return false;
  }
  const payload = pendingLightFollowUpFromChat;
  pendingLightFollowUpFromChat = null;
  return applyLightFollowUpActionsFromChat(payload);
}

function applyLightFollowUpActionsFromChat(payload) {
  const actions = payload?.light_follow_up_actions;
  if (!Array.isArray(actions) || !actions.length) {
    return false;
  }
  showRoomLightLevelFallbackButtons(payload?.content || buildRoomLightThirdAttemptPrompt());
  return true;
}

async function executeRoomLightFallbackButton(button) {
  const toolId = String(button?.dataset?.toolId || "").trim();
  let args = {};
  try {
    args = JSON.parse(button?.dataset?.toolArgs || "{}");
  } catch {
    args = {};
  }
  const displayMessage = String(button?.dataset?.toolMessage || "").trim();
  if (!toolId) {
    return;
  }
  clearRoomLightFollowUp();
  if (toolId === "turn_room_light_on" || toolId === "turn_room_light_off") {
    const fromRegistry =
      typeof findToolCommandById === "function" ? findToolCommandById(toolId) : null;
    const hint =
      typeof resolveRoomLightToolCommand === "function"
        ? resolveRoomLightToolCommand(fromRegistry || { id: toolId })
        : fromRegistry || {
            id: toolId,
            message:
              toolId === "turn_room_light_off" ? "Turn off the room light" : "Turn on the room light",
          };
    await submitMessage(hint.message, "command", hint, { skipRoomLightFollowUpGate: true });
    return;
  }
  if (toolId === "set_room_light") {
    await applyRoomLightSettings({
      brightness: args.brightness,
      warmth: args.warmth,
      displayMessage: displayMessage || undefined,
    });
  }
}

function clearLightTargetFollowUp() {
  clearRoomLightFollowUp();
}

function isRoomLightFollowUpActive() {
  const pendingLightKind =
    currentAnswerPendingKind === "light_target" ||
    currentAnswerPendingKind === "light_level" ||
    currentInputKind === "light_target" ||
    currentInputKind === "light_level";
  const waitingForLightAnswer =
    (waitingForFollowUp || waitingForVoiceAnswer) && pendingLightKind;
  return Boolean(
    roomLightFollowUpKind ||
      localLightTargetPromptActive ||
      localLightLevelPromptActive ||
      pendingLightKind ||
      waitingForLightAnswer,
  );
}

function getRoomLightFollowUpKind() {
  if (roomLightFollowUpKind) {
    return roomLightFollowUpKind;
  }
  if (localLightTargetPromptActive || currentInputKind === "light_target") {
    return "light_target";
  }
  if (localLightLevelPromptActive || currentInputKind === "light_level") {
    return "light_level";
  }
  return currentAnswerPendingKind === "light_target"
    ? "light_target"
    : currentAnswerPendingKind === "light_level"
      ? "light_level"
      : null;
}

function roomLightFollowUpRepromptText(kind) {
  const stored = String(roomLightFollowUpPrompt || "").trim();
  if (stored) {
    return stored;
  }
  if (kind === "light_target") {
    return "Which light did you mean?";
  }
  return ROOM_LIGHT_LEVEL_REPROMPT;
}

function isTurnRoomLightOffUtterance(text, { followUp = false } = {}) {
  const lowered = String(text || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  if (
    /\b(?:turn|switch|shut)\s+(?:them|it|that|the\s+lights?)?\s*off\b/.test(lowered) ||
    /\b(?:turn|switch)\s+off\b/.test(lowered) ||
    /\bkill\s+(?:the\s+)?lights?\b/.test(lowered) ||
    /\blights?\s+off\b/.test(lowered) ||
    (followUp && /^\s*off\s*\.?$/.test(lowered))
  ) {
    return true;
  }
  return /\bturn\s+off\s+(?:the\s+)?(?:room\s+)?(?:ceiling\s+)?lights?\b/.test(lowered);
}

function isTurnRoomLightOnUtterance(text, { followUp = false } = {}) {
  const lowered = String(text || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  if (
    /\b(?:turn|switch)\s+(?:them|it|that|the\s+lights?)?\s*on\b/.test(lowered) ||
    /\b(?:turn|switch)\s+on\b/.test(lowered) ||
    /\blights?\s+on\b/.test(lowered) ||
    (followUp && /^\s*on\s*\.?$/.test(lowered))
  ) {
    return true;
  }
  return /\bturn\s+on\s+(?:the\s+)?(?:room\s+)?(?:ceiling\s+)?lights?\b/.test(lowered);
}

function parseRoomLightLevelTranscript(transcript, { followUp = false } = {}) {
  const cleaned = String(transcript || "").replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return "";
  }
  if (followUp) {
    return applyLightChatFixRules(cleaned.toLowerCase()).normalized;
  }
  if (typeof normalizeLightChatTranscript === "function") {
    return normalizeLightChatTranscript(transcript);
  }
  return cleaned.toLowerCase();
}

function parseRoomLightLevelArgs(transcript, options = {}) {
  const normalized = parseRoomLightLevelTranscript(transcript, options);
  const lowered = String(normalized || "")
    .replace(/\s+/g, " ")
    .trim();
  if (!lowered) {
    return null;
  }
  const args = {};

  const directional = lowered.match(/\b(?:warm(?:er)?|cool(?:er)?)\s*(?:,|to|at|by)?\s*(\d{1,3})\s*%?/);
  if (directional) {
    args.warmth = clampRoomLightPercent(Number(directional[1]), ROOM_LIGHT_WARMTH_DEFAULT);
  }

  if (args.warmth === undefined) {
    const warmthPatterns = [
      /\bwarmth\s+(?:to\s+)?(\d{1,3})\s*%?/,
      /\b(?:the\s+)?warm(?:th)?\s+to\s+(\d{1,3})\s*%?/,
      /\b(\d{1,3})\s*%\s*warmth\b/,
      /\bwarm(?:er)?\s+(?:to\s+)?(\d{1,3})\s*%?/,
      /\bcool(?:er)?\s+(?:to\s+)?(\d{1,3})\s*%?/,
      /\b(?:warm|cool)\s+(\d{1,3})\s*%?/,
      /\b(\d{1,3})\s*%\s*(?:warm|cool)\b/,
    ];
    for (const pattern of warmthPatterns) {
      const match = lowered.match(pattern);
      if (match) {
        args.warmth = clampRoomLightPercent(Number(match[1]), ROOM_LIGHT_WARMTH_DEFAULT);
        break;
      }
    }
  }

  const brightnessPatterns = [
    /\b(\d{1,3})\s*%\s*brightness\b/,
    /\bbrightness\s+(?:to\s+)?(\d{1,3})\s*%?/,
    /\bset\s+(?:the\s+)?brightness\s+to\s+(\d{1,3})\s*%?/,
    /\bset\s+brightness\s+to\s+(\d{1,3})\s*%?/,
    /\b(?:light|lamp)s?\s+to\s+(\d{1,3})\s*%/,
    /\blights?\s+to\s+(\d{1,3})\s*%/,
    /\bset\s+(?:the\s+)?(?:room\s+)?(?:ceiling\s+)?lights?\s+to\s+(\d{1,3})\s*%/,
  ];
  for (const pattern of brightnessPatterns) {
    const match = lowered.match(pattern);
    if (match) {
      args.brightness = clampRoomLightPercent(Number(match[1]), ROOM_LIGHT_BRIGHTNESS_DEFAULT);
      break;
    }
  }

  if (args.brightness === undefined && /\bdim\s+(?:the\s+)?(?:(?:room|ceiling)\s+)?lights?\b/.test(lowered)) {
    args.brightness = 25;
  }
  if (options.followUp && args.brightness === undefined) {
    if (
      /\b(?:dim|dimmer)\s+(?:them|it|that)?\b/.test(lowered) ||
      /^\s*(?:dim|dimmer)\s*\.?$/.test(lowered)
    ) {
      args.brightness = 25;
    } else if (
      /\bmake\s+it\s+(?:dimmer|darker)\b/.test(lowered) ||
      /\bturn\s+(?:them|it)\s+down\b/.test(lowered) ||
      /\blower\b/.test(lowered)
    ) {
      args.brightness = 25;
    } else if (
      /\b(?:make\s+it\s+)?brighter\b/.test(lowered) ||
      /\bbrighten\b/.test(lowered) ||
      /\bturn\s+(?:them|it)\s+up\b/.test(lowered) ||
      /^\s*brighter\s*\.?$/.test(lowered)
    ) {
      args.brightness = clampRoomLightPercent(
        getStoredRoomLightBrightness() + 25,
        getStoredRoomLightBrightness(),
      );
    }
  }
  if (args.brightness === undefined && /\b(?:increase|raise|brighten)\s+(?:the\s+)?brightness\b/.test(lowered)) {
    args.brightness = clampRoomLightPercent(
      getStoredRoomLightBrightness() + 25,
      getStoredRoomLightBrightness(),
    );
  }

  if (args.warmth === undefined) {
    if (
      /\b(?:set|make|turn|adjust)?\s*(?:the\s+)?(?:room\s+)?(?:ceiling\s+)?lights?\s+(?:to\s+)?(?:a\s+)?(?:more\s+)?(?:warmer|warm(?:er)?)\b/.test(
        lowered,
      ) ||
      /\b(?:set|make|turn|adjust)\s+(?:the\s+)?lights?\s+(?:to\s+)?warmer?\b/.test(lowered) ||
      /\bset\s+(?:the\s+)?light\s+(?:to\s+)?(?:a\s+)?(?:more\s+)?warmer?\b/.test(lowered) ||
      /\b(?:warm|warmer)\s+(?:the\s+)?(?:(?:room|ceiling)\s+)?(?:light|lamp)s?\b/.test(lowered) ||
      /^\s*(?:make it\s+)?warmer\s*\.?$/.test(lowered) ||
      (options.followUp &&
        (/\bmake\s+it\s+(?:warmer|warm)\b/.test(lowered) || /^\s*(?:warmer|warm)\s*\.?$/.test(lowered)))
    ) {
      args.warmth = 100;
    } else if (
      /\b(?:set|make|turn|adjust)?\s*(?:the\s+)?(?:room\s+)?(?:ceiling\s+)?lights?\s+(?:to\s+)?(?:a\s+)?(?:more\s+)?cooler?\b/.test(
        lowered,
      ) ||
      /\b(?:set|make|turn)\s+(?:the\s+)?light\s+(?:to\s+)?(?:a\s+)?(?:more\s+)?cooler?\b/.test(lowered) ||
      /\b(?:set|make)\s+(?:the\s+)?lights?\s+(?:to\s+)?cooler?\b/.test(lowered) ||
      /\b(?:cool|cooler)\s+(?:the\s+)?(?:(?:room|ceiling)\s+)?(?:light|lamp)s?\b/.test(lowered) ||
      /^\s*(?:make it\s+)?cooler\s*\.?$/.test(lowered) ||
      (options.followUp &&
        (/\bmake\s+it\s+(?:cooler|cool)\b/.test(lowered) || /^\s*(?:cooler|cool)\s*\.?$/.test(lowered)))
    ) {
      args.warmth = 0;
    } else if (
      /\bwarmer?\b/.test(lowered) &&
      !/\bwarmth\s+\d/.test(lowered) &&
      /\b(?:light|lamp)s?\b/.test(lowered)
    ) {
      args.warmth = 100;
    } else if (
      /\bcooler?\b/.test(lowered) &&
      !/\bwarmth\s+\d/.test(lowered) &&
      !/\b(?:light|lamp)s?\b/.test(lowered)
    ) {
      args.warmth = 0;
    }
  }

  if (args.brightness === undefined && args.warmth === undefined) {
    return null;
  }
  return args;
}

function isLightTargetFollowUpUtterance(text) {
  const lowered = String(text || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  if (!lowered) {
    return false;
  }
  return (
    /\b(?:room|ceiling)\s+lights?\b/.test(lowered) ||
    /\b(?:the\s+)?lights?\b/.test(lowered) ||
    /\blight\s+\w+/.test(lowered)
  );
}

function parseRoomLightFollowUpCommand(transcript, kind) {
  const text = String(transcript || "").trim();
  if (!text) {
    return null;
  }
  const followUp = kind === "light_level" || kind === "light_target";
  if (isTurnRoomLightOffUtterance(text, { followUp })) {
    return { type: "turn_off" };
  }
  if (isTurnRoomLightOnUtterance(text, { followUp })) {
    return { type: "turn_on" };
  }
  const levelArgs = parseRoomLightLevelArgs(text, { followUp: true });
  if (levelArgs) {
    return { type: "set_level", args: levelArgs };
  }
  if (kind === "light_target" && isLightTargetFollowUpUtterance(text)) {
    return { type: "light_target_message", message: text };
  }
  return null;
}

function showRoomLightFollowUpUserSpeech(message) {
  if (typeof showUserSpeech !== "function") {
    return;
  }
  let visibleSpeech = String(message || "").trim();
  if (!visibleSpeech) {
    return;
  }
  if (typeof normalizeLightChatTranscriptDetailed === "function") {
    const detailed = normalizeLightChatTranscriptDetailed(message);
    if (typeof resolveUserLightSpeechDisplay === "function") {
      visibleSpeech = resolveUserLightSpeechDisplay(
        message,
        detailed.normalized,
        detailed.corrections,
      ).text;
    }
  }
  showUserSpeech(visibleSpeech);
}

async function startLocalLightLevelClarification(source, promptText = ROOM_LIGHT_LEVEL_REPROMPT) {
  const prompt = String(promptText || "").trim() || ROOM_LIGHT_LEVEL_REPROMPT;
  beginRoomLightFollowUp("light_level", prompt);
  currentAnswerPendingKind = "light_level";
  currentInputKind = "light_level";
  waitingForFollowUp = true;
  waitingForVoiceAnswer = true;
  if (typeof setAnswer === "function") {
    setAnswer(prompt, {
      animate: false,
      deferClearUntilSpeech: Boolean(voiceAvailable),
      bypassSpeechGuard: true,
    });
  }
  if (voiceAvailable && typeof playVoice === "function") {
    await playVoice(prompt);
  }
  if (typeof syncInputActions === "function") {
    syncInputActions();
  }
  await rearmRoomLightFollowUpListening("light_level");
  if (typeof renderState === "function") {
    renderState();
  }
}

async function handleLocalLightIntentBeforeChat(message, source, options = {}) {
  if (options.skipLocalLightIntentGate || source === "command") {
    return { handled: false };
  }
  const text = parseRoomLightLevelTranscript(message);
  if (!text) {
    return { handled: false };
  }
  const initialCommand = resolveInitialRoomLightCommand(text);
  if (initialCommand) {
    showRoomLightFollowUpUserSpeech(message);
    await executeRoomLightFollowUpCommand(initialCommand, source, message);
    return { handled: true };
  }
  if (!needsLocalLightIntentClarification(text)) {
    return { handled: false };
  }
  showRoomLightFollowUpUserSpeech(message);
  await startLocalLightLevelClarification(source);
  return { handled: true };
}

async function rearmRoomLightFollowUpListening(kind) {
  const status =
    typeof pendingListenStatus === "function"
      ? pendingListenStatus(kind)
      : "Listening for your answer.";
  if (typeof armVoiceFollowUp === "function") {
    armVoiceFollowUp(status, { inputKind: kind });
    return;
  }
  if (typeof ensureDirectAnswerListening === "function") {
    ensureDirectAnswerListening(status);
  }
}

async function retryRoomLightFollowUp(source) {
  roomLightFollowUpInvalidCount += 1;
  const kind = getRoomLightFollowUpKind() || "light_level";
  if (
    kind === "light_level" &&
    roomLightFollowUpInvalidCount >= ROOM_LIGHT_FALLBACK_BUTTONS_AT
  ) {
    const snarkLine = buildRoomLightThirdAttemptSpeechLine();
    if (voiceAvailable && typeof playVoice === "function" && snarkLine) {
      await playVoice(snarkLine);
    }
    showRoomLightLevelFallbackButtons();
    await rearmRoomLightFollowUpListening(kind);
    return true;
  }
  if (roomLightFollowUpInvalidCount > ROOM_LIGHT_FOLLOWUP_MAX_RETRIES) {
    clearRoomLightFollowUp();
    const gaveUp = "I still didn't catch a light command. We can try again when you're ready.";
    if (typeof setAnswer === "function") {
      setAnswer(gaveUp, { animate: false, bypassSpeechGuard: true });
    }
    if (voiceAvailable && typeof playVoice === "function") {
      await playVoice(gaveUp);
    }
    if (typeof returnToWakeDetection === "function") {
      returnToWakeDetection();
    }
    return true;
  }
  const basePrompt = roomLightFollowUpRepromptText(kind);
  const retryLine = `I didn't catch that. ${basePrompt}`;
  if (typeof setAnswer === "function") {
    setAnswer(retryLine, {
      animate: false,
      deferClearUntilSpeech: Boolean(voiceAvailable),
      bypassSpeechGuard: true,
    });
  }
  if (voiceAvailable && typeof playVoice === "function") {
    await playVoice(retryLine);
  }
  currentAnswerPendingKind = kind;
  currentInputKind = kind;
  beginRoomLightFollowUp(kind, basePrompt, { preserveInvalidCount: true });
  await rearmRoomLightFollowUpListening(kind);
  if (typeof renderState === "function") {
    renderState();
  }
  return true;
}

async function executeRoomLightFollowUpCommand(command, source, rawMessage) {
  const origin = source === "voice" ? "voice" : "text";
  if (command.type === "turn_off" || command.type === "turn_on") {
    const toolId = command.type === "turn_off" ? "turn_room_light_off" : "turn_room_light_on";
    const fromRegistry =
      typeof findToolCommandById === "function" ? findToolCommandById(toolId) : null;
    const hint =
      typeof resolveRoomLightToolCommand === "function"
        ? resolveRoomLightToolCommand(fromRegistry || { id: toolId })
        : fromRegistry || {
            id: toolId,
            message: command.type === "turn_off" ? "Turn off the room light" : "Turn on the room light",
          };
    clearRoomLightFollowUp();
    await submitMessage(hint.message, "command", hint, { skipRoomLightFollowUpGate: true });
    return true;
  }
  if (command.type === "set_level") {
    clearRoomLightFollowUp();
    const { brightness, warmth } = command.args;
    const displayParts = [];
    if (brightness !== undefined) {
      displayParts.push(`${brightness}% brightness`);
    }
    if (warmth !== undefined) {
      displayParts.push(`${warmth}% warmth`);
    }
    const displayMessage = rawMessage || displayParts.join(", ");
    await applyRoomLightSettings({
      brightness,
      warmth,
      displayMessage,
    });
    return true;
  }
  if (command.type === "light_target_message") {
    clearRoomLightFollowUp();
    await submitMessage(command.message, origin, { inputAnswer: true }, { skipRoomLightFollowUpGate: true });
    return true;
  }
  return false;
}

async function handleRoomLightPendingFollowUp(message, source) {
  if (!isRoomLightFollowUpActive()) {
    return { handled: false };
  }
  showRoomLightFollowUpUserSpeech(message);
  const kind = getRoomLightFollowUpKind() || "light_level";
  const command = parseRoomLightFollowUpCommand(message, kind);
  if (!command) {
    const retried = await retryRoomLightFollowUp(source);
    return { handled: retried };
  }
  await executeRoomLightFollowUpCommand(command, source, message);
  return { handled: true };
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

function roomLightPresetArgumentsFromSource(raw) {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const payload = {
    light_id: String(raw.light_id || "").trim() || ROOM_LIGHT_DEFAULT_LIGHT_ID,
  };
  let hasLevel = false;
  if (raw.brightness !== undefined && raw.brightness !== null && raw.brightness !== "") {
    payload.brightness = clampRoomLightPercent(
      raw.brightness,
      getStoredRoomLightBrightness(),
    );
    hasLevel = true;
  }
  if (raw.warmth !== undefined && raw.warmth !== null && raw.warmth !== "") {
    payload.warmth = clampRoomLightPercent(raw.warmth, getStoredRoomLightWarmth());
    hasLevel = true;
  }
  return hasLevel ? payload : null;
}

function buildRoomLightCommandArguments(commandHint, options = {}) {
  const toolId = String(commandHint?.id || "").trim().toLowerCase();
  if (!isRoomLightToolId(toolId)) {
    return null;
  }
  if (toolId === "set_room_light") {
    const fromOptions = options.roomLightArguments;
    const fromHint =
      commandHint?.arguments && typeof commandHint.arguments === "object"
        ? commandHint.arguments
        : null;
    const raw =
      fromOptions && typeof fromOptions === "object" ? fromOptions : fromHint;
    const preset = roomLightPresetArgumentsFromSource(raw);
    if (preset) {
      return preset;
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
  const hintMessage = String(commandHint?.message || "").trim();
  const canonicalMessage = roomLightCanonicalMessage(toolId);
  if (hintMessage) {
    body.message = hintMessage;
  } else if (canonicalMessage) {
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
  const submitMessageText = resolveRoomLightSettingsSubmitMessage(resolvedDisplay);
  const commandHint = resolveRoomLightToolCommand({
    id: "set_room_light",
    label: "Room light",
    category: "Home",
    message: ROOM_LIGHT_SET_MESSAGE,
  });
  await submitMessage(submitMessageText, "command", commandHint, {
    displayMessage: resolvedDisplay,
    roomLightArguments: { brightness: nextBrightness, warmth: nextWarmth },
    skipShowUserSpeech: true,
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