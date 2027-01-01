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

const HUB_CATEGORY_TILE_CORE_SVGS = {
  light:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>',
  clock:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="13" r="8"/><path d="M12 9v4.5l2.5 2.5M9 3h6"/></svg>',
  system:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 12h3l2-5 4 10 2-5h7"/></svg>',
  terminal:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m7 8-4 4 4 4"/><path d="M11 16h9"/></svg>',
};

function hubIconModifierForCategoryKey(iconKey) {
  const key = String(iconKey || "").trim().toLowerCase();
  if (key === "light") {
    return "hub-app-icon--home";
  }
  if (key === "clock") {
    return "hub-app-icon--timer-actions";
  }
  if (key === "system") {
    return "hub-app-icon--system";
  }
  return "hub-app-icon--system";
}

function ensureHubCategoryTile(sectionId, title, iconKey) {
  const grid = document.querySelector(".hub-apps-grid");
  if (!grid || !sectionId) {
    return;
  }
  const existing = grid.querySelector(`.hub-app-tile[data-hub-target="${sectionId}"]`);
  if (existing) {
    return;
  }
  const key = String(iconKey || "terminal").trim().toLowerCase();
  const coreSvg =
    HUB_CATEGORY_TILE_CORE_SVGS[key] || HUB_CATEGORY_TILE_CORE_SVGS.terminal;
  const iconModifier = hubIconModifierForCategoryKey(key);

  const button = document.createElement("button");
  button.type = "button";
  button.className = "hub-app-tile";
  button.setAttribute("role", "listitem");
  button.dataset.hubTarget = sectionId;

  const iconWrap = document.createElement("span");
  iconWrap.className = `hub-app-icon ${iconModifier}`;
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.innerHTML = `<span class="hub-app-ring">
<span class="hub-app-ring__glow" aria-hidden="true"></span>
<span class="hub-app-ring__band hub-app-ring__band--a" aria-hidden="true"></span>
<span class="hub-app-ring__band hub-app-ring__band--b" aria-hidden="true"></span>
<span class="hub-app-ring__band hub-app-ring__band--c" aria-hidden="true"></span>
<span class="hub-app-ring__band hub-app-ring__band--d" aria-hidden="true"></span>
<span class="hub-app-ring__core" aria-hidden="true">${coreSvg}</span>
</span>`;

  const name = document.createElement("span");
  name.className = "hub-app-name";
  name.textContent = title || sectionId;

  button.append(iconWrap, name);

  const systemTile = grid.querySelector('.hub-app-tile[data-hub-target="category-system"]');
  if (systemTile) {
    grid.insertBefore(button, systemTile);
  } else {
    grid.append(button);
  }
}

function registerDynamicToolCategoryView(sectionId, title, subtitle, iconKey) {
  if (Object.hasOwn(VIEW_TITLES, sectionId)) {
    return;
  }
  VIEW_TITLES[sectionId] = title;
  VIEW_SUBTITLES[sectionId] = subtitle || "";
  VIEW_PANELS[sectionId] = () => document.getElementById(`view-panel-${sectionId}`);
  HUB_APP_TARGETS.add(sectionId);
  ensureHubCategoryTile(sectionId, title, iconKey);
}

