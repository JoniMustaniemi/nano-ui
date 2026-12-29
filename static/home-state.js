// Voice and request state
let currentVoiceUrl = null;
let voicePlaybackQueue = Promise.resolve();
let voiceAvailable = false;
let microphoneReady = false;
let requestInFlight = false;
let activeChatAbortController = null;
let chatAbortRequestedByUser = false;
let waitingForVoiceAnswer = false;
let waitingForYesNoConfirmation = false;
let currentAnswerPendingKind = null;

// Activity snapshot state
let currentActivitySnapshot = {
  state: "standby",
  headline: "I'm in standby.",
  detail: "Awaiting your input.",
  task_timer: null,
  active_timers: [],
};
let lastActivityEventId = 0;
let activityLogHiddenBeforeId = 0;

// Answer and status timers
let answerClearTimer = null;
let answerTimeoutTimer = null;
let answerRevealTimer = null;
let answerClearPending = false;
let answerTimeoutPending = false;
let statusClearTimer = null;
let statusClearPending = false;
let statusRevealTimer = null;
let userSpeechFadeTimer = null;
let userSpeechHideTimer = null;
let lastRenderedStatusText = "";
let workingDotsTimer = null;

// Task wait and timer runtime state
let currentTaskTimer = null;
let taskWaitClockInterval = null;
let currentActiveTimers = [];
let activeTimersInterval = null;
const announcedTimerKeys = new Set();
const seenActiveTimerKeys = new Set();
const scheduledTimerExpiryTimeouts = new Map();
const expiredTimerKeys = new Set();
const expiredTimerSnapshots = new Map();
const dismissedTimerKeys = new Set();
const timerReminderIntervals = new Map();
const localStopwatches = new Map();
let pendingCountdownAnchor = null;
const stoppedStopwatchKeys = new Set();
const stoppedStopwatchIds = new Set();
let currentServerStopwatches = [];
const ACTIVE_TIMER_TICK_MS = 100;
const TIMER_REMINDER_INTERVAL_MS = 10000;
const TIMER_SERVER_SYNC_POLL_MS = 400;
const TIMER_SERVER_SYNC_MAX_ATTEMPTS = 13;

// UI session state
let savedResponseBeforeWorking = null;
let suppressWorkingResponse = false;
const ANSWER_CLEAR_DELAY_MS = 20000;
const ANSWER_TEXT_CLEAR_DELAY_MS = 5000;
const USER_SPEECH_DISPLAY_MS = 5000;
const USER_SPEECH_FADE_MS = 420;
let DEFAULT_NO_ANSWER = "no";
let IDLE_RESPONSE = "How can I help?";
const GREETING_SPOKEN_KEY = "nano.greetingSpoken";
const VOICE_VOLUME_STORAGE_KEY = "nano.voiceVolume";
const VOICE_MODE_STORAGE_KEY = "nano.voiceMode";
const DEBUG_MODE_STORAGE_KEY = "nano.debugMode";
const DEBUG_PANEL_VISIBLE_STORAGE_KEY = "nano.debugPanelVisible";
const LOW_SPEC_MODE_STORAGE_KEY = "nano.lowSpecMode";
const CALENDAR_LANG_STORAGE_KEY = "nano.calendarLang";
const MEETING_REMINDER_STORAGE_KEY = "nano.meetingReminders";
const DEFAULT_VOICE_VOLUME = 0.5;
let voiceModeEnabled = false;
let debugModeEnabled = false;
let debugPanelVisible = true;
let lowSpecModeEnabled = false;
let waitingForWakeCommand = false;
let wakeAckInFlight = false;
let lastWakeSource = "";
let keyboardOpen = false;
let viewSessionActive = false;
let activeView = null;
let viewSessionSource = null;
let viewSessionListening = false;
let speakingActive = false;
let controlsHidden = true;
let waitingForPresence = false;
let waitingForFollowUp = false;
let suppressPendingRearm = false;
let lastHandledDismissal = null;
let currentStandbyGreeting = "";

