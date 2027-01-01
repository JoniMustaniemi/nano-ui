let driveCachedFileId = null;
let driveCachedFileName = "";
let driveLibraryNextToken = "";
let driveLibraryLoading = false;
let driveLibrarySelectingId = null;
let driveClearInFlight = false;
let driveControlsBound = false;
let driveSourcesOpen = false;
let driveSourcesCloseTimer = null;
let driveCachedTruncated = false;
let driveAnswerRevealNode = null;
let driveParsedContextLoadId = 0;
let driveShellLayoutBound = false;
let driveShellResizeObserver = null;
let driveParsedContextExpanded = false;

const DRIVE_SOURCES_TRANSITION_MS = 260;
const DRIVE_LIBRARY_PAGE_SIZE = 50;
const DRIVE_THINKING_ROTATE_MS = 5600;
const DRIVE_THINKING_FADE_MS = 380;

let driveThinkingRotateTimer = null;
let driveThinkingFadeTimer = null;
let driveThinkingActiveLabel = null;

const pickDriveThinkingLabel = () =>
  typeof pickDriveAskPersonalityMessage === "function"
    ? pickDriveAskPersonalityMessage()
    : driveUiCopy().thinkingDrive || driveUiCopy().thinking;

const applyDriveThinkingLabel = (label, text) => {
  if (!label) {
    return;
  }
  label.textContent = String(text || "").trim() || pickDriveThinkingLabel();
  label.classList.add("drive-thinking-label--personality");
};

const rotateDriveThinkingLabel = () => {
  const label = driveThinkingActiveLabel;
  if (!label || !label.isConnected) {
    stopDriveThinkingRotation();
    return;
  }
  label.classList.add("is-fading");
  if (driveThinkingFadeTimer) {
    window.clearTimeout(driveThinkingFadeTimer);
  }
  driveThinkingFadeTimer = window.setTimeout(() => {
    driveThinkingFadeTimer = null;
    if (!driveThinkingActiveLabel || driveThinkingActiveLabel !== label) {
      return;
    }
    applyDriveThinkingLabel(label, pickDriveThinkingLabel());
    label.classList.remove("is-fading");
  }, DRIVE_THINKING_FADE_MS);
};

const startDriveThinkingRotation = (label) => {
  stopDriveThinkingRotation();
  if (!label) {
    return;
  }
  driveThinkingActiveLabel = label;
  applyDriveThinkingLabel(label, pickDriveThinkingLabel());
  driveThinkingRotateTimer = window.setInterval(rotateDriveThinkingLabel, DRIVE_THINKING_ROTATE_MS);
};

const stopDriveThinkingRotation = () => {
  if (driveThinkingRotateTimer) {
    window.clearInterval(driveThinkingRotateTimer);
    driveThinkingRotateTimer = null;
  }
  if (driveThinkingFadeTimer) {
    window.clearTimeout(driveThinkingFadeTimer);
    driveThinkingFadeTimer = null;
  }
  if (driveThinkingActiveLabel) {
    driveThinkingActiveLabel.classList.remove("is-fading", "drive-thinking-label--personality");
    driveThinkingActiveLabel = null;
  }
};

function driveUiCopy() {
  return typeof driveCopy === "function" ? driveCopy() : { thinking: "Thinking" };
}

function setDriveError(message) {
  if (!driveError) {
    return;
  }
  const text = String(message || "").trim();
  if (!text) {
    driveError.hidden = true;
    driveError.textContent = "";
    return;
  }
  driveError.hidden = false;
  driveError.textContent = text;
}

function setDriveLibraryStatus(message) {
  if (!driveLibraryStatus) {
    return;
  }
  const text = String(message || "").trim();
  if (!text) {
    driveLibraryStatus.hidden = true;
    driveLibraryStatus.textContent = "";
    driveLibraryStatus.classList.remove("drive-library-status--error");
    return;
  }
  driveLibraryStatus.hidden = false;
  driveLibraryStatus.textContent = text;
}

function setDriveLibraryStatusError(message) {
  if (!driveLibraryStatus) {
    return;
  }
  setDriveLibraryStatus(message);
  driveLibraryStatus.classList.add("drive-library-status--error");
}

const cancelDriveAnswerReveal = () => {
  if (driveAnswerRevealNode && typeof cancelRollingTextReveal === "function") {
    cancelRollingTextReveal(driveAnswerRevealNode);
  }
  driveAnswerRevealNode = null;
};

const drivePrefersReducedMotion = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function clearDriveThread() {
  if (!driveThread) {
    return;
  }
  stopDriveThinkingRotation();
  cancelDriveAnswerReveal();
  driveThread.innerHTML = "";
}

