const LAST_COMMAND_CATEGORIES = ["System"];
const EXCLUDED_COMMAND_CATEGORIES = new Set(["git", "github", "weather"]);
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
  "debug_mode_on",
  "debug_mode_off",
]);
const SUPPLEMENTAL_TOOL_COMMANDS = [
  {
    id: "calendar_recap_today",
    label: "Today's meetings",
    message: "Do I have any meetings today?",
    category: "Calendar",
    description: "Summarize today's calendar events.",
  },
  {
    id: "open_drive",
    label: "Google Drive",
    message: "",
    category: "Interface",
    description: "Ask typed questions about Google Drive files.",
    client_action: "open_drive",
  },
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
  open_storage: "Browse timers saved on the server.",
  open_calendar: "Open the full-screen calendar view.",
  open_drive: "Open Google Drive Q&A (typed questions).",
  calendar_recap_today: "Summarize today's calendar events.",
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
const GENERIC_INPUT_ACTIONS = [
  { label: "Type answer", action: "open_keyboard" },
  { label: "Cancel", value: "cancel", variant: "no" },
];

const VIEW_CLIENT_ACTIONS = {
  open_brains: "brains",
  open_storage: "storage",
  open_commands: "commands",
  open_calendar: "calendar",
  open_drive: "drive",
};
