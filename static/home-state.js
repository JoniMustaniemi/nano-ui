// Voice and request state
let currentVoiceUrl = null;
let voicePlaybackQueue = Promise.resolve();
let voiceAvailable = false;
let microphoneReady = false;
let requestInFlight = false;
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
let lowSpecModeEnabled = true;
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