function collectDriveConversationContext() {
  if (!driveThread) {
    return "";
  }
  const turns = [...driveThread.querySelectorAll(".drive-turn")];
  const lines = [];
  for (const turn of turns.slice(-2)) {
    const userNode = turn.querySelector(".drive-message--user .drive-message-text");
    const assistantNode = turn.querySelector(
      ".drive-message--assistant .drive-message-text:not(.drive-message-text--pending)",
    );
    const userText = userNode?.textContent?.trim();
    const assistantText = assistantNode?.textContent?.trim();
    if (userText) {
      lines.push(`User: ${userText}`);
    }
    if (assistantText) {
      lines.push(`Assistant: ${assistantText}`);
    }
  }
  const joined = lines.join("\n");
  if (!joined) {
    return "";
  }
  return joined.length <= 2400 ? joined : joined.slice(-2400);
}

function scrollDriveThreadToEnd() {
  const wrap = driveThread?.parentElement;
  if (!wrap) {
    return;
  }
  wrap.scrollTop = wrap.scrollHeight;
}

function appendDriveTurn(question) {
  if (!driveThread) {
    return null;
  }
  const turn = document.createElement("div");
  turn.className = "drive-turn";

  const user = document.createElement("div");
  user.className = "drive-message drive-message--user";
  const userText = document.createElement("p");
  userText.className = "drive-message-text";
  userText.textContent = question;
  user.append(userText);

  const assistant = document.createElement("div");
  assistant.className = "drive-message drive-message--assistant";
  const assistantText = document.createElement("div");
  assistantText.className = "drive-message-text drive-message-text--pending";

  const thinking = document.createElement("span");
  thinking.className = "drive-thinking";
  thinking.setAttribute("aria-live", "polite");

  const thinkingLabel = document.createElement("span");
  thinkingLabel.className = "drive-thinking-label drive-thinking-label--personality";
  thinkingLabel.textContent = pickDriveThinkingLabel();

  const thinkingDots = document.createElement("span");
  thinkingDots.className = "drive-thinking-dots";
  thinkingDots.setAttribute("aria-hidden", "true");
  for (let index = 0; index < 3; index += 1) {
    thinkingDots.appendChild(document.createElement("span"));
  }

  const askProgress = document.createElement("div");
  askProgress.className = "drive-ask-progress";
  askProgress.hidden = true;

  const askProgressTitle = document.createElement("span");
  askProgressTitle.className = "drive-ask-progress-title";

  const askProgressBar = document.createElement("div");
  askProgressBar.className = "drive-ask-progress-bar";
  askProgressBar.hidden = true;
  const askProgressFill = document.createElement("span");
  askProgressFill.className = "drive-ask-progress-bar-fill";
  askProgressBar.append(askProgressFill);

  askProgress.append(askProgressTitle, askProgressBar);
  thinking.append(thinkingLabel, thinkingDots, askProgress);
  assistantText.append(thinking);
  assistantText.dataset.driveAskProgress = "1";
  assistant.append(assistantText);

  turn.append(user, assistant);
  driveThread.appendChild(turn);
  startDriveThinkingRotation(thinkingLabel);
  scrollDriveThreadToEnd();
  return assistantText;
}

const applyDriveTurnAssistantInstant = (assistantNode, content, { isError = false } = {}) => {
  if (assistantNode?.querySelector?.(".drive-thinking")) {
    stopDriveThinkingRotation();
  }
  assistantNode.textContent = content;
  assistantNode.classList.remove("drive-message-text--pending");
  if (isError) {
    assistantNode.classList.add("drive-message-text--error");
  } else {
    assistantNode.classList.remove("drive-message-text--error");
  }
  scrollDriveThreadToEnd();
};

function setDriveTurnAssistant(assistantNode, text, { isError = false, animate = true } = {}) {
  if (!assistantNode) {
    return;
  }
  const content = String(text || "").trim();
  cancelDriveAnswerReveal();
  if (!content || isError || !animate || drivePrefersReducedMotion()) {
    applyDriveTurnAssistantInstant(assistantNode, content, { isError });
    return;
  }
  if (typeof revealRollingText !== "function") {
    applyDriveTurnAssistantInstant(assistantNode, content, { isError: false });
    return;
  }
  stopDriveThinkingRotation();
  assistantNode.classList.remove("drive-message-text--pending", "drive-message-text--error");
  driveAnswerRevealNode = assistantNode;
  revealRollingText(assistantNode, content, {
    rollingClass: false,
    onStep: scrollDriveThreadToEnd,
    onComplete: () => {
      if (driveAnswerRevealNode === assistantNode) {
        driveAnswerRevealNode = null;
      }
      scrollDriveThreadToEnd();
    },
  });
}

