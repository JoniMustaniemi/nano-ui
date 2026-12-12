const VIEW_TITLES = {
  hub: "Apps",
  brains: "Brains",
  storage: "Vault",
  connection: "Connection",
  voice: "Voice",
  calendar: "Calendar",
  drive: "Google Drive",
};

const TOOL_CATEGORY_VIEWS = {
  "category-timers": {
    title: "Quick timers",
    subtitle: "Start, check, and manage timers.",
  },
  "category-system": {
    title: "System",
    subtitle: "Diagnostics and assistant controls.",
  },
};

const VIEW_SUBTITLES = {
  hub: "Open a view or settings",
  connection: "Point this UI at your Nano Core API.",
  voice: "Volume and hands-free listening",
  drive: "Ask questions about files in your Nano folder on Drive.",
};

const VIEW_OPEN_ACK = {
  hub: "Opening menu.",
  brains: "Opening Brains.",
  storage: "Opening Vault.",
  connection: "Opening connection settings.",
  voice: "Opening voice settings.",
  calendar: "Opening Calendar.",
  drive: "Opening Google Drive.",
};

let viewReturnStack = [];

const VIEW_PANELS = {
  hub: () => viewPanelHub,
  brains: () => viewPanelBrains,
  storage: () => viewPanelStorage,
  connection: () => viewPanelConnection,
  voice: () => viewPanelVoice,
  calendar: () => viewPanelCalendar,
  drive: () => viewPanelDrive,
};

const HUB_APP_TARGETS = new Set([
  "brains",
  "storage",
  "calendar",
  "drive",
  "connection",
  "voice",
]);

function isToolCategoryView(view) {
  return typeof view === "string" && view.startsWith("category-");
}

function isConsoleAppView(view) {
  return (
    view === "connection" ||
    view === "brains" ||
    view === "storage" ||
    view === "voice" ||
    isToolCategoryView(view)
  );
}

function registerDynamicToolCategoryView(sectionId, title, subtitle) {
  if (Object.hasOwn(VIEW_TITLES, sectionId)) {
    return;
  }
  VIEW_TITLES[sectionId] = title;
  VIEW_SUBTITLES[sectionId] = subtitle || "";
  VIEW_OPEN_ACK[sectionId] = `Opening ${title}.`;
  VIEW_PANELS[sectionId] = () => document.getElementById(`view-panel-${sectionId}`);
}

function initToolCategoryViews() {
  for (const [sectionId, meta] of Object.entries(TOOL_CATEGORY_VIEWS)) {
    VIEW_TITLES[sectionId] = meta.title;
    VIEW_SUBTITLES[sectionId] = meta.subtitle;
    VIEW_OPEN_ACK[sectionId] = `Opening ${meta.title}.`;
    VIEW_PANELS[sectionId] = () => document.getElementById(`view-panel-${sectionId}`);
    HUB_APP_TARGETS.add(sectionId);
  }
}

initToolCategoryViews();

function normalizeViewSessionName(view) {
  if (view === "category-calendar") {
    return "calendar";
  }
  if (view === "commands" || view === "actions") {
    return "category-system";
  }
  return view;
}

function isViewSessionActive() {
  return viewSessionActive;
}

function getActiveViewSession() {
  return viewSessionActive ? activeView : null;
}

function isViewSessionVoiceGated() {
  return viewSessionActive;
}

function showViewPanel(view) {
  for (const [name, getPanel] of Object.entries(VIEW_PANELS)) {
    const panel = getPanel();
    if (!panel) {
      continue;
    }
    const isActive = name === view;
    if (isActive) {
      panel.removeAttribute("hidden");
      panel.classList.add("active");
      continue;
    }
    panel.setAttribute("hidden", "");
    panel.classList.remove("active");
  }
}

