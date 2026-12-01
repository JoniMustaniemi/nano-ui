let driveSelectedFileUrl = "";
let driveFileTitleRequestId = 0;
let driveControlsBound = false;
let driveSourcesOpen = false;
let driveSourcesCloseTimer = null;

const DRIVE_SOURCES_TRANSITION_MS = 260;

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

function setDriveLinkFieldError(message) {
  if (!driveLinkError) {
    return;
  }
  const text = String(message || "").trim();
  if (!text) {
    driveLinkError.hidden = true;
    driveLinkError.textContent = "";
    return;
  }
  driveLinkError.hidden = false;
  driveLinkError.textContent = text;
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

function syncDriveAskButton() {
  if (!driveAskButton || !driveQuestionInput) {
    return;
  }
  const question = driveQuestionInput.value.trim();
  const { url, error } = resolveDriveContextUrl({ fileUrl: driveSelectedFileUrl });
  const hasFile = Boolean(url) && !error;
  const busy = typeof isBusy === "function" ? isBusy() : false;
  driveAskButton.disabled = !question || !hasFile || busy || reconnectInProgress;
}

function syncDriveSelectFileButton() {
  if (!driveSelectFileButton || !driveLinkInput) {
    return;
  }
  const linkText = driveLinkInput.value.trim();
  const valid = Boolean(linkText && normalizeWebUrlInput(linkText));
  driveSelectFileButton.disabled = !valid;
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
    if (driveLinkInput) {
      driveLinkInput.value = driveSelectedFileUrl;
      setDriveLinkFieldError("");
      syncDriveSelectFileButton();
    }
    if (viewPanelDrive) {
      viewPanelDrive.classList.remove("drive-sources-open");
      void driveSourcesDrawer?.offsetWidth;
      requestAnimationFrame(() => {
        viewPanelDrive.classList.add("drive-sources-open");
        driveLinkInput?.focus();
        driveLinkInput?.select();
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

function applyDriveFileSelection() {
  if (!driveLinkInput) {
    return;
  }
  const linkText = driveLinkInput.value.trim();
  const { url, error } = resolveDriveContextUrl({ fileUrl: linkText });
  if (error) {
    setDriveLinkFieldError(error);
    return;
  }
  if (!url) {
    setDriveLinkFieldError("Paste a Google Drive link or file ID.");
    return;
  }
  const changed = url !== driveSelectedFileUrl;
  driveSelectedFileUrl = url;
  setDriveLinkFieldError("");
  setDriveError("");
  if (changed) {
    clearDriveThread();
  }
  syncDriveAskButton();
  void syncDriveFileTitle();
  closeDriveSourcesDrawer();
  if (driveQuestionInput) {
    driveQuestionInput.focus();
  }
}

async function syncDriveFileTitle() {
  if (!driveFileTitle) {
    return;
  }
  const { url, error } = resolveDriveContextUrl({ fileUrl: driveSelectedFileUrl });

  if (error) {
    driveFileTitle.textContent = "Invalid link";
    driveFileTitle.classList.add("drive-file-title--empty");
    syncDriveFilePickerLabel(false);
    return;
  }

  if (!url) {
    driveFileTitle.textContent = "No file selected";
    driveFileTitle.classList.add("drive-file-title--empty");
    syncDriveFilePickerLabel(false);
    return;
  }

  driveFileTitle.classList.remove("drive-file-title--empty");
  syncDriveFilePickerLabel(true);

  const fileId = parseDriveFileId(url);
  if (!fileId) {
    driveFileTitle.textContent = formatSelectedLinkTitle(url) || "Selected link";
    return;
  }

  const requestId = ++driveFileTitleRequestId;
  driveFileTitle.textContent = "Loading…";
  try {
    const metadata = await fetchDriveMetadata(fileId);
    if (requestId !== driveFileTitleRequestId) {
      return;
    }
    driveFileTitle.textContent = metadata.name || "Selected file";
  } catch (_titleError) {
    if (requestId !== driveFileTitleRequestId) {
      return;
    }
    driveFileTitle.textContent = "Selected file";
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

  if (driveSelectFileButton) {
    driveSelectFileButton.addEventListener("click", () => {
      applyDriveFileSelection();
    });
  }

  if (driveLinkInput) {
    driveLinkInput.addEventListener("input", () => {
      const linkText = driveLinkInput.value.trim();
      if (!linkText) {
        setDriveLinkFieldError("");
      } else if (!normalizeWebUrlInput(linkText)) {
        setDriveLinkFieldError("Enter a valid web URL (https://…).");
      } else {
        setDriveLinkFieldError("");
      }
      syncDriveSelectFileButton();
    });
    driveLinkInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        if (!driveSelectFileButton?.disabled) {
          applyDriveFileSelection();
        }
      }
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

async function postDriveAgentChat(message) {
  const response = await nanoFetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message,
      mode: "agent",
    }),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.detail || "Chat request failed.");
  }
  return String(data.content || "").trim();
}

async function submitDriveQuestion() {
  if (!driveQuestionInput) {
    return;
  }
  const question = driveQuestionInput.value.trim();
  if (!question) {
    return;
  }
  const { url, error } = resolveDriveContextUrl({ fileUrl: driveSelectedFileUrl });
  if (error) {
    setDriveError(error);
    return;
  }
  if (!url) {
    setDriveError("Choose a file before asking.");
    return;
  }
  const message = composeDriveAgentMessage({ url, question });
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
    const answerText = await postDriveAgentChat(message);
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
  if (typeof parseDriveFileId !== "function") {
    throw new Error("Drive UI failed to load. Hard-refresh the page.");
  }
  bindDriveControls();
  setDriveError("");
  setDriveLinkFieldError("");
  clearDriveThread();
  closeDriveSourcesDrawer();
  driveSelectedFileUrl = "";
  if (driveLinkInput) {
    driveLinkInput.value = "";
  }
  syncDriveSelectFileButton();
  syncDriveAskButton();
  void syncDriveFileTitle();
  if (driveQuestionInput) {
    driveQuestionInput.focus();
  }
}

window.loadDriveView = loadDriveView;
window.submitDriveQuestion = submitDriveQuestion;
window.closeDriveSourcesDrawer = closeDriveSourcesDrawer;