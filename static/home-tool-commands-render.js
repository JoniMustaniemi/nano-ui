function resolveViewClientAction(command) {
  const action = String(command?.client_action || "").trim();
  if (action && Object.hasOwn(VIEW_CLIENT_ACTIONS, action)) {
    return VIEW_CLIENT_ACTIONS[action];
  }
  const commandId = String(command?.id || "").trim();
  if (commandId && Object.hasOwn(VIEW_CLIENT_ACTIONS, commandId)) {
    return VIEW_CLIENT_ACTIONS[commandId];
  }
  return null;
}

function commandCategorySortKey(category) {
  const normalized = category.toLowerCase();
  const lastIndex = LAST_COMMAND_CATEGORIES.findIndex(
    (name) => name.toLowerCase() === normalized
  );
  if (lastIndex >= 0) {
    return [1, lastIndex, normalized];
  }
  return [0, normalized];
}

function groupCommands(commands) {
  const groups = new Map();
  for (const command of commands) {
    const category = command.category || "Other";
    if (!groups.has(category)) {
      groups.set(category, []);
    }
    groups.get(category).push(command);
  }
  return Array.from(groups.entries()).sort(([left], [right]) => {
    const leftKey = commandCategorySortKey(left);
    const rightKey = commandCategorySortKey(right);
    for (let index = 0; index < leftKey.length; index += 1) {
      if (leftKey[index] < rightKey[index]) {
        return -1;
      }
      if (leftKey[index] > rightKey[index]) {
        return 1;
      }
    }
    return 0;
  });
}

const COMMAND_SECTION_META = {
  Calendar: {
    subtitle: "Manage your calendar integration.",
    icon: "calendar",
  },
  Timers: {
    subtitle: "Start, check, and manage timers.",
    icon: "clock",
  },
  Interface: {
    subtitle: "Control the interface and data views.",
    icon: "interface",
  },
  System: {
    subtitle: "Diagnostics and assistant controls.",
    icon: "system",
  },
  Home: {
    subtitle: "Control the room light.",
    icon: "light",
  },
  Other: {
    subtitle: "Quick actions and shortcuts.",
    icon: "terminal",
  },
};

const COMMANDS_RAIL_ICON_ATTRS =
  'class="commands-rail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"';

const COMMANDS_RAIL_ICON_SVGS = {
  calendar: `<svg ${COMMANDS_RAIL_ICON_ATTRS}><path d="M8 3v3M16 3v3M4 9h16"/><rect x="4" y="6" width="16" height="14" rx="2"/></svg>`,
  clock: `<svg ${COMMANDS_RAIL_ICON_ATTRS}><circle cx="12" cy="12" r="8"/><path d="M12 8v4.5l2.75 2.75"/></svg>`,
  interface: `<svg ${COMMANDS_RAIL_ICON_ATTRS}><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/></svg>`,
  system: `<svg ${COMMANDS_RAIL_ICON_ATTRS}><path d="M4 12h3l2-5 4 10 2-5h7"/></svg>`,
  terminal: `<svg ${COMMANDS_RAIL_ICON_ATTRS}><path d="m7 8-4 4 4 4"/><path d="M11 16h9"/></svg>`,
  drive: `<svg ${COMMANDS_RAIL_ICON_ATTRS}><path d="M14 4h5l3 3v13H7l-3-3V4z"/><path d="M14 4v4h4"/><path d="M9 13h6M9 17h4"/></svg>`,
  light: `<svg ${COMMANDS_RAIL_ICON_ATTRS}><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>`,
};