// App services state
let mainEssence = null;
let toolCommands = [];
let pendingSystemCommandId = null;
let currentPendingSnapshot = null;
let currentInputKind = null;
let localTimerDurationPromptActive = false;
let localLightTargetPromptActive = false;
let localLightLevelPromptActive = false;
let roomLightFollowUpKind = null;
let roomLightFollowUpPrompt = "";
let roomLightFollowUpInvalidCount = 0;
const ROOM_LIGHT_FOLLOWUP_MAX_RETRIES = 3;
let roomLightFallbackButtonsActive = false;
let roomLightFallbackSubmitLocked = false;
let pendingLightFollowUpFromChat = null;
let ignoreServerTimerPendingUntil = 0;
let reconnectInProgress = false;
let connectionOverlayMode = null;
let connectionRecoveryStartedAt = 0;
let rebootPendingFromStatus = false;
let rebootBaselineBootId = null;
let restartPendingFromStatus = false;
let restartBaselineBootId = null;
const LAST_BOOT_ID_KEY = "nano_boot_id";
const LEGACY_BOOT_ID_KEY = "nano_last_boot_id";

// Copy and display constants
const activityStates = ["standby", "working", "error"];
let STANDBY_HEADLINE = "I'm in standby.";
let STANDBY_DETAIL_DEFAULT = "Awaiting your input.";
let LISTENING_ACTIVITY_HEADLINE = "Listening";
let LISTENING_HEADLINE_DEFAULT = LISTENING_ACTIVITY_HEADLINE;
let VOICE_READY_HEADLINE = "Listening";
let VOICE_READY_DETAIL = "";
let VOICE_STARTING_DETAIL = "Tap to enable the microphone.";
const WAKE_COMMAND_WINDOW_MS = 10000;
const ANDROID_POST_WAKE_SUBMIT_SLACK_MS = 5000;
const ANDROID_AWAIT_COMMAND_MS = 15000;
let COMMAND_LISTEN_HEADLINE = LISTENING_ACTIVITY_HEADLINE;
let VIEW_SESSION_HEADLINE = "Tap close to dismiss.";
let WAITING_FOR_ANSWER_HEADLINE = LISTENING_ACTIVITY_HEADLINE;
let FOLLOW_UP_LISTEN_HEADLINE = WAITING_FOR_ANSWER_HEADLINE;
let PRESENCE_LISTEN_HEADLINE = "Are you there?";
let PRESENCE_LISTEN_DETAIL = "Yes or no?";
let WORKING_DETAIL_DEFAULT = "Give me a moment.";
let RECEIVED_TITLE = "On it.";
let RECEIVED_DETAIL = "Give me a moment.";
const DEFAULT_TASK_ACK_POOL = [
  "On it.",
  "Got it.",
  "Sure thing.",
  "Right away.",
  "Will do.",
  "One moment.",
  "Working on it.",
  "Let me handle that.",
  "I'm on it.",
  "Okay, starting now.",
  "Coming right up.",
  "Got you covered.",
  "Give me a sec.",
  "Understood.",
  "Leave it to me.",
];
let TASK_ACK_POOL = [...DEFAULT_TASK_ACK_POOL];
let lastTaskAck = "";
const BACKEND_PROCESSING_NOTICE_MS = 10000;
let backendProcessingNoticeTimer = null;
const DEFAULT_PROCESSING_STILL_WORKING_POOL = [
  "Still on it.",
  "Hang tight. I am not done yet.",
  "Still working. Thanks for waiting.",
  "This is taking a moment longer than I would like.",
  "I am still crunching on that.",
  "Not frozen, just thinking.",
  "Bear with me a bit longer.",
  "Still at it. I have not wandered off.",
  "Working through it. Almost does not mean done yet.",
  "Still processing your request.",
  "I am on it, just past the quick part.",
  "Give me another moment, still working.",
  "Still here. Good answers take a second.",
  "I am not stuck; this step is just slow.",
  "Still running the play.",
  "Thanks for your patience, still working.",
  "Hold on. I am threading the needle.",
  "Still on task.",
  "Longer than expected, but I am on it.",
  "Still cooking.",
  "I hear the silence. I am still working.",
  "Not done yet, worth doing right.",
  "Still grinding away at that.",
  "I am with you, just need another beat.",
  "Still working it out.",
];
let PROCESSING_STILL_WORKING_POOL = [...DEFAULT_PROCESSING_STILL_WORKING_POOL];
let lastProcessingStillWorkingNotice = "";
const TASK_CANCELLED_CONFIRMATION = "Cancelled. I'm back on standby.";
const IN_FLIGHT_TASK_CANCEL_PHRASES = new Set([
  "cancel",
  "cancel that",
  "cancelled",
  "stop",
  "stop that",
  "abort",
  "never mind",
  "nevermind",
  "forget it",
  "forget about it",
  "scratch that",
  "call it off",
  "leave it",
]);
const DEFAULT_VOICE_TRANSCRIBE_ACK_POOL = [
  "Give me a moment.",
  "One moment.",
  "Just a second.",
  "Hang on.",
  "Let me think.",
  "I'm thinking.",
  "Processing that.",
  "Working on it.",
  "Let me work that out.",
  "Bear with me.",
  "Hold on.",
  "I'm on it.",
  "Let me hear that again.",
  "Turning that over.",
  "Sorting that out.",
  "Let me figure that out.",
  "Give me a sec.",
  "Almost there.",
  "Let me process that.",
  "One sec.",
  "I'm listening back.",
  "Let me catch that.",
  "Thinking it through.",
  "Piecing that together.",
  "Let me make sense of that.",
  "Working through it.",
  "Just a moment.",
  "Let me take that in.",
  "Reviewing what you said.",
  "Let me parse that.",
  "I'm working on that.",
  "Give me a beat.",
  "Let me handle that.",
  "Checking what you said.",
  "Let me think that through.",
];
let VOICE_TRANSCRIBE_ACK_POOL = [...DEFAULT_VOICE_TRANSCRIBE_ACK_POOL];
let lastVoiceTranscribeAck = "";