function setDriveAskProgress(assistantNode, { phase = "", step = null, total = null } = {}) {
  if (!assistantNode) {
    return;
  }
  const thinking = assistantNode.querySelector(".drive-thinking");
  if (!thinking) {
    return;
  }
  const titleNode = thinking.querySelector(".drive-ask-progress-title");
  const bar = thinking.querySelector(".drive-ask-progress-bar");
  const fill = thinking.querySelector(".drive-ask-progress-bar-fill");
  const progressWrap = thinking.querySelector(".drive-ask-progress");
  const phaseId = String(phase || "").trim();
  const copy =
    typeof resolveDriveAskStateCopy === "function"
      ? resolveDriveAskStateCopy(phaseId)
      : { title: driveUiCopy().thinkingDrive, hint: "" };

  let detail = copy.hint || "";
  const chunkTemplate = driveUiCopy().askChunkHint;
  const chunkText =
    typeof formatDriveProgressChunk === "function"
      ? formatDriveProgressChunk(chunkTemplate, step, total)
      : "";
  if (chunkText) {
    detail = detail ? `${detail} ${chunkText}` : chunkText;
  }
  if (titleNode) {
    titleNode.textContent = detail;
  }
  if (progressWrap) {
    progressWrap.hidden = !phaseId;
  }
  const showBar =
    Number.isFinite(Number(step)) &&
    Number.isFinite(Number(total)) &&
    Number(total) > 0 &&
    phaseId === "answer_chunks";
  if (bar) {
    bar.hidden = !showBar;
  }
  if (fill && showBar) {
    const ratio = Math.min(1, Math.max(0, Number(step) / Number(total)));
    fill.style.width = `${Math.round(ratio * 100)}%`;
  } else if (fill) {
    fill.style.width = "0%";
  }
}

function syncDriveFilePickerLabel(hasFile) {
  const copy = driveUiCopy();
  if (!driveOpenSourcesLabel) {
    return;
  }
  driveOpenSourcesLabel.textContent = hasFile ? copy.changeFile : copy.chooseFile;
  if (driveOpenSources) {
    driveOpenSources.setAttribute(
      "aria-label",
      hasFile ? copy.changeFileAria : copy.chooseFileAria,
    );
  }
}

function syncDriveClearButton() {
  if (!driveClearCache) {
    return;
  }
  const hasFile = hasDriveCacheSelected();
  driveClearCache.hidden = !hasFile;
  const busy = driveClearInFlight || driveLibrarySelectingId !== null;
  driveClearCache.disabled = !hasFile || busy;
}

function hasDriveCacheSelected() {
  return Boolean(driveCachedFileId);
}

function syncDriveAskButton() {
  if (!driveAskButton || !driveQuestionInput) {
    return;
  }
  const question = driveQuestionInput.value.trim();
  const busy = typeof isBusy === "function" ? isBusy() : false;
  driveAskButton.disabled =
    !question || !hasDriveCacheSelected() || busy || reconnectInProgress || driveClearInFlight;
}

const driveUiSnapshot = () => ({
  fileId: driveCachedFileId,
  fileName: driveCachedFileName,
  truncated: driveCachedTruncated,
  sourcesOpen: driveSourcesOpen,
  processing: viewPanelDrive?.classList.contains("drive-file-processing") ?? false,
  debugOpen: driveParsedContextExpanded,
});

const isDriveParsedContextExpanded = () => driveParsedContextExpanded;

const syncDriveParsedContextLayout = () => {
  const shell = viewPanelDrive?.querySelector(".drive-shell");
  if (shell) {
    shell.classList.toggle("drive-shell--debug-expanded", driveParsedContextExpanded);
  }
  if (driveParsedContext) {
    driveParsedContext.classList.toggle("drive-parsed-context--expanded", driveParsedContextExpanded);
  }
  if (driveParsedContextPanels) {
    driveParsedContextPanels.hidden = !driveParsedContextExpanded;
  }
  if (driveParsedContextToggle) {
    driveParsedContextToggle.setAttribute(
      "aria-expanded",
      driveParsedContextExpanded ? "true" : "false",
    );
  }
};

const setDriveParsedContextExpanded = (expanded, { load = true } = {}) => {
  const next = Boolean(expanded);
  if (driveParsedContextExpanded === next) {
    syncDriveParsedContextLayout();
    return;
  }
  driveParsedContextExpanded = next;
  syncDriveParsedContextLayout();
  if (next && load) {
    void refreshDriveParsedContext();
  }
  requestAnimationFrame(() => {
    scrollDriveThreadToEnd();
  });
};

const toggleDriveParsedContextExpanded = () => {
  setDriveParsedContextExpanded(!driveParsedContextExpanded);
};

