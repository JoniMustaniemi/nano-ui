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
let driveCachedNormalizationApplied = false;
let driveCachedNormalizationMethod = "";
let driveCachedNormalizationError = "";

const DRIVE_SOURCES_TRANSITION_MS = 260;
const DRIVE_LIBRARY_PAGE_SIZE = 50;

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

function clearDriveThread() {
  if (!driveThread) {
    return;
  }
  driveThread.innerHTML = "";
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
  thinkingLabel.className = "drive-thinking-label";
  thinkingLabel.textContent = driveUiCopy().thinkingDrive || driveUiCopy().thinking;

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
  scrollDriveThreadToEnd();
  return assistantText;
}

function setDriveTurnAssistant(assistantNode, text, { isError = false } = {}) {
  if (!assistantNode) {
    return;
  }
  assistantNode.textContent = String(text || "").trim();
  assistantNode.classList.remove("drive-message-text--pending");
  if (isError) {
    assistantNode.classList.add("drive-message-text--error");
  } else {
    assistantNode.classList.remove("drive-message-text--error");
  }
  scrollDriveThreadToEnd();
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

  const label = thinking.querySelector(".drive-thinking-label");
  if (label) {
    label.textContent = copy.title || driveUiCopy().thinkingDrive || driveUiCopy().thinking;
  }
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
  const showBar =
    Number.isFinite(Number(step)) &&
    Number.isFinite(Number(total)) &&
    Number(total) > 0 &&
    (phaseId === "model_chunks" || phaseId === "model_merge" || phaseId === "model_retry");
  if (driveProcessingBar) {
    driveProcessingBar.hidden = !showBar;
  }
  if (driveProcessingBarFill && showBar) {
    const ratio = Math.min(1, Math.max(0, Number(step) / Number(total)));
    driveProcessingBarFill.style.width = `${Math.round(ratio * 100)}%`;
  } else if (driveProcessingBarFill) {
    driveProcessingBarFill.style.width = "0%";
  }
  const ring = driveProcessingOverlay?.querySelector(".drive-processing-orbit-ring-progress");
  if (ring) {
    const circumference = 2 * Math.PI * 28;
    const progress = (railIndex + 1) / 4;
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

const clearDriveParsedContext = () => {
  driveCachedTruncated = false;
  driveCachedNormalizationApplied = false;
  driveCachedNormalizationMethod = "";
  driveCachedNormalizationError = "";
  if (driveParsedContext) {
    driveParsedContext.hidden = true;
    driveParsedContext.open = false;
  }
  if (driveParsedContextRawBody) {
    driveParsedContextRawBody.textContent = "";
  }
  if (driveParsedContextTidyBody) {
    driveParsedContextTidyBody.textContent = "";
  }
  if (driveParsedContextRawMeta) {
    driveParsedContextRawMeta.hidden = true;
    driveParsedContextRawMeta.textContent = "";
  }
  if (driveParsedContextTidyMeta) {
    driveParsedContextTidyMeta.hidden = true;
    driveParsedContextTidyMeta.textContent = "";
  }
  if (driveParsedContextBadge) {
    driveParsedContextBadge.hidden = true;
  }
  if (driveParsedContextMeta) {
    driveParsedContextMeta.hidden = true;
    driveParsedContextMeta.textContent = "";
  }
  if (driveParsedContextOrganized) {
    driveParsedContextOrganized.hidden = true;
  }
};

function formatDriveTidyStatus(copy) {
  const method = String(driveCachedNormalizationMethod || "").trim();
  const err = String(driveCachedNormalizationError || "").trim();
  if (method === "llm_document" && driveCachedNormalizationApplied) {
    return copy.parsedContextTidyFormatted || "Formatted (model)";
  }
  if (method === "rules_only") {
    const base = copy.parsedContextTidyStructured || "Structured (rules)";
    return err ? `${base}: ${err}` : base;
  }
  if (!driveCachedNormalizationApplied) {
    const base = copy.parsedContextTidyFailed || "Tidy failed";
    return err ? `${base}: ${err}` : copy.parsedContextTidySkipped || base;
  }
  return "";
}

const syncDriveParsedContextChrome = ({
  truncated = false,
  charCount = null,
} = {}) => {
  const copy = driveUiCopy();
  if (driveParsedContextLabel) {
    driveParsedContextLabel.textContent = copy.parsedContextLabel || "Parsed context";
  }
  if (driveParsedContextBadge) {
    driveParsedContextBadge.hidden = !truncated;
    if (truncated) {
      driveParsedContextBadge.textContent = copy.parsedContextTruncated || "Truncated";
    }
  }
  if (driveParsedContextMeta) {
    const count = typeof charCount === "number" && Number.isFinite(charCount) ? charCount : null;
    if (count === null) {
      driveParsedContextMeta.hidden = true;
      driveParsedContextMeta.textContent = "";
    } else {
      driveParsedContextMeta.hidden = false;
      driveParsedContextMeta.textContent = `${count.toLocaleString()} ${copy.parsedContextChars || "chars"}`;
    }
  }
  if (driveParsedContextOrganized) {
    const statusText = formatDriveTidyStatus(copy);
    driveParsedContextOrganized.hidden = !statusText;
    if (statusText) {
      driveParsedContextOrganized.textContent = statusText;
      driveParsedContextOrganized.classList.remove("drive-parsed-context-organized--pill");
    }
  }
};

const setDriveParsedPanelMeta = (element, charCount, copy) => {
  if (!element) {
    return;
  }
  const count = typeof charCount === "number" && Number.isFinite(charCount) ? charCount : null;
  if (count === null) {
    element.hidden = true;
    element.textContent = "";
    return;
  }
  element.hidden = false;
  element.textContent = `${count.toLocaleString()} ${copy.parsedContextChars || "chars"}`;
};

const refreshDriveParsedContext = async ({ truncatedHint = null } = {}) => {
  if (!hasDriveCacheSelected()) {
    clearDriveParsedContext();
    return;
  }
  if (typeof fetchDriveCacheContent !== "function" || typeof fetchDriveCacheRawContent !== "function") {
    return;
  }
  if (driveParsedContext) {
    driveParsedContext.hidden = false;
  }
  const copy = driveUiCopy();
  if (driveParsedContextRawLabel) {
    driveParsedContextRawLabel.textContent = copy.parsedContextOriginalLabel || "Original extracted";
  }
  if (driveParsedContextTidyLabel) {
    driveParsedContextTidyLabel.textContent = copy.parsedContextTidyLabel || "LLM tidied (Q&A)";
  }
  const loadingText = copy.parsedContextLoadFailed || "Loading…";
  if (driveParsedContextRawBody) {
    driveParsedContextRawBody.textContent = loadingText;
  }
  if (driveParsedContextTidyBody) {
    driveParsedContextTidyBody.textContent = loadingText;
  }
  try {
    const [rawPayload, tidyPayload] = await Promise.all([
      fetchDriveCacheRawContent(),
      fetchDriveCacheContent(),
    ]);
    if (!rawPayload || !tidyPayload) {
      clearDriveParsedContext();
      return;
    }
    const truncated = Boolean(
      truncatedHint || rawPayload.truncated || tidyPayload.truncated || driveCachedTruncated,
    );
    syncDriveParsedContextChrome({
      truncated,
      charCount: tidyPayload.charCount,
    });
    const emptyText = copy.parsedContextEmpty || "(empty)";
    if (driveParsedContextRawBody) {
      const rawText = String(rawPayload.text || "").trim();
      driveParsedContextRawBody.textContent = rawText || emptyText;
    }
    if (driveParsedContextTidyBody) {
      const tidyText = String(tidyPayload.text || "").trim();
      driveParsedContextTidyBody.textContent = tidyText || emptyText;
    }
    setDriveParsedPanelMeta(driveParsedContextRawMeta, rawPayload.charCount, copy);
    if (driveParsedContextTidyMeta) {
      const count = tidyPayload.charCount;
      const charsLabel =
        typeof count === "number" && Number.isFinite(count)
          ? `${count.toLocaleString()} ${copy.parsedContextChars || "chars"}`
          : "";
      if (!driveCachedNormalizationApplied) {
        const statusText = formatDriveTidyStatus(copy);
        const skipped = statusText || copy.parsedContextTidySkipped || "LLM tidy was not applied; same as original.";
        driveParsedContextTidyMeta.hidden = false;
        driveParsedContextTidyMeta.textContent = charsLabel ? `${charsLabel}. ${skipped}` : skipped;
      } else {
        setDriveParsedPanelMeta(driveParsedContextTidyMeta, count, copy);
      }
    }
  } catch (loadError) {
    const message = loadError.message || copy.parsedContextLoadFailed || "Could not load cached text.";
    if (driveParsedContextRawBody) {
      driveParsedContextRawBody.textContent = message;
    }
    if (driveParsedContextTidyBody) {
      driveParsedContextTidyBody.textContent = message;
    }
  }
};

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
    driveCachedNormalizationApplied = false;
    driveCachedNormalizationMethod = "";
    driveCachedNormalizationError = "";
    driveFileTitle.textContent = copy.noFileSelected;
    driveFileTitle.classList.add("drive-file-title--empty");
    syncDriveFilePickerLabel(false);
    syncDriveClearButton();
    clearDriveParsedContext();
    return;
  }
  driveCachedFileId = fileId;
  driveCachedFileName = name || copy.selectedFile;
  driveCachedTruncated = Boolean(meta?.truncated);
  driveCachedNormalizationApplied = Boolean(meta?.normalization_applied);
  driveCachedNormalizationMethod = String(meta?.normalization_method || "").trim();
  driveCachedNormalizationError = String(meta?.normalization_error || "").trim();
  driveFileTitle.textContent = driveCachedFileName;
  driveFileTitle.classList.remove("drive-file-title--empty");
  syncDriveFilePickerLabel(true);
  syncDriveClearButton();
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
    clearDriveParsedContext();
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
  const onCacheProgress = (cacheMeta) => {
    const phase = cacheMeta?.normalization_phase || (cacheMeta?.normalization_pending ? "queued" : "");
    setDriveProcessingState({
      phase: phase || "queued",
      step: cacheMeta?.normalization_step,
      total: cacheMeta?.normalization_total,
      mimeHint,
    });
  };
  try {
    let meta = await putDriveCache(id);
    onCacheProgress(meta);
    if (meta?.normalization_pending) {
      setDriveLibraryStatus(driveUiCopy().processingFile);
      if (typeof waitForDriveCacheNormalization === "function") {
        meta = await waitForDriveCacheNormalization({
          fileId: meta.file_id,
          cachedAt: meta.cached_at,
          onProgress: onCacheProgress,
        });
      }
    }
    setDriveError("");
    applyDriveCacheToTitle(meta);
    await refreshDriveParsedContext({ truncatedHint: meta?.truncated });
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
    syncDriveAskButton();
    syncDriveClearButton();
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
  syncDriveClearButton();
  syncDriveAskButton();
  try {
    await deleteDriveCache();
    applyDriveCacheToTitle(null);
    clearDriveParsedContext();
    clearDriveThread();
    setDriveError("");
    if (driveLibraryList) {
      driveLibraryList.querySelectorAll("[data-drive-file-id]").forEach((node) => {
        node.classList.remove("active");
      });
    }
    syncDriveAskButton();
  } catch (clearError) {
    setDriveError(clearError.message || driveUiCopy().cacheFailed);
  } finally {
    driveClearInFlight = false;
    syncDriveClearButton();
    syncDriveAskButton();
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
      clearDriveParsedContext();
      return;
    }
    applyDriveCacheToTitle(meta);
    await refreshDriveParsedContext({ truncatedHint: meta?.truncated });
  } catch (cacheError) {
    setDriveError(cacheError.message || driveUiCopy().cacheReadFailed);
    applyDriveCacheToTitle(null);
    clearDriveParsedContext();
  }
  syncDriveClearButton();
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
      onProgress: (status) => {
        setDriveAskProgress(assistantNode, {
          phase: status?.phase || status?.status,
          step: status?.step,
          total: status?.total,
        });
      },
    });
    if (!answerText) {
      setDriveTurnAssistant(assistantNode, driveUiCopy().noAnswer);
      return;
    }
    setDriveTurnAssistant(assistantNode, answerText);
  } catch (chatError) {
    const errorText = chatError.message || driveUiCopy().reachNanoFailed;
    setDriveTurnAssistant(assistantNode, errorText, { isError: true });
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
  syncDriveAskButton();
  syncDriveClearButton();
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