function initToolCategoryViews() {
  for (const [sectionId, meta] of Object.entries(TOOL_CATEGORY_VIEWS)) {
    VIEW_TITLES[sectionId] = meta.title;
    VIEW_SUBTITLES[sectionId] = meta.subtitle;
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

function canDismissHubFromEssenceClick() {
  return (
    viewSessionActive &&
    activeView === "hub" &&
    document.body.classList.contains("view-hub-active") &&
    !(typeof hubCloseShellFadeActive === "function" && hubCloseShellFadeActive())
  );
}

function dismissHubFromEssenceClick() {
  if (!canDismissHubFromEssenceClick()) {
    return false;
  }
  void closeViewSession({ reason: "ui" });
  return true;
}

window.dismissHubFromEssenceClick = dismissHubFromEssenceClick;

function getActiveViewSession() {
  return viewSessionActive ? activeView : null;
}

function isViewSessionVoiceGated() {
  return viewSessionActive;
}

function hideAllViewPanels() {
  for (const getPanel of Object.values(VIEW_PANELS)) {
    const panel = getPanel();
    if (!panel) {
      continue;
    }
    panel.setAttribute("hidden", "");
    panel.classList.remove("active");
  }
  syncToolCategoryPanelHostVisibility(null);
}

function isHostedDynamicToolCategoryView(view) {
  return (
    typeof view === "string" &&
    view.startsWith("category-") &&
    view !== "category-timers" &&
    view !== "category-system"
  );
}

function syncToolCategoryPanelHostVisibility(activeView) {
  if (!toolCategoryPanelHost) {
    return;
  }
  const showHost = isHostedDynamicToolCategoryView(activeView);
  toolCategoryPanelHost.hidden = !showHost;
  toolCategoryPanelHost.setAttribute("aria-hidden", showHost ? "false" : "true");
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
  syncToolCategoryPanelHostVisibility(view);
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
      await ensureToolCommandsRendered(view);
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
  if (expanded && viewSessionActive && typeof collapseDebugPanelForViewModal === "function") {
    collapseDebugPanelForViewModal();
  }
  if (typeof syncDebugTopToggleUi === "function") {
    syncDebugTopToggleUi();
  }
}

function prepareViewSwitch(fromView) {
  if (fromView === "hub") {
    document.querySelector(".hub-apps-stage")?.classList.add("hub-apps-stage--switching");
  }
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
    viewModalPanel.classList.toggle("view-modal-panel--home-app", view === "category-home");
    viewModalPanel.classList.toggle("view-modal-panel--immersive", view === "calendar");
    viewModalPanel.classList.toggle("view-modal-panel--hub", view === "hub");
  }
  updateViewModalBack();
}

function resetViewModalPanelChrome() {
  if (!viewModalPanel) {
    return;
  }
  viewModalPanel.classList.remove(
    "view-modal-panel--commands",
    "view-modal-panel--settings",
    "view-modal-panel--console-app",
    "view-modal-panel--voice-app",
    "view-modal-panel--drive-app",
    "view-modal-panel--connection-app",
    "view-modal-panel--system-app",
    "view-modal-panel--timers-app",
    "view-modal-panel--home-app",
    "view-modal-panel--immersive",
    "view-modal-panel--hub",
  );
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
    "view-modal--section-open",
    "view-modal--section-closing",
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

function handleViewModalCloseRequest() {
  if (viewSessionActive && activeView !== "hub" && viewReturnStack.length > 0) {
    void goBackViewSession();
    return;
  }
  void closeViewSession({ reason: "ui" });
}

window.handleViewModalCloseRequest = handleViewModalCloseRequest;

async function openViewModalShell(view) {
  if (!viewModal || !viewModalTitle || !viewModalPanel) {
    return false;
  }
  const isHub = view === "hub";
  applyViewModalHeadline(view);
  clearViewModalMaterializeClasses();
  if (typeof clearHubPanelChrome === "function") {
    clearHubPanelChrome();
  }
  if (isHub) {
    pendingViewLaunchIconRect = null;
    viewModal.classList.add("open");
    if (typeof showHubPanel === "function") {
      showHubPanel();
    }
    viewModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("view-modal-open", "view-hub-active");
    document.body.classList.remove("view-calendar-active");
    setViewModalExpanded(true);
    return true;
  }
  consumePendingViewLaunchIconRect();
  showViewPanel(view);
  viewModal.classList.add("open");
  viewModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("view-modal-open");
  if (document.body.classList.contains("view-hub-active")) {
    document.body.classList.remove("view-hub-active");
  }
  document.body.classList.toggle("view-calendar-active", view === "calendar" || view === "drive");
  setViewModalExpanded(true);
  if (typeof setEssenceNanoPresent === "function") {
    setEssenceNanoPresent(true);
  }
  if (viewModalClose) {
    viewModalClose.focus();
  }
  return true;
}

async function closeViewModalShell({
  awaitHubFade = false,
  hubSoftSettle = false,
  skipInstantDismiss = false,
} = {}) {
  if (!viewModal) {
    return;
  }
  const active = document.activeElement;
  if (active instanceof HTMLElement && viewModal.contains(active)) {
    active.blur();
  }

  endSectionOpenChrome();
  endSectionCloseChrome();

  if (typeof dismissNanoMaterializeCanvas === "function") {
    dismissNanoMaterializeCanvas();
  }

  const hubFadeInFlight =
    typeof hubCloseShellFadeActive === "function" && hubCloseShellFadeActive();
  if (!hubFadeInFlight) {
    if (typeof hideHubAppsGridForCloseOutro === "function") {
      hideHubAppsGridForCloseOutro();
    }
    if (!skipInstantDismiss) {
      viewModal.classList.add("view-modal--instant-dismiss");
    }
    viewModal.classList.remove("open");
    viewModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("view-modal-open");
  } else if (awaitHubFade && !hubSoftSettle && typeof waitHubCloseShellFadeMs === "function") {
    await waitHubCloseShellFadeMs();
  }

  const closingHubShell =
    hubFadeInFlight ||
    document.body.classList.contains("view-hub-active") ||
    viewModalPanel?.classList.contains("view-modal-panel--hub");
  if (closingHubShell) {
    viewModal.classList.add("view-modal--instant-dismiss");
    viewModal.classList.remove("open");
    viewModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("view-modal-open");
  }

  hideAllViewPanels();
  resetViewModalPanelChrome();
  if (typeof clearHubPanelChrome === "function") {
    clearHubPanelChrome();
  }
  clearViewModalMaterializeClasses();
  viewModal.classList.remove("open");
  document.body.classList.remove("view-modal-open");
  document.body.classList.remove("view-hub-active");
  document.body.classList.remove("view-calendar-active");
  document.body.classList.remove("nano-materialize-active");
  setViewModalExpanded(false);
  viewModal.classList.remove("view-modal--instant-dismiss", "view-modal--hub-shell-fade");
  if (typeof resetHubCloseShellFadeState === "function") {
    resetHubCloseShellFadeState();
  }
  if (hubSoftSettle) {
    document.body.classList.add("view-hub-wake-settled");
    restoreIdleEssencePresentation();
    window.requestAnimationFrame(() => {
      document.body.classList.remove("view-hub-releasing", "view-hub-wake-settled");
      restoreIdleEssencePresentation();
    });
  } else {
    document.body.classList.remove("view-hub-releasing");
    restoreIdleEssencePresentation();
  }
  if (!hubSoftSettle && typeof clearEssenceNanoPresent === "function") {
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

function applySectionLaunchTransform(launchIconRect) {
  if (!viewModalPanel || !launchIconRect || launchIconRect.width < 2) {
    return;
  }
  const cx = launchIconRect.left + launchIconRect.width / 2;
  const cy = launchIconRect.top + launchIconRect.height / 2;
  const panel = viewModalPanel.getBoundingClientRect();
  const originX = ((cx - panel.left) / Math.max(1, panel.width)) * 100;
  const originY = ((cy - panel.top) / Math.max(1, panel.height)) * 100;
  viewModalPanel.style.setProperty("--section-launch-origin-x", `${originX}%`);
  viewModalPanel.style.setProperty("--section-launch-origin-y", `${originY}%`);
}

function clearSectionLaunchTransform() {
  viewModalPanel?.style.removeProperty("--section-launch-origin-x");
  viewModalPanel?.style.removeProperty("--section-launch-origin-y");
}

function beginSectionOpenChrome(launchIconRect) {
  document.body.classList.add("view-section-opening");
  applySectionLaunchTransform(launchIconRect);
}

function endSectionOpenChrome() {
  document.body.classList.remove("view-section-opening");
  clearSectionLaunchTransform();
  viewModal?.classList.remove("view-modal--section-open");
}

function endSectionCloseChrome() {
  document.body.classList.remove("view-section-closing");
  viewModal?.classList.remove("view-modal--section-closing");
}

async function runAppSectionCloseIfNeeded() {
  return;
}

window.runAppSectionCloseIfNeeded = runAppSectionCloseIfNeeded;

function endViewSessionForHubRelease() {
  viewReturnStack = [];
  viewSessionActive = false;
  activeView = null;
  viewSessionSource = null;
  if (typeof clearActivityStatusDisplay === "function") {
    clearActivityStatusDisplay();
  }
}

window.endViewSessionForHubRelease = endViewSessionForHubRelease;

const restoreIdleEssencePresentation = () => {
  if (document.body.classList.contains("view-hub-active")) {
    return;
  }
  if (typeof setEssenceNanoPresent === "function") {
    setEssenceNanoPresent(true);
  }
  if (typeof updateEssenceState === "function") {
    updateEssenceState();
  } else if (typeof syncEssenceAmbientParticles === "function") {
    syncEssenceAmbientParticles("standby");
  }
};

async function closeViewSession({ reason = "ui", restoreWake = true } = {}) {
  if (!viewSessionActive) {
    await closeViewModalShell();
    resetViewSessionListening();
    return;
  }
  const closingHub =
    activeView === "hub" && document.body.classList.contains("view-hub-active");
  if (closingHub && typeof beginHubCloseShellFade === "function") {
    beginHubCloseShellFade();
  } else if (viewSessionActive) {
    endViewSessionForHubRelease();
  }
  resetViewSessionListening();
  const hubReleasing =
    typeof hubCloseShellFadeActive === "function" && hubCloseShellFadeActive();
  if (closingHub && hubReleasing) {
    if (typeof restoreBaseAnswer === "function") {
      restoreBaseAnswer();
    } else if (typeof clearActivityStatusDisplay === "function") {
      clearActivityStatusDisplay();
    }
    renderState();
  }
  await closeViewModalShell({
    awaitHubFade: hubReleasing,
    hubSoftSettle: hubReleasing,
  });
  controlsHidden = true;
  closeKeyboardPanel();
  if (!closingHub || !hubReleasing) {
    applyControlsVisibility();
    if (restoreWake) {
      returnToWakeDetection({ skipRenderState: false });
    }
    renderState();
    return;
  }
  applyControlsVisibility();
  if (restoreWake) {
    returnToWakeDetection({ skipRenderState: true });
  }
  restoreIdleEssencePresentation();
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
    dismiss.addEventListener("click", (event) => {
      event.currentTarget?.blur();
      void closeViewSession({ reason: "ui" });
    });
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