const syncDriveThreadEmptyHint = () => {
  if (!driveThread) {
    return;
  }
  const copy = driveUiCopy();
  const hint = hasDriveCacheSelected()
    ? copy.threadEmpty || "What would you like to know about this file?"
    : copy.threadEmptyNoFile || "Choose a file to start chatting about it.";
  driveThread.dataset.emptyHint = hint;
};

const syncDriveChrome = () => {
  syncDriveFilePickerLabel(hasDriveCacheSelected());
  syncDriveClearButton();
  syncDriveAskButton();
  syncDriveParsedContextChrome();
  syncDriveThreadEmptyHint();
  if (viewPanelDrive) {
    viewPanelDrive.classList.toggle("drive--no-file", !hasDriveCacheSelected());
  }
  return driveUiSnapshot();
};

const bindDriveShellLayout = () => {
  if (driveShellLayoutBound || !viewPanelDrive) {
    return;
  }
  const shell = viewPanelDrive.querySelector(".drive-shell");
  if (!shell || typeof ResizeObserver === "undefined") {
    return;
  }
  driveShellLayoutBound = true;
  driveShellResizeObserver = new ResizeObserver(() => {
    scrollDriveThreadToEnd();
  });
  driveShellResizeObserver.observe(shell);
};

function driveMimeProgressHint(mime) {
  const type = String(mime || "").trim().toLowerCase();
  if (type.includes("pdf")) {
    return "pdf";
  }
  if (type.includes("spreadsheet")) {
    return "sheet";
  }
  return "";
}

const setDriveProcessingState = ({ phase = "transfer", step = null, total = null, mimeHint = "" } = {}) => {
  const phaseId = String(phase || "transfer").trim() || "transfer";
  const railStep =
    typeof driveNormalizePhaseToRail === "function"
      ? driveNormalizePhaseToRail(phaseId)
      : "transfer";
  const railIndex = typeof driveRailIndex === "function" ? driveRailIndex(railStep) : 0;
  const copy =
    typeof resolveDriveProcessingStateCopy === "function"
      ? resolveDriveProcessingStateCopy(phaseId, { mimeHint })
      : driveUiCopy().processingPhases?.[0];

  if (driveProcessingCard) {
    driveProcessingCard.dataset.phase = phaseId;
  }
  if (driveProcessingTitle) {
    driveProcessingTitle.textContent = copy?.title || driveUiCopy().processingFile;
  }
  if (driveProcessingHint) {
    let hint = copy?.hint || driveUiCopy().processingHint;
    const chunkTemplate = driveUiCopy().processingChunkHint;
    const chunkText =
      typeof formatDriveProgressChunk === "function"
        ? formatDriveProgressChunk(chunkTemplate, step, total)
        : "";
    if (chunkText) {
      hint = `${hint} ${chunkText}`;
    }
    driveProcessingHint.textContent = hint;
  }
  if (driveProcessingRail) {
    driveProcessingRail.querySelectorAll("[data-rail-step]").forEach((node) => {
      const stepId = node.dataset.railStep || "";
      const index = typeof driveRailIndex === "function" ? driveRailIndex(stepId) : 0;
      node.classList.toggle("is-complete", index < railIndex);
      node.classList.toggle("is-active", index === railIndex);
    });
  }
  const ring = driveProcessingOverlay?.querySelector(".drive-processing-orbit-ring-progress");
  if (ring) {
    const circumference = 2 * Math.PI * 28;
    const railSteps = typeof DRIVE_RAIL_ORDER !== "undefined" ? DRIVE_RAIL_ORDER.length : 2;
    const progress = (railIndex + 1) / railSteps;
    ring.style.strokeDasharray = `${circumference}`;
    ring.style.strokeDashoffset = `${circumference * (1 - progress)}`;
  }
};

const setDriveProcessingOverlay = (visible, { fileName = "", mimeHint = "" } = {}) => {
  setDriveProcessingState({ phase: "transfer", mimeHint });
  const name = String(fileName || "").trim();
  if (driveProcessingFile) {
    if (name) {
      driveProcessingFile.hidden = false;
      driveProcessingFile.textContent = name;
    } else {
      driveProcessingFile.hidden = true;
      driveProcessingFile.textContent = "";
    }
  }
  if (viewPanelDrive) {
    viewPanelDrive.classList.toggle("drive-file-processing", Boolean(visible));
  }
  if (driveProcessingOverlay) {
    driveProcessingOverlay.hidden = !visible;
    driveProcessingOverlay.setAttribute("aria-busy", visible ? "true" : "false");
  }
};

const driveParsedContextDebugVisible = () =>
  typeof isDebugModeEnabled === "function" && isDebugModeEnabled() && hasDriveCacheSelected();

const formatDriveCachedCharCount = (template, count) =>
  String(template || "").replace("{count}", String(Number(count) || 0));