async function loadViewData(view) {
  if (view === "storage") {
    refreshStorage();
    return;
  }
  if (view === "connection") {
    if (typeof initConnectionSettings === "function") {
      initConnectionSettings();
    }
    if (typeof refreshConnectionStatusBadge === "function") {
      void refreshConnectionStatusBadge();
    }
    return;
  }
  if (view === "voice") {
    applyVoiceVolume();
    syncVoiceModeToggleUi();
    if (typeof syncVoiceAppPresentation === "function") {
      syncVoiceAppPresentation();
    }
    if (typeof resolveVoiceModeStatusText === "function" && typeof setVoiceStatus === "function") {
      setVoiceStatus(resolveVoiceModeStatusText());
    }
    return;
  }
  if (isToolCategoryView(view)) {
    if (typeof ensureToolCommandsRendered === "function") {
      await ensureToolCommandsRendered();
    }
    return;
  }
  if (view === "calendar") {
    if (typeof loadCalendarView !== "function") {
      throw new Error("Calendar UI failed to load. Hard-refresh the page.");
    }
    await loadCalendarView();
  }
  if (view === "drive") {
    if (typeof loadDriveView !== "function") {
      throw new Error("Drive UI failed to load. Hard-refresh the page.");
    }
    await loadDriveView();
  }
}

function applyViewSessionChrome(view) {
  if (view === "calendar" || view === "drive") {
    controlsHidden = true;
  } else {
    revealControlsForUiCommand();
  }
  applyControlsVisibility();
}

function setViewModalExpanded(expanded) {
  if (commandsToggle) {
    commandsToggle.setAttribute(
      "aria-expanded",
      expanded && viewSessionActive ? "true" : "false"
    );
    commandsToggle.classList.toggle("active", expanded && viewSessionActive);
  }
}

function prepareViewSwitch(fromView) {
  if (fromView === "calendar") {
    if (typeof closeCalendarDayPanel === "function") {
      closeCalendarDayPanel();
    }
    if (typeof closeCalendarPickerMenu === "function") {
      closeCalendarPickerMenu();
    }
  }
  if (fromView === "drive" && typeof closeDriveSourcesDrawer === "function") {
    closeDriveSourcesDrawer();
  }
}

function ensureViewSessionListening() {
  viewSessionListening = true;
  waitingForVoiceAnswer = false;
  waitingForFollowUp = false;
  if (voiceModeEnabled) {
    setVoiceStatus(resolveVoiceModeStatusText());
  } else {
    setVoiceStatus("Tap close to dismiss.");
  }
  renderState();
}

function resetViewSessionListening() {
  viewSessionListening = false;
}

function updateViewModalBack() {
  const back = viewModalBack;
  if (!back) {
    return;
  }
  const returnView = viewReturnStack[viewReturnStack.length - 1];
  const canGoBack = Boolean(returnView);
  back.hidden = !canGoBack;
  if (!canGoBack) {
    return;
  }
  const returnTitle = VIEW_TITLES[returnView] || "Previous";
  back.setAttribute("aria-label", `Back to ${returnTitle}`);
  const label = back.querySelector(".view-modal-back-label");
  if (label) {
    label.textContent = returnTitle;
  }
}

function applyViewModalHeadline(view) {
  if (viewModalTitle) {
    viewModalTitle.textContent = VIEW_TITLES[view] || "View";
  }
  const subtitle = document.getElementById("view-modal-subtitle");
  if (subtitle) {
    const text = VIEW_SUBTITLES[view] || "";
    subtitle.textContent = text;
    subtitle.hidden = !text;
  }
  if (viewModalPanel) {
    viewModalPanel.classList.toggle("view-modal-panel--commands", false);
    viewModalPanel.classList.toggle("view-modal-panel--settings", false);
    viewModalPanel.classList.toggle("view-modal-panel--console-app", isConsoleAppView(view));
    viewModalPanel.classList.toggle("view-modal-panel--voice-app", view === "voice");
    viewModalPanel.classList.toggle("view-modal-panel--drive-app", view === "drive");
    viewModalPanel.classList.toggle("view-modal-panel--connection-app", view === "connection");
    viewModalPanel.classList.toggle("view-modal-panel--system-app", view === "category-system");
    viewModalPanel.classList.toggle("view-modal-panel--timers-app", view === "category-timers");
    viewModalPanel.classList.toggle("view-modal-panel--immersive", view === "calendar");
    viewModalPanel.classList.toggle("view-modal-panel--hub", view === "hub");
  }
  updateViewModalBack();
}

