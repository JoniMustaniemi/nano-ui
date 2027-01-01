const HUB_CLOSE_SHELL_FADE_MS = 680;

let hubCloseShellFadeStarted = false;

const getHubTiles = () => {
  const grid = document.querySelector(".hub-apps-grid");
  if (!grid) {
    return [];
  }
  return Array.from(grid.querySelectorAll(".hub-app-tile"));
};

const prepareHubTiles = () => {
  for (const tile of getHubTiles()) {
    const icon = tile.querySelector(".hub-app-icon");
    if (!icon) {
      continue;
    }
    icon.classList.add("hub-app-icon--formed");
    icon.getAnimations?.().forEach((animation) => animation.cancel());
  }
};

const resetHubTiles = () => {
  for (const tile of getHubTiles()) {
    tile.querySelector(".hub-app-icon")?.classList.remove("hub-app-icon--formed");
  }
};

const showHubPanel = () => {
  showViewPanel("hub");
  prepareHubTiles();
  if (viewModal) {
    viewModal.classList.add("view-modal--hub-visible");
  }
  if (typeof clearEssenceNanoPresent === "function") {
    clearEssenceNanoPresent();
  }
};

const clearHubPanelChrome = () => {
  if (viewModal) {
    viewModal.classList.remove("view-modal--hub-visible");
  }
  const stage = document.querySelector(".hub-apps-stage");
  if (stage) {
    stage.classList.remove("hub-apps-stage--particles-only", "hub-apps-stage--switching");
  }
  resetHubTiles();
};

const hideHubAppsGridForCloseOutro = () => {
  document.querySelector(".hub-apps-stage")?.classList.add("hub-apps-stage--particles-only");
};

const waitHubCloseShellFadeMs = (ms = HUB_CLOSE_SHELL_FADE_MS) =>
  new Promise((resolve) => window.setTimeout(resolve, ms));

const beginHubCloseShellFade = () => {
  if (hubCloseShellFadeStarted || !viewModal) {
    return false;
  }
  hubCloseShellFadeStarted = true;
  if (typeof endViewSessionForHubRelease === "function") {
    endViewSessionForHubRelease();
  }
  hideHubAppsGridForCloseOutro();
  viewModal.classList.add("view-modal--instant-dismiss");
  viewModal.classList.remove("open");
  viewModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("view-modal-open");
  document.body.classList.add("view-hub-releasing");
  return true;
};

const hubCloseShellFadeActive = () => hubCloseShellFadeStarted;

const resetHubCloseShellFadeState = () => {
  hubCloseShellFadeStarted = false;
};

window.showHubPanel = showHubPanel;
window.clearHubPanelChrome = clearHubPanelChrome;
window.hideHubAppsGridForCloseOutro = hideHubAppsGridForCloseOutro;
window.beginHubCloseShellFade = beginHubCloseShellFade;
window.waitHubCloseShellFadeMs = waitHubCloseShellFadeMs;
window.hubCloseShellFadeActive = hubCloseShellFadeActive;
window.resetHubCloseShellFadeState = resetHubCloseShellFadeState;