const driveDebugLineLooksLikeHeading = (line) => {
  const trimmed = String(line || "").trim();
  if (trimmed.length < 4 || trimmed.length > 80) {
    return false;
  }
  const letters = trimmed.replace(/[^A-Za-zÀ-ÿ]/g, "");
  if (letters.length < 4) {
    return false;
  }
  const upper = letters.replace(/[^A-ZÀ-ÖØ-Þ]/g, "").length;
  return upper / letters.length >= 0.72;
};

const formatDriveDebugDisplayText = (text) => {
  let body = String(text || "").replace(/\r\n?/g, "\n").trim();
  if (!body) {
    return "";
  }

  body = body.replace(/\s*\.{3,}\s*/g, " — ");

  const lines = body.split("\n").map((line) => line.replace(/[ \t]+/g, " ").trim());
  const withHeadingGaps = [];
  for (const line of lines) {
    if (!line) {
      continue;
    }
    if (driveDebugLineLooksLikeHeading(line)) {
      if (withHeadingGaps.length > 0 && withHeadingGaps[withHeadingGaps.length - 1] !== "") {
        withHeadingGaps.push("");
      }
      withHeadingGaps.push(line);
      withHeadingGaps.push("");
      continue;
    }
    withHeadingGaps.push(line);
  }
  body = withHeadingGaps.join("\n");

  body = body
    .replace(/([^\n])\n([^\n])/g, "$1 $2")
    .replace(/[ \t]{2,}/g, " ");

  body = body.replace(/(?<=[a-z),])\s+(\d{1,3})\s+(?=[A-Z])/g, "\n\n$1. ");

  return body.replace(/\n{3,}/g, "\n\n").trim();
};

const formatDriveCachedTextMeta = (copy, charCount, truncated) => {
  const count = Number(charCount) || 0;
  if (!count) {
    return truncated
      ? copy.cachedTextCharCountTruncated?.replace("{count}", "0") ||
          "Clipped on the Pi (Q&A does not see the whole file)"
      : "";
  }
  const template = truncated
    ? copy.cachedTextCharCountTruncated || copy.cachedTextCharCount
    : copy.cachedTextCharCount;
  return formatDriveCachedCharCount(template, count);
};

const setDriveParsedContextMetaLine = (node, text) => {
  if (!node) {
    return;
  }
  const value = String(text || "").trim();
  if (!value) {
    node.hidden = true;
    node.textContent = "";
    return;
  }
  node.hidden = false;
  node.textContent = value;
};

function syncDriveParsedContextChrome() {
  if (!driveParsedContext) {
    return;
  }
  const copy = driveUiCopy();
  if (driveParsedContextLabel) {
    driveParsedContextLabel.textContent = copy.cachedTextDebugSummary || "Cached file text";
  }
  const show = driveParsedContextDebugVisible();
  driveParsedContext.hidden = !show;
  if (show) {
    syncDriveParsedContextLayout();
    return;
  }
  setDriveParsedContextExpanded(false, { load: false });
  if (driveParsedContextBody) {
    driveParsedContextBody.textContent = "";
  }
  setDriveParsedContextMetaLine(driveParsedContextMeta, "");
}

async function refreshDriveParsedContext() {
  if (!driveParsedContextDebugVisible() || !isDriveParsedContextExpanded()) {
    return;
  }
  if (typeof fetchDriveCacheContent !== "function") {
    return;
  }
  const loadId = ++driveParsedContextLoadId;
  const copy = driveUiCopy();
  if (driveParsedContextBody) {
    driveParsedContextBody.textContent = copy.cachedTextLoading || "Loading…";
  }
  try {
    const payload = await fetchDriveCacheContent();
    if (loadId !== driveParsedContextLoadId) {
      return;
    }
    if (!driveParsedContextBody) {
      return;
    }
    if (!payload?.text) {
      driveParsedContextBody.textContent = copy.cachedTextEmpty || "No cached text.";
      setDriveParsedContextMetaLine(driveParsedContextMeta, "");
      return;
    }
    const rawText = String(payload.text || "");
    const formatted = formatDriveDebugDisplayText(rawText);
    driveParsedContextBody.textContent = formatted || rawText.trim() || rawText;
    const truncated = Boolean(payload.truncated || driveCachedTruncated);
    setDriveParsedContextMetaLine(
      driveParsedContextMeta,
      formatDriveCachedTextMeta(copy, payload.charCount, truncated),
    );
  } catch (loadError) {
    if (loadId !== driveParsedContextLoadId) {
      return;
    }
    const message = loadError.message || copy.cachedTextLoadFailed || copy.cacheReadFailed;
    if (driveParsedContextBody) {
      driveParsedContextBody.textContent = message;
    }
    setDriveParsedContextMetaLine(driveParsedContextMeta, "");
  }
}