function clearViewModalMaterializeClasses() {
  if (!viewModal) {
    return;
  }
  viewModal.classList.remove(
    "view-modal--composing",
    "view-modal--handoff",
    "view-modal--handoff-ready",
    "view-modal--particle-compose",
  );
}

let pendingViewLaunchIconRect = null;

function setPendingViewLaunchIconRect(rect) {
  if (!rect || rect.width < 2 || rect.height < 2) {
    pendingViewLaunchIconRect = null;
    return;
  }
  pendingViewLaunchIconRect = {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  };
}

function consumePendingViewLaunchIconRect() {
  const rect = pendingViewLaunchIconRect;
  pendingViewLaunchIconRect = null;
  return rect;
}

function getHubMaterializeTiles() {
  const grid = document.querySelector(".hub-apps-grid");
  if (!grid) {
    return [];
  }
  return Array.from(grid.querySelectorAll(".hub-app-tile"));
}

function collectHubTileTargetRects() {
  return getHubMaterializeTiles().map((tile) => {
    const icon = tile.querySelector(".hub-app-icon") || tile;
    const rect = icon.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
  });
}

function resetHubMaterializeTiles() {
  const stage = document.querySelector(".hub-apps-stage");
  if (stage) {
    stage.classList.remove("hub-apps-stage--intro-done");
    stage.classList.add("hub-apps-stage--composing");
  }
  for (const tile of getHubMaterializeTiles()) {
    tile.classList.add("hub-materialize-target--pending");
    tile.classList.remove("hub-materialize-target--unveiled", "hub-materialize-target--departed");
    tile.querySelector(".hub-app-icon")?.classList.remove("hub-app-icon--formed");
  }
}

function unveilHubMaterializeTile(index) {
  const tiles = getHubMaterializeTiles();
  const tile = tiles[index];
  if (!tile) {
    return;
  }
  tile.classList.remove(
    "hub-materialize-target--pending",
    "hub-materialize-target--departed",
  );
  const icon = tile.querySelector(".hub-app-icon");
  if (!icon) {
    tile.classList.add("hub-materialize-target--unveiled");
    return;
  }
  icon.classList.add("hub-app-icon--formed");
  icon.getAnimations?.().forEach((animation) => animation.cancel());
  tile.classList.add("hub-materialize-target--unveiled");
}

function dissolveHubMaterializeTile(index) {
  const tiles = getHubMaterializeTiles();
  const tile = tiles[index];
  if (!tile) {
    return;
  }
  tile.classList.remove("hub-materialize-target--unveiled");
  tile.classList.add(
    "hub-materialize-target--pending",
    "hub-materialize-target--departed",
  );
  const icon = tile.querySelector(".hub-app-icon");
  icon?.classList.remove("hub-app-icon--formed");
  icon?.getAnimations?.().forEach((animation) => animation.cancel());
}

function finishHubMaterializePresentation() {
  if (viewModal) {
    viewModal.classList.remove("view-modal--hub-intro");
    viewModal.classList.add("view-modal--hub-ready");
  }
  const stage = document.querySelector(".hub-apps-stage");
  if (stage) {
    stage.classList.remove("hub-apps-stage--composing");
    stage.classList.add("hub-apps-stage--intro-done");
  }
  for (const tile of getHubMaterializeTiles()) {
    tile.classList.remove("hub-materialize-target--pending");
  }
  if (typeof setEssenceNanoPresent === "function") {
    setEssenceNanoPresent(true);
  }
}

function hideHubAppsGridForCloseOutro() {
  const stage = document.querySelector(".hub-apps-stage");
  if (stage) {
    stage.classList.add("hub-apps-stage--particles-only");
  }
}

