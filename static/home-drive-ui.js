let driveCachedFileId = null;
let driveCachedFileName = "";
let driveLibraryNextToken = "";
let driveLibraryLoading = false;
let driveLibrarySelectingId = null;
let driveControlsBound = false;
let driveSourcesOpen = false;
let driveSourcesCloseTimer = null;

const DRIVE_SOURCES_TRANSITION_MS = 260;
const DRIVE_LIBRARY_PAGE_SIZE = 50;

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
  assistantText.textContent = "Thinking…";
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

function syncDriveFilePickerLabel(hasFile) {
  if (!driveOpenSourcesLabel) {
    return;
  }
  driveOpenSourcesLabel.textContent = hasFile ? "Change file" : "Choose file";
  if (driveOpenSources) {
    driveOpenSources.setAttribute(
      "aria-label",
      hasFile ? "Change the selected Google Drive file" : "Choose a Google Drive file",
    );
  }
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
  driveAskButton.disabled = !question || !hasDriveCacheSelected() || busy || reconnectInProgress;
}

function applyDriveCacheToTitle(meta) {
  if (!driveFileTitle) {
    return;
  }
  const name = String(meta?.name || meta?.file_id || "").trim();
  const fileId = String(meta?.file_id || meta?.id || "").trim();
  if (!fileId) {
    driveCachedFileId = null;
    driveCachedFileName = "";
    driveFileTitle.textContent = "No file selected";
    driveFileTitle.classList.add("drive-file-title--empty");
    syncDriveFilePickerLabel(false);
    return;
  }
  driveCachedFileId = fileId;
  driveCachedFileName = name || "Selected file";
  driveFileTitle.textContent = driveCachedFileName;
  driveFileTitle.classList.remove("drive-file-title--empty");
  syncDriveFilePickerLabel(true);
}

function formatDriveMimeLabel(mime) {
  const type = String(mime || "").trim();
  if (!type) {
    return "File";
  }
  if (type.includes("spreadsheet")) {
    return "Spreadsheet";
  }
  if (type.includes("document")) {
    return "Document";
  }
  if (type.includes("presentation")) {
    return "Presentation";
  }
  if (type.includes("pdf")) {
    return "PDF";
  }
  if (type.startsWith("text/")) {
    return "Text";
  }
  return "File";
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
    empty.textContent = "No readable files found.";
    driveLibraryList.appendChild(empty);
    return;
  }
  for (const file of files) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "drive-library-item";
    item.dataset.driveFileId = file.id;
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
    setDriveLibraryStatus("Loading files…");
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
    setDriveLibraryStatusError(libraryError.message || "Could not load Drive library.");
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
  driveLibrarySelectingId = id;
  if (driveLibraryList) {
    driveLibraryList.querySelectorAll("[data-drive-file-id]").forEach((node) => {
      node.disabled = node.dataset.driveFileId === id;
    });
  }
  setDriveLibraryStatus("Downloading to Pi…");
  try {
    const meta = await putDriveCache(id);
    setDriveError("");
    applyDriveCacheToTitle(meta);
    if (changed) {
      clearDriveThread();
    }
    closeDriveSourcesDrawer();
    if (driveQuestionInput) {
      driveQuestionInput.focus();
    }
  } catch (cacheError) {
    setDriveLibraryStatusError(cacheError.message || "Could not cache file.");
  } finally {
    driveLibrarySelectingId = null;
    if (driveSourcesOpen && driveLibraryList) {
      driveLibraryList.querySelectorAll("[data-drive-file-id]").forEach((node) => {
        node.disabled = false;
        node.classList.toggle("active", node.dataset.driveFileId === driveCachedFileId);
      });
    }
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
      return;
    }
    applyDriveCacheToTitle(meta);
  } catch (cacheError) {
    setDriveError(cacheError.message || "Could not read Drive cache.");
    applyDriveCacheToTitle(null);
  }
}

function bindDriveControls() {
  if (driveControlsBound) {
    return;
  }
  driveControlsBound = true;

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
    setDriveError("Choose a file before asking.");
    return;
  }
  setDriveError("");
  driveQuestionInput.value = "";
  syncDriveAskButton();

  const assistantNode = appendDriveTurn(question);
  suppressWorkingResponse = true;
  requestInFlight = true;
  if (typeof renderState === "function") {
    renderState();
  }
  syncDriveAskButton();

  try {
    const answerText = await postDriveAsk(question);
    if (!answerText) {
      setDriveTurnAssistant(assistantNode, "No answer returned.");
      return;
    }
    setDriveTurnAssistant(assistantNode, answerText);
  } catch (chatError) {
    const errorText = chatError.message || "Could not reach Nano.";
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
    throw new Error("Drive UI failed to load. Hard-refresh the page.");
  }
  bindDriveControls();
  setDriveError("");
  setDriveLibraryStatus("");
  clearDriveThread();
  closeDriveSourcesDrawer();
  driveLibraryNextToken = "";
  syncDriveAskButton();
  await refreshDriveCacheFromServer();
  if (driveQuestionInput) {
    driveQuestionInput.focus();
  }
}

window.loadDriveView = loadDriveView;
window.submitDriveQuestion = submitDriveQuestion;
window.closeDriveSourcesDrawer = closeDriveSourcesDrawer;