function applyDriveCacheToTitle(meta) {
  if (!driveFileTitle) {
    return;
  }
  const name = String(meta?.name || meta?.file_id || "").trim();
  const fileId = String(meta?.file_id || meta?.id || "").trim();
  const copy = driveUiCopy();
  if (!fileId) {
    driveCachedFileId = null;
    driveCachedFileName = "";
    driveCachedTruncated = false;
    driveFileTitle.textContent = copy.noFileSelected;
    driveFileTitle.title = copy.selectedFileTitle;
    driveFileTitle.classList.add("drive-file-title--empty");
    syncDriveChrome();
    return;
  }
  driveCachedFileId = fileId;
  driveCachedFileName = name || copy.selectedFile;
  driveCachedTruncated = Boolean(meta?.truncated);
  driveFileTitle.textContent = driveCachedFileName;
  driveFileTitle.title = driveCachedFileName;
  driveFileTitle.classList.remove("drive-file-title--empty");
  syncDriveChrome();
  if (isDriveParsedContextExpanded()) {
    void refreshDriveParsedContext();
  }
}

function formatDriveMimeLabel(mime) {
  const copy = driveUiCopy();
  const type = String(mime || "").trim();
  if (!type) {
    return copy.mimeFile;
  }
  if (type.includes("spreadsheet")) {
    return copy.mimeSpreadsheet;
  }
  if (type.includes("document")) {
    return copy.mimeDocument;
  }
  if (type.includes("presentation")) {
    return copy.mimePresentation;
  }
  if (type.includes("pdf")) {
    return copy.mimePdf;
  }
  if (type.startsWith("text/")) {
    return copy.mimeText;
  }
  return copy.mimeFile;
}

function renderDriveLibraryList(files, { append = false } = {}) {
  if (!driveLibraryList) {
    return;
  }
  if (!append) {
    driveLibraryList.innerHTML = "";
  }
  if (!append && files.length === 0) {
    const empty = document.createElement("p");
    empty.className = "drive-library-empty";
    empty.textContent = driveUiCopy().libraryEmpty;
    driveLibraryList.appendChild(empty);
    return;
  }
  for (const file of files) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "drive-library-item";
    item.dataset.driveFileId = file.id;
    if (file.mime_type) {
      item.dataset.driveMime = file.mime_type;
    }
    item.setAttribute("role", "option");
    item.classList.toggle("active", file.id === driveCachedFileId);
    item.disabled = driveLibrarySelectingId === file.id;

    const title = document.createElement("span");
    title.className = "drive-library-item-name";
    title.textContent = file.name;

    const meta = document.createElement("span");
    meta.className = "drive-library-item-meta";
    meta.textContent = formatDriveMimeLabel(file.mime_type);

    item.append(title, meta);
    driveLibraryList.appendChild(item);
  }
}

function syncDriveLibraryMoreButton() {
  if (!driveLibraryMore) {
    return;
  }
  driveLibraryMore.hidden = !driveLibraryNextToken;
  driveLibraryMore.disabled = driveLibraryLoading;
}

async function loadDriveLibraryPage({ append = false } = {}) {
  if (driveLibraryLoading || typeof fetchDriveLibrary !== "function") {
    return;
  }
  driveLibraryLoading = true;
  syncDriveLibraryMoreButton();
  if (!append) {
    setDriveLibraryStatus(driveUiCopy().libraryLoading);
  }
  try {
    const pageToken = append ? driveLibraryNextToken : "";
    const { files, nextPageToken } = await fetchDriveLibrary({
      pageToken,
      pageSize: DRIVE_LIBRARY_PAGE_SIZE,
    });
    driveLibraryNextToken = nextPageToken;
    renderDriveLibraryList(files, { append });
    setDriveLibraryStatus("");
    syncDriveLibraryMoreButton();
  } catch (libraryError) {
    setDriveLibraryStatusError(libraryError.message || driveUiCopy().libraryLoadFailed);
    if (!append && driveLibraryList) {
      driveLibraryList.innerHTML = "";
    }
  } finally {
    driveLibraryLoading = false;
    syncDriveLibraryMoreButton();
  }
}