function pickVoiceTranscribeAck() {
  if (VOICE_TRANSCRIBE_ACK_POOL.length === 0) {
    return WORKING_DETAIL_DEFAULT;
  }
  if (VOICE_TRANSCRIBE_ACK_POOL.length === 1) {
    lastVoiceTranscribeAck = VOICE_TRANSCRIBE_ACK_POOL[0];
    return lastVoiceTranscribeAck;
  }
  let pick = VOICE_TRANSCRIBE_ACK_POOL[0];
  do {
    pick = VOICE_TRANSCRIBE_ACK_POOL[Math.floor(Math.random() * VOICE_TRANSCRIBE_ACK_POOL.length)];
  } while (pick === lastVoiceTranscribeAck);
  lastVoiceTranscribeAck = pick;
  return pick;
}

function pickTaskAck() {
  if (TASK_ACK_POOL.length === 0) {
    return RECEIVED_TITLE;
  }
  if (TASK_ACK_POOL.length === 1) {
    lastTaskAck = TASK_ACK_POOL[0];
    return lastTaskAck;
  }
  let pick = TASK_ACK_POOL[0];
  do {
    pick = TASK_ACK_POOL[Math.floor(Math.random() * TASK_ACK_POOL.length)];
  } while (pick === lastTaskAck);
  lastTaskAck = pick;
  return pick;
}

function pickProcessingStillWorkingNotice() {
  if (PROCESSING_STILL_WORKING_POOL.length === 0) {
    return WORKING_DETAIL_DEFAULT;
  }
  if (PROCESSING_STILL_WORKING_POOL.length === 1) {
    lastProcessingStillWorkingNotice = PROCESSING_STILL_WORKING_POOL[0];
    return lastProcessingStillWorkingNotice;
  }
  let pick = PROCESSING_STILL_WORKING_POOL[0];
  do {
    pick =
      PROCESSING_STILL_WORKING_POOL[
        Math.floor(Math.random() * PROCESSING_STILL_WORKING_POOL.length)
      ];
  } while (pick === lastProcessingStillWorkingNotice);
  lastProcessingStillWorkingNotice = pick;
  return pick;
}