window.hideHubAppsGridForCloseOutro = hideHubAppsGridForCloseOutro;

function clearHubMaterializeClasses() {
  if (viewModal) {
    viewModal.classList.remove(
      "view-modal--hub-materialize",
      "view-modal--hub-intro",
      "view-modal--hub-ready",
      "view-modal--hub-closing",
    );
  }
  const stage = document.querySelector(".hub-apps-stage");
  if (stage) {
    stage.classList.remove(
      "hub-apps-stage--composing",
      "hub-apps-stage--intro-done",
      "hub-apps-stage--particles-only",
    );
  }
  for (const tile of getHubMaterializeTiles()) {
    tile.classList.remove(
      "hub-materialize-target--pending",
      "hub-materialize-target--unveiled",
      "hub-materialize-target--departed",
    );
    tile.querySelector(".hub-app-icon")?.classList.remove("hub-app-icon--formed");
  }
}

async function openViewModalShell(view) {
  if (!viewModal || !viewModalTitle || !viewModalPanel) {
    return false;
  }
  const isHub = view === "hub";
  applyViewModalHeadline(view);
  showViewPanel(view);
  clearViewModalMaterializeClasses();
  clearHubMaterializeClasses();
  viewModal.classList.add("open", "view-modal--composing");
  if (!isHub) {
    viewModal.classList.add("view-modal--particle-compose");
  }
  if (isHub) {
    pendingViewLaunchIconRect = null;
    viewModal.classList.add("view-modal--hub-materialize", "view-modal--hub-intro");
    resetHubMaterializeTiles();
  }
  viewModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("view-modal-open");
  document.body.classList.toggle("view-hub-active", isHub);
  document.body.classList.toggle("view-calendar-active", view === "calendar" || view === "drive");
  setViewModalExpanded(true);

  if (typeof bloomEssenceOrb === "function") {
    bloomEssenceOrb();
  }

  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  const orb =
    typeof measureEssenceOrb === "function"
      ? measureEssenceOrb()
      : { x: window.innerWidth / 2, y: window.innerHeight * 0.52, radius: 80 };

  const beginViewHandoff = () => {
    viewModal.classList.remove("view-modal--composing");
    viewModal.classList.add("view-modal--handoff");
    requestAnimationFrame(() => {
      viewModal.classList.add("view-modal--handoff-ready");
    });
  };

  const finishHubNanoIntro = () => {
    viewModal.classList.remove("view-modal--hub-intro");
    document.querySelector(".hub-apps-stage")?.classList.add("hub-apps-stage--intro-done");
  };

  const runHubCompose =
    typeof playHubTileComposeSequence === "function" ? playHubTileComposeSequence : null;
  const runMaterialize =
    typeof playNanoMaterialize === "function" ? playNanoMaterialize : playNanoMaterializeEffect;
  if (typeof runMaterialize === "function") {
    if (isHub) {
      const tileRects = collectHubTileTargetRects();
      if (tileRects.length > 0) {
        const hubCompose = runHubCompose || runMaterialize;
        await hubCompose(orb, tileRects, {
          ...(runHubCompose ? {} : { preset: "hub-sequence", mode: "sequence" }),
          onIntroComplete: finishHubNanoIntro,
          onSectionUnveil: unveilHubMaterializeTile,
          onHandoff: () => {
            viewModal.classList.remove(
              "view-modal--composing",
              "view-modal--handoff",
              "view-modal--handoff-ready",
            );
          },
        });
      } else {
        finishHubNanoIntro();
        await new Promise((resolve) => window.setTimeout(resolve, 480));
      }
    } else {
      const panelRect = viewModalPanel.getBoundingClientRect();
      const launchIconRect = consumePendingViewLaunchIconRect();
      await runMaterialize(orb, panelRect, {
        preset: "view-panel",
        launchIconRect,
        onHandoff: beginViewHandoff,
      });
    }
  } else if (isHub) {
    viewModal.classList.remove("view-modal--hub-intro");
    for (let index = 0; index < getHubMaterializeTiles().length; index += 1) {
      unveilHubMaterializeTile(index);
    }
    viewModal.classList.remove("view-modal--composing");
    await new Promise((resolve) => window.setTimeout(resolve, 480));
  } else {
    beginViewHandoff();
    await new Promise((resolve) => window.setTimeout(resolve, 480));
  }

  await new Promise((resolve) => window.setTimeout(resolve, isHub ? 280 : 520));
  clearViewModalMaterializeClasses();
  if (isHub) {
    finishHubMaterializePresentation();
    viewModal?.classList.remove(
      "view-modal--composing",
      "view-modal--handoff",
      "view-modal--handoff-ready",
    );
  }

  if (viewModalClose) {
    viewModalClose.focus();
  }
  return true;
}