async function selectDriveLibraryFile(fileId) {
  const id = String(fileId || "").trim();
  if (!id || typeof putDriveCache !== "function") {
    return;
  }
  const changed = id !== driveCachedFileId;
  const libraryItem = driveLibraryList?.querySelector(`[data-drive-file-id="${id}"]`);
  const pendingName =
    libraryItem?.querySelector(".drive-library-item-name")?.textContent?.trim() || "";
  const mimeHint = driveMimeProgressHint(libraryItem?.dataset?.driveMime || "");
  if (changed) {
    clearDriveThread();
    setDriveError("");
    if (driveQuestionInput) {
      driveQuestionInput.value = "";
    }
    syncDriveAskButton();
    if (driveFileTitle && pendingName) {
      driveFileTitle.textContent = pendingName;
      driveFileTitle.classList.remove("drive-file-title--empty");
    }
  }
  driveLibrarySelectingId = id;
  if (driveLibraryList) {
    driveLibraryList.querySelectorAll("[data-drive-file-id]").forEach((node) => {
      node.disabled = node.dataset.driveFileId === id;
    });
  }
  setDriveLibraryStatus(driveUiCopy().libraryDownloading);
  setDriveProcessingOverlay(true, { fileName: pendingName, mimeHint });
  closeDriveSourcesDrawer();
  syncDriveClearButton();
  syncDriveAskButton();
  try {
    const meta = await putDriveCache(id);
    setDriveProcessingState({ phase: "ready", mimeHint });
    setDriveLibraryStatus("");
    setDriveError("");
    applyDriveCacheToTitle(meta);
    if (driveQuestionInput) {
      driveQuestionInput.focus();
    }
  } catch (cacheError) {
    setDriveLibraryStatusError(cacheError.message || driveUiCopy().cacheFailed);
    if (changed) {
      void refreshDriveCacheFromServer();
    }
  } finally {
    setDriveProcessingOverlay(false);
    driveLibrarySelectingId = null;
    if (driveLibraryList) {
      driveLibraryList.querySelectorAll("[data-drive-file-id]").forEach((node) => {
        node.disabled = false;
        node.classList.toggle("active", node.dataset.driveFileId === driveCachedFileId);
      });
    }
    syncDriveChrome();
  }
}

async function clearDriveSelection() {
  if (!hasDriveCacheSelected() || driveClearInFlight || driveLibrarySelectingId !== null) {
    return;
  }
  if (typeof deleteDriveCache !== "function") {
    return;
  }
  driveClearInFlight = true;
  syncDriveChrome();
  try {
    await deleteDriveCache();
    applyDriveCacheToTitle(null);
    clearDriveThread();
    setDriveError("");
    if (driveLibraryList) {
      driveLibraryList.querySelectorAll("[data-drive-file-id]").forEach((node) => {
        node.classList.remove("active");
      });
    }
    syncDriveChrome();
  } catch (clearError) {
    setDriveError(clearError.message || driveUiCopy().cacheFailed);
  } finally {
    driveClearInFlight = false;
    syncDriveChrome();
  }
}

function finishDriveSourcesClose() {
  if (driveSourcesOpen) {
    return;
  }
  if (driveSourcesBackdrop) {
    driveSourcesBackdrop.hidden = true;
  }
  if (driveSourcesDrawer) {
    driveSourcesDrawer.hidden = true;
  }
  driveSourcesCloseTimer = null;
}

function setDriveSourcesOpen(open) {
  const next = Boolean(open);
  if (driveSourcesCloseTimer) {
    clearTimeout(driveSourcesCloseTimer);
    driveSourcesCloseTimer = null;
  }

  if (next) {
    driveSourcesOpen = true;
    if (driveSourcesBackdrop) {
      driveSourcesBackdrop.hidden = false;
    }
    if (driveSourcesDrawer) {
      driveSourcesDrawer.hidden = false;
    }
    if (driveOpenSources) {
      driveOpenSources.setAttribute("aria-expanded", "true");
    }
    driveLibraryNextToken = "";
    if (viewPanelDrive) {
      viewPanelDrive.classList.remove("drive-sources-open");
      void driveSourcesDrawer?.offsetWidth;
      requestAnimationFrame(() => {
        viewPanelDrive.classList.add("drive-sources-open");
        void loadDriveLibraryPage({ append: false });
      });
    }
    return;
  }

  driveSourcesOpen = false;
  if (driveOpenSources) {
    driveOpenSources.setAttribute("aria-expanded", "false");
  }
  if (viewPanelDrive) {
    viewPanelDrive.classList.remove("drive-sources-open");
  }
  driveSourcesCloseTimer = setTimeout(finishDriveSourcesClose, DRIVE_SOURCES_TRANSITION_MS);
}

function toggleDriveSourcesDrawer() {
  setDriveSourcesOpen(!driveSourcesOpen);
}

function closeDriveSourcesDrawer() {
  setDriveSourcesOpen(false);
}

async function refreshDriveCacheFromServer() {
  if (typeof getDriveCache !== "function") {
    return;
  }
  try {
    const meta = await getDriveCache();
    if (!meta) {
      applyDriveCacheToTitle(null);
      return;
    }
    applyDriveCacheToTitle(meta);
  } catch (cacheError) {
    setDriveError(cacheError.message || driveUiCopy().cacheReadFailed);
    applyDriveCacheToTitle(null);
  }
  syncDriveChrome();
}