function clearBackendProcessingNoticeTimer() {
  if (backendProcessingNoticeTimer !== null) {
    window.clearTimeout(backendProcessingNoticeTimer);
    backendProcessingNoticeTimer = null;
  }
}

function beginBackendProcessingNoticeTimer() {
  clearBackendProcessingNoticeTimer();
  backendProcessingNoticeTimer = window.setTimeout(() => {
    backendProcessingNoticeTimer = null;
    if (!requestInFlight) {
      return;
    }
    if (typeof showBackendProcessingStillWorkingNotice !== "function") {
      return;
    }
    showBackendProcessingStillWorkingNotice();
  }, BACKEND_PROCESSING_NOTICE_MS);
}

function showBackendProcessingStillWorkingNotice() {
  if (!requestInFlight) {
    return;
  }
  const phrase = pickProcessingStillWorkingNotice();
  if (typeof setAnswer === "function") {
    setAnswer(phrase, { animate: true, allowDuringWorking: true });
  }
  currentActivitySnapshot = {
    ...currentActivitySnapshot,
    state: "working",
    detail: phrase,
  };
  if (typeof renderState === "function") {
    renderState();
  }
}

function normalizeCancelPhraseText(message) {
  return String(message || "").replace(/\s+/g, " ").trim();
}

function isCancelInFlightTaskPhrase(message) {
  const text = normalizeCancelPhraseText(message);
  if (!text) {
    return false;
  }
  const lowered = text.toLowerCase().replace(/[.!?]+$/g, "").trim();
  if (IN_FLIGHT_TASK_CANCEL_PHRASES.has(lowered)) {
    return true;
  }
  return /^(?:cancel(?:led)?|stop|abort|never\s*mind|nevermind|forget\s*it|scratch\s*that|call\s*it\s*off|leave\s*it)(?:\s+(?:that|this|it))?$/i.test(
    lowered,
  );
}

function beginChatAbortController() {
  if (activeChatAbortController) {
    activeChatAbortController.abort();
  }
  activeChatAbortController = new AbortController();
  return activeChatAbortController;
}

function clearChatAbortController() {
  activeChatAbortController = null;
}

async function cancelInFlightBackendTask(source = "voice") {
  if (!requestInFlight) {
    return false;
  }
  chatAbortRequestedByUser = true;
  clearBackendProcessingNoticeTimer();
  if (activeChatAbortController) {
    activeChatAbortController.abort();
  }
  requestInFlight = false;
  clearChatAbortController();
  if (typeof resetStandbySnapshot === "function") {
    resetStandbySnapshot();
  }
  if (typeof clearAnswerOutput === "function") {
    clearAnswerOutput();
  }
  const confirmation = TASK_CANCELLED_CONFIRMATION;
  if (typeof setAnswer === "function") {
    setAnswer(confirmation, { animate: false, bypassSpeechGuard: true });
  }
  if (replyStatus) {
    replyStatus.textContent = "";
  }
  currentActivitySnapshot = {
    ...currentActivitySnapshot,
    state: "standby",
    headline: STANDBY_HEADLINE,
    detail: STANDBY_DETAIL_DEFAULT,
  };
  if (typeof renderState === "function") {
    renderState();
  }
  if (voiceAvailable && source === "voice" && typeof playVoice === "function") {
    await playVoice(confirmation, { skipAnswerUpdate: true });
  }
  if (typeof returnToWakeDetection === "function") {
    returnToWakeDetection();
  }
  chatAbortRequestedByUser = false;
  return true;
}

async function tryCancelInFlightBackendTaskFromMessage(message, source = "voice") {
  if (!requestInFlight || !isCancelInFlightTaskPhrase(message)) {
    return false;
  }
  if (typeof showUserSpeech === "function") {
    showUserSpeech(normalizeCancelPhraseText(message));
  }
  return cancelInFlightBackendTask(source);
}