function closeViewModalShell() {
  if (!viewModal) {
    return;
  }
  const active = document.activeElement;
  if (active instanceof HTMLElement && viewModal.contains(active)) {
    active.blur();
  }
  hideHubAppsGridForCloseOutro();
  // Hide the shell before clearing materialize classes so legacy hub chrome cannot flash.
  viewModal.classList.add("view-modal--instant-dismiss");
  viewModal.classList.remove("open");
  viewModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("view-modal-open");
  if (viewPanelHub) {
    viewPanelHub.setAttribute("hidden", "");
    viewPanelHub.classList.remove("active");
  }
  clearHubMaterializeClasses();
  clearViewModalMaterializeClasses();
  document.body.classList.remove("view-hub-active");
  document.body.classList.remove("view-calendar-active");
  document.body.classList.remove("view-hub-closing");
  setViewModalExpanded(false);
  viewModal.classList.remove("view-modal--hub-closing", "view-modal--instant-dismiss");
  if (typeof clearEssenceNanoPresent === "function") {
    clearEssenceNanoPresent();
  }
}

async function goBackViewSession() {
  if (!viewSessionActive || viewReturnStack.length === 0) {
    return false;
  }
  const returnView = viewReturnStack.pop();
  return openViewSession(returnView, { source: viewSessionSource || "ui", fromViewBack: true });
}

async function openViewSession(view, { source = "ui", fromViewBack = false, commandsSection = null } = {}) {
  if (getDisplayState() === "working") {
    return false;
  }
  if (commandsSection === "connection") {
    return openViewSession("connection", { source, fromViewBack });
  }
  if (commandsSection === "voice") {
    return openViewSession("voice", { source, fromViewBack });
  }
  if (commandsSection && commandsSection.startsWith("category-")) {
    return openViewSession(commandsSection, { source, fromViewBack });
  }
  view = normalizeViewSessionName(view);
  if (!VIEW_TITLES[view]) {
    return false;
  }

  const previousView = viewSessionActive ? activeView : null;
  const previousSessionActive = viewSessionActive;
  const previousSessionSource = viewSessionSource;
  const previousControlsHidden = controlsHidden;
  if (!fromViewBack && viewSessionActive && previousView && previousView !== view) {
    viewReturnStack.push(previousView);
  }
  if (viewSessionActive && previousView !== view) {
    prepareViewSwitch(previousView);
  }

  activeView = view;
  viewSessionActive = true;
  viewSessionSource = source;
  applyViewSessionChrome(view);
  if (!(await openViewModalShell(view))) {
    activeView = previousView;
    viewSessionActive = previousSessionActive;
    viewSessionSource = previousSessionSource;
    controlsHidden = previousControlsHidden;
    applyControlsVisibility();
    document.body.classList.remove("view-calendar-active");
    return false;
  }

  try {
    await loadViewData(view);
  } catch (error) {
    console.error(`Failed to load ${view} view`, error);
    if (view === "calendar" && calendarError) {
      calendarError.hidden = false;
      calendarError.textContent =
        error.message || "Could not open the calendar view.";
    }
    if (view === "drive" && driveError) {
      driveError.hidden = false;
      driveError.textContent = error.message || "Could not open the Drive view.";
    }
  }

  if (view === "drive") {
    setVoiceStatus("Type your question in the Drive panel.");
  } else if (source === "voice" || voiceModeEnabled) {
    ensureViewSessionListening();
  }
  renderState();
  return true;
}

