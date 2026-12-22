const LAST_COMMAND_CATEGORIES = ["System"];
const EXCLUDED_COMMAND_CATEGORIES = new Set(["git", "github", "weather", "calendar"]);
const HIDDEN_TOOL_CATEGORY_VIEW_NAMES = new Set(["interface"]);
const GIT_PR_COMMAND_PATTERN =
  /\b(commit|pull request|pull_request|create pr|gh pr|git push|git commit)\b/i;
const ACTIVE_TIMERS_COMMAND_PATTERN = /\bactive\s+timers?\b/i;
const WEATHER_COMMAND_PATTERN =
  /\b(current\s+weather|what(?:'s| is)\s+the\s+weather)\b/i;
const HIDDEN_TOOL_COMMAND_PATTERN =
  /\b(rename\s+timer|rename\s+stopwatch|stop\s+stopwatches?|clear\s+all\s+timers|cancel\s+timers|system\s+analysis|health\s+check|wipe\s+(?:your\s+)?data|what\s+can\s+you\s+do|hide\s*\/\s*show\s+controls|hide\s+controls|show\s+controls|internal\s+notes?)\b/i;
const EXCLUDED_TOOL_COMMAND_IDS = new Set([
  "active_timers",
  "list_active_timers",
  "get_current_weather",
  "rename_timer",
  "rename_stopwatch",
  "stop_stopwatches",
  "cancel_timers",
  "clear_all_timers",
  "analyze_system",
  "check_health",
  "wipe_data",
  "capabilities",
  "toggle_controls",
  "list_internal_notes",
  "open_commands",
  "open_calendar",
  "calendar_recap_today",
  "debug_mode_on",
  "debug_mode_off",
  "set_room_light",
]);
const SYSTEM_PINNED_UI_ACTIONS = [
  {
    id: "analyze_system",
    label: "System diagnosis",
    message: "Run a system analysis",
    description: "Plain-language report on database, voice, model, and hardware.",
  },
];

const SUPPLEMENTAL_TOOL_COMMANDS = [
  {
    id: "debug_mode_on",
    label: "Debug mode on",
    message: "Turn on debug mode",
    category: "System",
    description: "Show live diagnostics on the home screen.",
  },
  {
    id: "debug_mode_off",
    label: "Debug mode off",
    message: "Turn off debug mode",
    category: "System",
    description: "Hide the on-screen diagnostics panel.",
  },
];

const COMMAND_ACTION_DESCRIPTIONS = {
  open_brains: "Open the activity and reasoning log.",
  open_storage: "Browse persisted state on the server.",
  open_drive: "Open Google Drive Q&A (typed questions).",
  analyze_system: "Plain-language report on database, voice, model, and hardware.",
  turn_room_light_on: "Turn on the EGLO room light via the Pi bridge.",
  turn_room_light_off: "Turn off the EGLO room light via the Pi bridge.",
  set_room_light: "Set brightness or warmth on the room light.",
};
const VOICE_YES_NO_PENDING_KINDS = new Set([
  "wipe_confirmation",
  "reboot_confirmation",
  "service_restart_confirmation",
  "presence_check",
]);
const BUTTON_YES_NO_PENDING_KINDS = new Set([
  "wipe_confirmation",
  "presence_check",
]);
// Backward-compatible alias for tests and callers that check membership.
const YES_NO_PENDING_KINDS = VOICE_YES_NO_PENDING_KINDS;
const YES_NO_INPUT_ACTIONS = [
  { label: "Yes", value: "yes", variant: "yes" },
  { label: "No", value: "no", variant: "no" },
];
const TIMER_DURATION_INPUT_ACTIONS = [
  { label: "1 min", value: "1 minute" },
  { label: "5 min", value: "5 minutes" },
  { label: "10 min", value: "10 minutes" },
  { label: "15 min", value: "15 minutes" },
  { label: "30 min", value: "30 minutes" },
  { label: "1 hour", value: "1 hour" },
  { label: "Cancel", value: "cancel", variant: "no" },
];
/** Voice follow-ups (e.g. light level) rely on speech; no on-screen chip buttons. */
const GENERIC_INPUT_ACTIONS = [];

/** Mirrors app/assistant/light_level_fallback.py LIGHT_LEVEL_FALLBACK_ACTIONS. */
const LIGHT_LEVEL_FALLBACK_ACTIONS = [
  {
    id: "on",
    label: "On",
    value: "Turn on the room light",
    toolId: "turn_room_light_on",
    arguments: {},
    message: "Turn on the room light",
  },
  {
    id: "off",
    label: "Off",
    value: "Turn off the room light",
    toolId: "turn_room_light_off",
    arguments: {},
    message: "Turn off the room light",
  },
  {
    id: "warm",
    label: "Warm",
    value: "make the light warmer",
    toolId: "set_room_light",
    arguments: { warmth: 100, light_id: "room" },
    message: "make the light warmer",
  },
  {
    id: "cool",
    label: "Cool",
    value: "make the light cooler",
    toolId: "set_room_light",
    arguments: { warmth: 0, light_id: "room" },
    message: "make the light cooler",
  },
  {
    id: "increase",
    label: "Brighter",
    value: "make the light brighter",
    toolId: "set_room_light",
    arguments: { brightness: 75, light_id: "room" },
    message: "make the light brighter",
  },
  {
    id: "decrease",
    label: "Dimmer",
    value: "dim the light",
    toolId: "set_room_light",
    arguments: { brightness: 25, light_id: "room" },
    message: "dim the light",
  },
];

const ROOM_LIGHT_FALLBACK_BUTTONS_AT = 3;
const LIGHT_LEVEL_THIRD_ATTEMPT_SNARK =
  "This is take three, so I'll show you the buttons since we're clearly not vibing on words.";
const LIGHT_LEVEL_FALLBACK_PROMPT =
  "Pick a command below, or say brightness, warmth, warmer, cooler, or turn the light off.";

const VIEW_CLIENT_ACTIONS = {
  open_brains: "brains",
  open_storage: "storage",
  open_commands: "category-system",
  open_connection: "connection",
  open_voice: "voice",
  open_calendar: "calendar",
  open_drive: "drive",
};