function sanitizeClientCopyFromServer(copy) {
  if (!copy || typeof copy !== "object") {
    return copy;
  }
  const next = { ...copy };
  const wakeHead = String(next.wakeArmedHeadline || "").toLowerCase();
  if (wakeHead.includes("hey nano") || wakeHead.includes("when ready")) {
    next.wakeArmedHeadline = "Listening";
    next.wakeArmedDetail = "";
  }
  if (String(next.wakeArmedDetail || "").toLowerCase().includes("microphone")) {
    next.wakeArmedDetail = "";
  }
  if (next.listeningActivityHeadline === "Waiting for your input.") {
    next.listeningActivityHeadline = "Listening";
  }
  return next;
}

function applyClientCopy(copy) {
  if (!copy || typeof copy !== "object") {
    return;
  }
  copy = sanitizeClientCopyFromServer(copy);
  if (copy.standbyHeadline) {
    STANDBY_HEADLINE = copy.standbyHeadline;
  }
  if (copy.standbyDetailDefault) {
    STANDBY_DETAIL_DEFAULT = copy.standbyDetailDefault;
  }
  if (copy.listeningActivityHeadline) {
    LISTENING_ACTIVITY_HEADLINE = copy.listeningActivityHeadline;
    LISTENING_HEADLINE_DEFAULT = copy.listeningActivityHeadline;
    COMMAND_LISTEN_HEADLINE = copy.listeningActivityHeadline;
    WAITING_FOR_ANSWER_HEADLINE = copy.listeningActivityHeadline;
    FOLLOW_UP_LISTEN_HEADLINE = copy.listeningActivityHeadline;
  }
  if (copy.wakeArmedHeadline) {
    VOICE_READY_HEADLINE = copy.wakeArmedHeadline;
  }
  if (Object.prototype.hasOwnProperty.call(copy, "wakeArmedDetail")) {
    VOICE_READY_DETAIL = copy.wakeArmedDetail;
  }
  if (copy.viewSessionHeadline) {
    VIEW_SESSION_HEADLINE = copy.viewSessionHeadline;
  }
  if (copy.presenceListenHeadline) {
    PRESENCE_LISTEN_HEADLINE = copy.presenceListenHeadline;
  }
  if (copy.presenceListenDetail) {
    PRESENCE_LISTEN_DETAIL = copy.presenceListenDetail;
  }
  if (copy.workingDetailDefault) {
    WORKING_DETAIL_DEFAULT = copy.workingDetailDefault;
  }
  if (Array.isArray(copy.receivedAckPool) && copy.receivedAckPool.length > 0) {
    TASK_ACK_POOL = copy.receivedAckPool
      .filter((item) => typeof item === "string" && item.trim())
      .map((item) => item.trim());
  }
  if (Array.isArray(copy.transcribeAckPool) && copy.transcribeAckPool.length > 0) {
    VOICE_TRANSCRIBE_ACK_POOL = copy.transcribeAckPool
      .filter((item) => typeof item === "string" && item.trim())
      .map((item) => item.trim());
  }
  if (
    Array.isArray(copy.processingStillWorkingPool) &&
    copy.processingStillWorkingPool.length > 0
  ) {
    PROCESSING_STILL_WORKING_POOL = copy.processingStillWorkingPool.map((line) => String(line));
  }
  if (copy.receivedTitle) {
    RECEIVED_TITLE = copy.receivedTitle;
    if (TASK_ACK_POOL.length > 0) {
      TASK_ACK_POOL[0] = RECEIVED_TITLE;
    } else {
      TASK_ACK_POOL = [RECEIVED_TITLE];
    }
  }
  if (copy.receivedDetail) {
    RECEIVED_DETAIL = copy.receivedDetail;
  }
  if (copy.idleResponse) {
    IDLE_RESPONSE = copy.idleResponse;
  }
  if (copy.defaultNoAnswer) {
    DEFAULT_NO_ANSWER = copy.defaultNoAnswer;
  }
}