function bindDriveControls() {
  if (driveControlsBound) {
    return;
  }
  driveControlsBound = true;

  if (driveClearCache) {
    driveClearCache.addEventListener("click", () => {
      void clearDriveSelection();
    });
  }
  if (driveOpenSources) {
    driveOpenSources.addEventListener("click", () => {
      toggleDriveSourcesDrawer();
    });
  }
  if (driveCloseSources) {
    driveCloseSources.addEventListener("click", () => {
      closeDriveSourcesDrawer();
    });
  }
  if (driveSourcesBackdrop) {
    driveSourcesBackdrop.addEventListener("click", () => {
      closeDriveSourcesDrawer();
    });
  }

  if (driveLibraryList) {
    driveLibraryList.addEventListener("click", (event) => {
      const button = event.target.closest("[data-drive-file-id]");
      if (!button || button.disabled) {
        return;
      }
      void selectDriveLibraryFile(button.dataset.driveFileId);
    });
  }

  if (driveLibraryMore) {
    driveLibraryMore.addEventListener("click", () => {
      void loadDriveLibraryPage({ append: true });
    });
  }

  if (driveQuestionInput) {
    driveQuestionInput.addEventListener("input", syncDriveAskButton);
    driveQuestionInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        if (!driveAskButton?.disabled) {
          void submitDriveQuestion();
        }
      }
    });
  }

  if (driveAskButton) {
    driveAskButton.addEventListener("click", () => {
      void submitDriveQuestion();
    });
  }

  if (driveParsedContextToggle) {
    driveParsedContextToggle.addEventListener("click", () => {
      toggleDriveParsedContextExpanded();
    });
  }

  bindDriveShellLayout();

  if (viewModalPanel) {
    viewModalPanel.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape" && driveSourcesOpen) {
          event.preventDefault();
          event.stopPropagation();
          closeDriveSourcesDrawer();
        }
      },
      true,
    );
  }
}

async function submitDriveQuestion() {
  if (!driveQuestionInput) {
    return;
  }
  const question = driveQuestionInput.value.trim();
  if (!question) {
    return;
  }
  if (!hasDriveCacheSelected()) {
    setDriveError(driveUiCopy().chooseBeforeAsk);
    return;
  }
  setDriveError("");
  driveQuestionInput.value = "";
  syncDriveAskButton();

  const conversationContext = collectDriveConversationContext();
  const assistantNode = appendDriveTurn(question);
  setDriveAskProgress(assistantNode, { phase: "starting" });
  suppressWorkingResponse = true;
  requestInFlight = true;
  if (typeof renderState === "function") {
    renderState();
  }
  syncDriveAskButton();

  try {
    const answerText = await postDriveAsk(question, {
      conversationContext,
      onProgress: (status) => {
        setDriveAskProgress(assistantNode, {
          phase: status?.phase || status?.status,
          step: status?.step,
          total: status?.total,
        });
      },
    });
    if (!answerText) {
      setDriveTurnAssistant(assistantNode, driveUiCopy().noAnswer, { animate: false });
      return;
    }
    setDriveTurnAssistant(assistantNode, answerText);
  } catch (chatError) {
    const errorText = chatError.message || driveUiCopy().reachNanoFailed;
    setDriveTurnAssistant(assistantNode, errorText, { isError: true, animate: false });
    setDriveError(errorText);
  } finally {
    requestInFlight = false;
    suppressWorkingResponse = false;
    if (typeof renderState === "function") {
      renderState();
    }
    syncDriveAskButton();
    if (driveQuestionInput) {
      driveQuestionInput.focus();
    }
  }
}

async function loadDriveView() {
  if (typeof getDriveCache !== "function" || typeof postDriveAsk !== "function") {
    throw new Error(driveUiCopy().uiLoadFailed);
  }
  bindDriveControls();
  setDriveError("");
  setDriveLibraryStatus("");
  clearDriveThread();
  closeDriveSourcesDrawer();
  driveLibraryNextToken = "";
  syncDriveChrome();
  await refreshDriveCacheFromServer();
  if (driveQuestionInput) {
    driveQuestionInput.focus();
  }
}

window.loadDriveView = loadDriveView;
window.submitDriveQuestion = submitDriveQuestion;
window.closeDriveSourcesDrawer = closeDriveSourcesDrawer;
window.clearDriveSelection = clearDriveSelection;
window.syncDriveClearButton = syncDriveClearButton;
window.syncDriveParsedContextChrome = syncDriveParsedContextChrome;
window.syncDriveChrome = syncDriveChrome;
window.refreshDriveParsedContext = refreshDriveParsedContext;