let hubCloseAnimationActive = false;

async function runHubCloseDecomposeIfNeeded() {
  const isHub =
    viewSessionActive &&
    activeView === "hub" &&
    document.body.classList.contains("view-hub-active");
  const runDecompose =
    typeof playHubTileDecomposeSequence === "function" &&
    typeof measureEssenceOrb === "function";
  if (!isHub || !runDecompose || hubCloseAnimationActive) {
    return;
  }
  if (typeof prefersReducedNanoMotion === "function" && prefersReducedNanoMotion()) {
    return;
  }
  const tiles = collectHubTileTargetRects();
  if (tiles.length === 0) {
    return;
  }

  hubCloseAnimationActive = true;
  document.body.classList.add("view-hub-closing");
  viewModal?.classList.add("view-modal--hub-closing");
  const stage = document.querySelector(".hub-apps-stage");
  stage?.classList.remove("hub-apps-stage--intro-done");
  stage?.classList.add("hub-apps-stage--composing");

  const orb = measureEssenceOrb();
  try {
    await playHubTileDecomposeSequence(orb, tiles, {
      onSectionDissolve: dissolveHubMaterializeTile,
    });
  } finally {
    hubCloseAnimationActive = false;
  }
}

async function closeViewSession({ reason = "ui", restoreWake = true } = {}) {
  if (!viewSessionActive) {
    closeViewModalShell();
    resetViewSessionListening();
    return;
  }
  await runHubCloseDecomposeIfNeeded();
  viewReturnStack = [];
  viewSessionActive = false;
  activeView = null;
  viewSessionSource = null;
  resetViewSessionListening();
  closeViewModalShell();
  controlsHidden = true;
  closeKeyboardPanel();
  applyControlsVisibility();
  if (restoreWake) {
    returnToWakeDetection();
  }
  renderState();
}

function getViewOpenAck(view) {
  return VIEW_OPEN_ACK[view] || "Opening.";
}

async function openHubSession({ source = "ui" } = {}) {
  return openViewSession("hub", { source });
}

async function navigateFromHub(target) {
  if (target === "category-calendar") {
    target = "calendar";
  }
  if (!target || target === "commands-browse" || target === "actions") {
    target = "category-system";
  }
  if (!HUB_APP_TARGETS.has(target)) {
    return false;
  }
  return openViewSession(target, { source: "ui" });
}

function resetHubPlainLabels() {
  document.querySelectorAll(".hub-app-tile").forEach((tile) => {
    tile.querySelector(".hub-app-label")?.remove();
    const nameEl = tile.querySelector(".hub-app-name");
    if (!nameEl) {
      return;
    }
    nameEl.classList.remove("sr-only");
    delete nameEl.dataset.arcBuilt;
  });
}

function initHubPanel() {
  const hub = viewPanelHub;
  if (!hub) {
    return;
  }
  resetHubPlainLabels();
  if (hub.dataset.bound === "true") {
    return;
  }
  hub.dataset.bound = "true";
  const dismiss = hub.querySelector(".hub-panel-dismiss");
  if (dismiss) {
    dismiss.addEventListener("click", () => closeViewSession({ reason: "ui" }));
  }
  hub.addEventListener("click", (event) => {
    const row = event.target.closest(".hub-app-tile[data-hub-target]");
    if (!row) {
      return;
    }
    const icon = row.querySelector(".hub-app-icon");
    if (icon) {
      setPendingViewLaunchIconRect(icon.getBoundingClientRect());
    }
    void navigateFromHub(row.dataset.hubTarget || "");
  });
}

function applyCommandsModalTitle() {
  // Category views use the modal title from VIEW_TITLES.
}