const COMMAND_SECTION_ICON_SVGS = {
  calendar: COMMANDS_RAIL_ICON_SVGS.calendar,
  clock: COMMANDS_RAIL_ICON_SVGS.clock,
  interface: COMMANDS_RAIL_ICON_SVGS.interface,
  system: COMMANDS_RAIL_ICON_SVGS.system,
  terminal: COMMANDS_RAIL_ICON_SVGS.terminal,
  brains: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9.5 4A5.5 5.5 0 0 0 4 9.5c0 1.2.38 2.31 1.03 3.22L4 20l7.28-1.03A5.5 5.5 0 1 0 9.5 4z"/><path d="M14 8.5c2.5.6 4.5 2.8 4.5 5.5a5.5 5.5 0 0 1-5.5 5.5c-.9 0-1.75-.22-2.5-.6L7 20l1.05-3.45A5.48 5.48 0 0 1 6 14c0-2.9 2.2-5.2 5-5.5"/></svg>`,
  storage: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.66 3.58 3 8 3s8-1.34 8-3V6"/><path d="M4 12v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/></svg>`,
  meetings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 2v4"/><path d="M16 2v4"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/></svg>`,
  light: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>`,
  drive: COMMANDS_RAIL_ICON_SVGS.drive,
};

function commandSectionMeta(category) {
  const normalized = String(category || "").trim();
  const knownKey = Object.keys(COMMAND_SECTION_META).find(
    (name) => name.toLowerCase() === normalized.toLowerCase()
  );
  if (knownKey) {
    return COMMAND_SECTION_META[knownKey];
  }
  if (/timer/i.test(normalized)) {
    return COMMAND_SECTION_META.Timers;
  }
  return {
    subtitle: COMMAND_SECTION_META.Other.subtitle,
    icon: "terminal",
  };
}

function commandActionIconKey(command) {
  const view = resolveViewClientAction(command);
  if (view === "calendar") {
    return "calendar";
  }
  if (view === "drive") {
    return "drive";
  }
  if (view === "brains") {
    return "brains";
  }
  if (view === "storage") {
    return "storage";
  }
  if (view === "actions" || view === "commands" || (view && String(view).startsWith("category-"))) {
    return "terminal";
  }
  const id = String(command?.id || "").toLowerCase();
  if (
    id === "turn_room_light_on" ||
    id === "turn_room_light_off" ||
    id === "set_room_light"
  ) {
    return "light";
  }
  if (id === "analyze_system" || id === "check_health") {
    return "system";
  }
  if (id.includes("meeting") || id.includes("calendar")) {
    return "meetings";
  }
  if (id.includes("timer") || id.includes("stopwatch")) {
    return "clock";
  }
  const category = String(command?.category || "").toLowerCase();
  if (category === "home" || category.includes("room light")) {
    return "light";
  }
  if (category.includes("timer")) {
    return "clock";
  }
  return "terminal";
}

function createCommandIconElement(iconKey) {
  const icon = document.createElement("span");
  icon.className = "commands-action-card__icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = COMMAND_SECTION_ICON_SVGS[iconKey] || COMMAND_SECTION_ICON_SVGS.terminal;
  return icon;
}

function commandActionDescription(command) {
  const explicit = String(command?.description || "").trim();
  if (explicit) {
    return explicit;
  }

  const id = String(command?.id || "").trim().toLowerCase();
  if (COMMAND_ACTION_DESCRIPTIONS[id]) {
    return COMMAND_ACTION_DESCRIPTIONS[id];
  }

  const clientAction = String(command?.client_action || "").trim().toLowerCase();
  if (COMMAND_ACTION_DESCRIPTIONS[clientAction]) {
    return COMMAND_ACTION_DESCRIPTIONS[clientAction];
  }

  const view = resolveViewClientAction(command);
  if (view === "brains") {
    return "Open the activity and reasoning log.";
  }
  if (view === "storage") {
    return "Browse timers saved on the server.";
  }
  if (view === "calendar") {
    return "Open the full-screen calendar view.";
  }

  const timerHintId = String(command?.id || "").toLowerCase();
  if (
    (timerHintId.includes("timer") || timerHintId.includes("stopwatch")) &&
    !EXCLUDED_TOOL_COMMAND_IDS.has(timerHintId)
  ) {
    return "Start or manage a timer by voice.";
  }

  const message = String(command?.message || "").trim();
  if (message) {
    const shortened = message.length > 80 ? `${message.slice(0, 77)}…` : message;
    return `Says: “${shortened}”`;
  }

  const label = String(command?.label || "").trim();
  if (label) {
    return `Runs the “${label}” quick action.`;
  }
  return "Run this quick action.";
}

function commandCategorySectionId(category) {
  const slug = String(category || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `category-${slug || "other"}`;
}

function isSystemCommandCategory(category) {
  return String(category || "").trim().toLowerCase() === "system";
}

function isHiddenToolCategoryView(category) {
  return HIDDEN_TOOL_CATEGORY_VIEW_NAMES.has(String(category || "").trim().toLowerCase());
}

function registerToolCategoryView(sectionId, category) {
  if (typeof registerDynamicToolCategoryView !== "function") {
    return;
  }
  const meta = commandSectionMeta(category);
  registerDynamicToolCategoryView(sectionId, category, meta.subtitle, meta.icon);
}

function getToolCategoryPanelBody(sectionId) {
  const panel = document.getElementById(`view-panel-${sectionId}`);
  if (!panel) {
    return null;
  }
  return panel.querySelector(`[data-tool-category-panel="${sectionId}"]`);
}

function createConsoleCategoryHero(iconKey, { compact = false } = {}) {
  const hero = document.createElement("div");
  hero.className = "console-app__hero";
  if (compact) {
    hero.classList.add("console-app__hero--compact");
  }
  hero.setAttribute("aria-hidden", "true");
  const iconMarkup = COMMANDS_RAIL_ICON_SVGS[iconKey] || COMMANDS_RAIL_ICON_SVGS.terminal;
  hero.innerHTML = `
<div class="console-app__glow"></div>
<div class="console-app__glyph-ring">
<span class="console-app__ring"></span>
<span class="console-app__ring console-app__ring--b"></span>
<span class="console-app__ring console-app__ring--c"></span>
<span class="console-app__glyph">${iconMarkup}</span>
</div>`;
  return hero;
}

function ensureToolCategoryViewPanel(sectionId, category) {
  const isHomePanel =
    typeof isHomeCommandCategory === "function" && isHomeCommandCategory(category);
  let panel = document.getElementById(`view-panel-${sectionId}`);
  if (panel && isHomePanel && !panel.classList.contains("console-app--home")) {
    panel.remove();
    panel = null;
  }
  if (panel) {
    return panel;
  }
  if (!toolCategoryPanelHost) {
    return null;
  }
  const meta = commandSectionMeta(category);
  panel = document.createElement("div");
  panel.id = `view-panel-${sectionId}`;
  panel.className = isHomePanel
    ? "view-panel console-app console-app--category console-app--home"
    : "view-panel console-app console-app--category";
  panel.hidden = true;

  const scene = document.createElement("section");
  scene.className = "console-app__scene";
  scene.setAttribute("aria-label", `${category} actions`);

  const deck = document.createElement("div");
  deck.className = "console-app__deck";
  deck.dataset.toolCategoryDeck = sectionId;

  const surfaces = document.createElement("div");
  surfaces.className = "console-app__surfaces";
  surfaces.dataset.toolCategoryPanel = sectionId;
  deck.append(surfaces);

  if (isHomePanel) {
    const layout = document.createElement("div");
    layout.className = "console-app__layout console-app__layout--home";
    layout.append(createConsoleCategoryHero(meta.icon, { compact: true }), deck);
    scene.append(layout);
  } else {
    scene.append(createConsoleCategoryHero(meta.icon), deck);
  }
  panel.append(scene);
  toolCategoryPanelHost.append(panel);
  registerToolCategoryView(sectionId, category);
  return panel;
}

function setCommandsSection(sectionId) {
  if (!sectionId) {
    return;
  }
  if (sectionId.startsWith("category-") && typeof openViewSession === "function") {
    void openViewSession(sectionId, { source: "ui" });
  }
}

function initCommandsRail() {
  renderSystemPinnedActions();
}

function createCommandActionButton(command) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "command-button commands-action-card";
  button.dataset.commandId = command.id || "";
  button.dataset.clientAction = command.client_action || "";
  button.dataset.commandMessage = command.message || "";

  button.append(createCommandIconElement(commandActionIconKey(command)));

  const copy = document.createElement("span");
  copy.className = "commands-action-card__copy";
  const label = document.createElement("span");
  label.className = "command-button-label";
  label.textContent = command.label;
  copy.append(label);
  const description = document.createElement("span");
  description.className = "command-button-description";
  description.textContent = commandActionDescription(command);
  copy.append(description);
  button.append(copy);

  const chevron = document.createElement("span");
  chevron.className = "commands-action-card__chevron";
  chevron.setAttribute("aria-hidden", "true");
  chevron.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 6l6 6-6 6"/></svg>';
  button.append(chevron);

  button.addEventListener("click", () => {
    void runToolCommand(command);
  });
  return button;
}

function renderSystemPinnedActions() {
  const grid = document.getElementById("commands-system-pinned-grid");
  if (!grid || !Array.isArray(SYSTEM_PINNED_UI_ACTIONS) || SYSTEM_PINNED_UI_ACTIONS.length === 0) {
    return;
  }
  grid.replaceChildren();
  for (const command of SYSTEM_PINNED_UI_ACTIONS) {
    grid.append(createCommandActionButton(command));
  }
}

function clearCommandActionCards(grid) {
  if (!grid) {
    return;
  }
  for (const card of grid.querySelectorAll(".commands-action-card")) {
    card.remove();
  }
}

function renderToolCommands(commands) {
  renderSystemPinnedActions();
  if (!Array.isArray(commands) || commands.length === 0) {
    showCommandsEmptyState("No quick actions are available.");
    return;
  }
  toolCommands = commands;
  for (const body of document.querySelectorAll("[data-tool-category-panel]")) {
    if (body.dataset.toolCategoryPanel === "category-system") {
      continue;
    }
    body.replaceChildren();
  }
  clearCommandActionCards(document.getElementById("commands-system-action-grid"));

  for (const [category, items] of groupCommands(commands)) {
    if (isHiddenToolCategoryView(category)) {
      continue;
    }
    const meta = commandSectionMeta(category);
    const sectionId = commandCategorySectionId(category);
    ensureToolCategoryViewPanel(sectionId, category);

    const useSystemPanel = isSystemCommandCategory(category);
    let grid;
    if (useSystemPanel) {
      grid = document.getElementById("commands-system-action-grid");
      if (!grid) {
        continue;
      }
    } else {
      grid = document.createElement("div");
      grid.className = "commands-action-grid";
    }

    for (const command of items) {
      grid.append(createCommandActionButton(command));
    }

    if (!useSystemPanel) {
      const body = getToolCategoryPanelBody(sectionId);
      if (!body) {
        continue;
      }
      if (typeof isHomeCommandCategory === "function" && isHomeCommandCategory(category)) {
        if (typeof createRoomLightBrightnessPanel === "function") {
          body.append(createRoomLightBrightnessPanel());
        }
      }
      body.append(grid);
    }
  }
}

function showCommandsEmptyState(message) {
  toolCommands = [];
  const note = document.createElement("p");
  note.className = "commands-empty";
  note.textContent = message || "Could not load quick actions.";
  const body = getToolCategoryPanelBody("category-system");
  if (!body) {
    return;
  }
  const existing = body.querySelector(".commands-empty");
  if (existing) {
    existing.textContent = note.textContent;
    return;
  }
  body.append(note);
}

async function loadAndRenderToolCommands() {
  try {
    const commands = await loadToolCommands();
    renderToolCommands(commands);
  } catch (error) {
    renderSystemPinnedActions();
    showCommandsEmptyState(error.message || "Could not load quick actions.");
  }
}

function toolCategoryPanelNeedsRender(sectionId) {
  if (!sectionId || typeof getToolCategoryPanelBody !== "function") {
    return false;
  }
  const body = getToolCategoryPanelBody(sectionId);
  return !body || body.childElementCount === 0;
}

async function ensureToolCommandsRendered(view) {
  if (typeof view === "string" && view.startsWith("category-")) {
    if (toolCategoryPanelNeedsRender(view)) {
      if (Array.isArray(toolCommands) && toolCommands.length > 0) {
        renderToolCommands(toolCommands);
        return;
      }
      await loadAndRenderToolCommands();
      return;
    }
  }
  if (Array.isArray(toolCommands) && toolCommands.length > 0) {
    return;
  }
  if (document.querySelector(".settings-app-body .command-button")) {
    return;
  }
  await loadAndRenderToolCommands();
}