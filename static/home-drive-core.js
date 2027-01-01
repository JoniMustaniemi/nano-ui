const DRIVE_FILE_PATH_PATTERN = /\/file\/d\/([a-zA-Z0-9_-]+)/;
const DRIVE_OPEN_ID_PATTERN = /[?&]id=([a-zA-Z0-9_-]+)/;
const DRIVE_BARE_ID_PATTERN = /^[a-zA-Z0-9_-]{10,}$/;

const DRIVE_COPY = {
  noFileSelected: "No file selected",
  selectedFile: "Selected file",
  selectedFileTitle: "Selected Google Drive file",
  chooseFile: "Choose file",
  changeFile: "Change file",
  chooseFileAria: "Choose a Google Drive file",
  changeFileAria: "Change the selected Google Drive file",
  clearSelection: "Clear selection",
  clear: "Clear",
  stageAria: "Drive Q and A",
  threadAria: "Conversation",
  composerAria: "Ask about this file",
  questionPlaceholder: "Ask about this file…",
  questionAria: "Question",
  sendAria: "Send question",
  drawerTitle: "Select file",
  drawerSubtitle: "Files in your Nano folder on Drive. Tap one to load it for questions.",
  closeDrawer: "Close",
  libraryListAria: "Google Drive files",
  loadMore: "Load more",
  thinking: "Thinking",
  thinkingDrive: "Answering from the cached file on your Pi.",
  mimeFile: "File",
  mimeSpreadsheet: "Spreadsheet",
  mimeDocument: "Document",
  mimePresentation: "Presentation",
  mimePdf: "PDF",
  mimeText: "Text",
  libraryEmpty: "No readable files found.",
  libraryLoading: "Loading files…",
  libraryDownloading: "Downloading from Nano folder…",
  processingFile: "Caching on Nano",
  processingHint: "Working on your Pi. Questions use this cached copy.",
  processingPhases: [
    { title: "Caching on Nano", hint: "File leaves your Nano folder and copies to the Pi." },
    { title: "Caching on Nano", hint: "Plain text is built from the PDF or spreadsheet." },
    { title: "Caching on Nano", hint: "The Pi model arranges sections and tables. One to two minutes." },
  ],
  processingRailSteps: [
    { id: "transfer", label: "Transfer" },
    { id: "structure", label: "Structure" },
    { id: "model", label: "Model" },
    { id: "save", label: "Save" },
  ],
  processingStates: {
    transfer: {
      title: "Caching on Nano",
      hint: "Copying from your Nano folder to the Pi.",
    },
    transferPdf: {
      title: "Caching on Nano",
      hint: "Downloading the PDF and building plain text on the Pi.",
    },
    transferSheet: {
      title: "Caching on Nano",
      hint: "Downloading the spreadsheet and building plain text on the Pi.",
    },
    queued: {
      title: "Caching on Nano",
      hint: "Queued for formatting on your Pi.",
    },
    preparse: {
      title: "Caching on Nano",
      hint: "Expanding rows and headings before the model runs.",
    },
    model: {
      title: "Caching on Nano",
      hint: "The Pi model is arranging sections and tables.",
    },
    model_chunks: {
      title: "Caching on Nano",
      hint: "The Pi model is formatting a large file in parts.",
    },
    model_merge: {
      title: "Caching on Nano",
      hint: "Merging formatted sections into one document.",
    },
    model_retry: {
      title: "Caching on Nano",
      hint: "Retrying format with stronger structure on the Pi.",
    },
    saving: {
      title: "Caching on Nano",
      hint: "Saving the cached copy for questions.",
    },
  },
  processingChunkHint: "Part {step} of {total} on your Pi.",
  askStates: {
    starting: {
      title: "Starting",
      hint: "Preparing to read the cached file on your Pi.",
    },
    answer_single: {
      title: "Answering",
      hint: "The Pi model is reading the cached file.",
    },
    answer_chunks: {
      title: "Answering",
      hint: "Working through the file in parts on your Pi.",
    },
    answer_reduce: {
      title: "Answering",
      hint: "Combining notes into one answer on your Pi.",
    },
  },
  askChunkHint: "Part {step} of {total}.",
  parsedContextTidyFormatted: "Formatted (model)",
  parsedContextTidyStructured: "Structured (rules)",
  parsedContextTidyFailed: "Tidy failed",
  libraryLoadFailed: "Could not load Drive library.",
  cacheFailed: "Could not cache file.",
  cacheNormalizeTimeout: "LLM tidy is taking longer than expected. Try again in a minute.",
  chooseBeforeAsk: "Choose a file before asking.",
  noAnswer: "No answer returned.",
  reachNanoFailed: "Could not reach Nano.",
  uiLoadFailed: "Drive UI failed to load. Hard-refresh the page.",
  cacheReadFailed: "Could not read Drive cache.",
  parsedContextLabel: "Cached text (debug)",
  parsedContextOriginalLabel: "Original extracted",
  parsedContextTidyLabel: "LLM tidied (Q&A)",
  parsedContextTruncated: "Truncated",
  parsedContextChars: "chars",
  parsedContextLoadFailed: "Could not load cached text.",
  parsedContextEmpty: "(empty)",
  parsedContextTidySkipped: "LLM tidy was not applied; same as original.",
  invalidFileId: "Invalid Drive file link or ID.",
  missingFileId: "Missing file id.",
  questionRequired: "Question is required.",
  invalidUrl: "Enter a valid web URL (https://…).",
  selectedLink: "Selected link",
  errorNotConnected:
    "Google is not connected on the Pi. Enable the Drive API in GCP, then run `nano-core auth-google`.",
  errorForbidden: "File not found or not shared with the Pi Google account.",
  errorLoadFailed: "Could not load Drive file.",
  errorAskFailed: "Could not answer from the cached file.",
  errorAskApiOld: "Pi API is too old for Drive ask. Update nano-core and restart.",
  errorAskServer: "Nano returned an error. Check Pi logs.",
  errorAskTimeout:
    "Answer is taking longer than expected. The Pi may still be working—try again shortly.",
};

function driveCopy() {
  return DRIVE_COPY;
}

function driveNormalizePhaseToRail(phase) {
  const id = String(phase || "").trim();
  if (id === "transfer") {
    return "transfer";
  }
  if (id === "queued" || id === "preparse") {
    return "structure";
  }
  if (id === "model" || id === "model_chunks" || id === "model_merge" || id === "model_retry") {
    return "model";
  }
  if (id === "saving") {
    return "save";
  }
  if (id) {
    return "model";
  }
  return "structure";
}

const DRIVE_RAIL_ORDER = ["transfer", "structure", "model", "save"];

function driveRailIndex(stepId) {
  const index = DRIVE_RAIL_ORDER.indexOf(stepId);
  return index >= 0 ? index : 0;
}

function formatDriveProgressChunk(template, step, total) {
  const text = String(template || "");
  const s = Number(step);
  const t = Number(total);
  if (!text || !Number.isFinite(s) || !Number.isFinite(t) || t < 1) {
    return "";
  }
  return text.replace("{step}", String(s)).replace("{total}", String(t));
}

function resolveDriveProcessingStateCopy(phase, { mimeHint = "" } = {}) {
  const copy = driveCopy();
  const states = copy.processingStates || {};
  const key = String(phase || "").trim();
  let entry = states[key];
  if (key === "transfer") {
    if (mimeHint === "pdf" && states.transferPdf) {
      entry = states.transferPdf;
    } else if (mimeHint === "sheet" && states.transferSheet) {
      entry = states.transferSheet;
    }
  }
  if (!entry) {
    entry = copy.processingPhases?.[2] || {
      title: copy.processingFile,
      hint: copy.processingHint,
    };
  }
  return entry;
}

function resolveDriveAskStateCopy(phase) {
  const copy = driveCopy();
  const states = copy.askStates || {};
  const key = String(phase || "").trim();
  return states[key] || { title: copy.thinkingDrive || copy.thinking, hint: "" };
}

function parseDriveFileId(input) {
  const trimmed = String(input || "").trim();
  if (!trimmed) {
    return null;
  }
  const pathMatch = trimmed.match(DRIVE_FILE_PATH_PATTERN);
  if (pathMatch) {
    return pathMatch[1];
  }
  try {
    const url = new URL(trimmed);
    const urlPathMatch = url.pathname.match(DRIVE_FILE_PATH_PATTERN);
    if (urlPathMatch) {
      return urlPathMatch[1];
    }
    const idParam = url.searchParams.get("id");
    if (idParam && DRIVE_BARE_ID_PATTERN.test(idParam)) {
      return idParam;
    }
  } catch (_error) {
    // Not a URL; fall through to bare id / query patterns.
  }
  const openMatch = trimmed.match(DRIVE_OPEN_ID_PATTERN);
  if (openMatch) {
    return openMatch[1];
  }
  if (DRIVE_BARE_ID_PATTERN.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function driveCanonicalFileUrl(fileId) {
  const id = String(fileId || "").trim();
  if (!id) {
    return "";
  }
  return `https://drive.google.com/file/d/${id}/view`;
}

function normalizeWebUrlInput(input) {
  let trimmed = String(input || "").trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.startsWith("//")) {
    trimmed = `https:${trimmed}`;
  }
  const fileId = parseDriveFileId(trimmed);
  if (fileId) {
    return driveCanonicalFileUrl(fileId);
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return url.href;
  } catch (_error) {
    return null;
  }
}

function formatSelectedLinkTitle(url) {
  const copy = driveCopy();
  const text = String(url || "").trim();
  if (!text) {
    return copy.noFileSelected;
  }
  const fileId = parseDriveFileId(text);
  if (fileId) {
    return null;
  }
  try {
    const parsed = new URL(text);
    const compact = `${parsed.hostname}${parsed.pathname}${parsed.search}`;
    if (compact.length <= 56) {
      return compact;
    }
    return `${compact.slice(0, 53)}…`;
  } catch (_error) {
    return copy.selectedLink;
  }
}

function composeDriveAgentMessage({ url, question }) {
  const q = String(question || "").trim();
  const u = String(url || "").trim();
  if (!u) {
    return q;
  }
  if (!q) {
    return u;
  }
  return `${u}\n\n${q}`;
}

function messageAlreadyHasDriveContext(message) {
  const text = String(message || "").trim();
  if (!text) {
    return false;
  }
  if (parseDriveFileId(text)) {
    return true;
  }
  return DRIVE_FILE_PATH_PATTERN.test(text) || DRIVE_OPEN_ID_PATTERN.test(text);
}

function mapDriveApiError(status, detail) {
  const message = typeof detail === "string" ? detail.trim() : "";
  if (message) {
    return message;
  }
  const copy = driveCopy();
  if (status === 503) {
    return copy.errorNotConnected;
  }
  if (status === 404 || status === 403) {
    return copy.errorForbidden;
  }
  return copy.errorLoadFailed;
}

function mapDriveAskApiError(status) {
  const copy = driveCopy();
  if (status === 524 || status === 502) {
    return copy.errorAskTimeout;
  }
  if (status === 405) {
    return copy.errorAskApiOld;
  }
  if (status === 500) {
    return copy.errorAskServer;
  }
  if (status === 503) {
    return copy.errorNotConnected;
  }
  if (status === 404 || status === 403) {
    return copy.errorForbidden;
  }
  return copy.errorAskFailed;
}

function driveAskDetailFromResponse(response, data) {
  const detail = data?.detail;
  if (typeof detail === "string" && detail.trim()) {
    return detail.trim();
  }
  return mapDriveAskApiError(response.status);
}

async function fetchDriveMetadata(fileId) {
  const id = parseDriveFileId(fileId);
  if (!id) {
    throw new Error(driveCopy().invalidFileId);
  }
  const response = await nanoFetch(`/api/drive/files/${encodeURIComponent(id)}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(driveDetailFromResponse(response, data));
  }
  return data;
}

async function fetchDriveContent(fileId) {
  const id = parseDriveFileId(fileId);
  if (!id) {
    throw new Error(driveCopy().invalidFileId);
  }
  const response = await nanoFetch(`/api/drive/files/${encodeURIComponent(id)}/content`);
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(driveDetailFromResponse(response, data));
  }
  const text = await response.text();
  return {
    text,
    fileName: response.headers.get("X-File-Name") || "",
    truncated: response.headers.get("X-Content-Truncated") === "true",
  };
}

function resolveDriveContextUrl({ fileUrl }) {
  const linkText = String(fileUrl || "").trim();
  if (!linkText) {
    return { url: null, error: null };
  }
  const url = normalizeWebUrlInput(linkText);
  if (!url) {
    return { url: null, error: driveCopy().invalidUrl };
  }
  return { url, error: null };
}

function driveDetailFromResponse(response, data) {
  const detail = data?.detail;
  if (typeof detail === "string" && detail.trim()) {
    return detail.trim();
  }
  return mapDriveApiError(response.status, detail);
}

async function fetchDriveLibrary({ pageToken = "", pageSize = 50 } = {}) {
  const params = new URLSearchParams({ page_size: String(pageSize) });
  if (pageToken) {
    params.set("page_token", pageToken);
  }
  const response = await nanoFetch(`/api/drive/library?${params}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(driveDetailFromResponse(response, data));
  }
  const files = Array.isArray(data.files) ? data.files : [];
  return {
    files: files.map((entry) => ({
      id: String(entry?.id || "").trim(),
      name: String(entry?.name || "").trim(),
      mime_type: String(entry?.mime_type || "").trim(),
      modified_time: String(entry?.modified_time || "").trim(),
    })).filter((entry) => entry.id && entry.name),
    nextPageToken: String(data.next_page_token || "").trim(),
  };
}

async function putDriveCache(fileId) {
  const id = String(fileId || "").trim();
  if (!id) {
    throw new Error(driveCopy().missingFileId);
  }
  const response = await nanoFetch("/api/drive/cache", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file_id: id }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(driveDetailFromResponse(response, data));
  }
  return data;
}

async function getDriveCache() {
  const response = await nanoFetch("/api/drive/cache");
  if (response.status === 404) {
    return null;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(driveDetailFromResponse(response, data));
  }
  return data;
}

const DRIVE_CACHE_POLL_MS = 2000;
const DRIVE_CACHE_POLL_MAX_MS = 10 * 60 * 1000;

const driveSleep = (ms) => new Promise((resolve) => {
  setTimeout(resolve, ms);
});

async function waitForDriveCacheNormalization({
  fileId = "",
  cachedAt = "",
  onProgress = null,
} = {}) {
  const wantId = String(fileId || "").trim();
  const wantCachedAt = String(cachedAt || "").trim();
  const deadline = Date.now() + DRIVE_CACHE_POLL_MAX_MS;
  while (Date.now() < deadline) {
    const meta = await getDriveCache();
    if (!meta) {
      throw new Error(driveCopy().cacheReadFailed);
    }
    if (typeof onProgress === "function") {
      onProgress(meta);
    }
    if (wantId && String(meta.file_id || "").trim() !== wantId) {
      return meta;
    }
    if (wantCachedAt && String(meta.cached_at || "").trim() !== wantCachedAt) {
      return meta;
    }
    if (!meta.normalization_pending) {
      return meta;
    }
    await driveSleep(DRIVE_CACHE_POLL_MS);
  }
  throw new Error(driveCopy().cacheNormalizeTimeout);
}

const parseDriveCachePlainResponse = async (response) => {
  const text = await response.text();
  if (!response.ok) {
    let data = {};
    try {
      data = JSON.parse(text);
    } catch {
      data = {};
    }
    throw new Error(driveDetailFromResponse(response, data));
  }
  const truncatedHeader = String(response.headers.get("X-Content-Truncated") || "").toLowerCase();
  const charCountHeader = String(response.headers.get("X-Char-Count") || "").trim();
  const charCount = charCountHeader ? Number.parseInt(charCountHeader, 10) : text.length;
  return {
    text,
    truncated: truncatedHeader === "true",
    charCount: Number.isFinite(charCount) ? charCount : text.length,
  };
};

async function fetchDriveCacheContent() {
  const response = await nanoFetch("/api/drive/cache/content");
  if (response.status === 404) {
    return null;
  }
  return parseDriveCachePlainResponse(response);
}

async function fetchDriveCacheRawContent() {
  const response = await nanoFetch("/api/drive/cache/raw-content");
  if (response.status === 404) {
    return null;
  }
  return parseDriveCachePlainResponse(response);
}

async function deleteDriveCache() {
  const response = await nanoFetch("/api/drive/cache", { method: "DELETE" });
  if (response.status === 204 || response.ok) {
    return;
  }
  const data = await response.json().catch(() => ({}));
  throw new Error(driveDetailFromResponse(response, data));
}

const DRIVE_ASK_POLL_MS = 2000;
const DRIVE_ASK_POLL_MAX_MS = 10 * 60 * 1000;

async function getDriveAskStatus({ jobId = null } = {}) {
  const id = Number(jobId);
  const query = Number.isFinite(id) && id > 0 ? `?job_id=${encodeURIComponent(String(id))}` : "";
  const response = await nanoFetch(`/api/drive/ask${query}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(driveAskDetailFromResponse(response, data));
  }
  return data;
}

async function waitForDriveAskResult({
  question = "",
  jobId = null,
  onProgress = null,
} = {}) {
  const wantQuestion = String(question || "").trim();
  const wantJobId = Number(jobId);
  let pollJobId = Number.isFinite(wantJobId) && wantJobId > 0 ? wantJobId : null;
  let idleGracePolls = 3;
  const deadline = Date.now() + DRIVE_ASK_POLL_MAX_MS;
  while (Date.now() < deadline) {
    const status = await getDriveAskStatus({ jobId: pollJobId });
    if (typeof onProgress === "function") {
      onProgress(status);
    }
    if (!pollJobId && status?.job_id) {
      const parsed = Number(status.job_id);
      if (Number.isFinite(parsed) && parsed > 0) {
        pollJobId = parsed;
      }
    }
    const jobQuestion = String(status?.question || "").trim();
    if (wantQuestion && jobQuestion && jobQuestion !== wantQuestion) {
      await driveSleep(DRIVE_ASK_POLL_MS);
      continue;
    }
    if (status?.status === "ready") {
      return String(status.content || "").trim();
    }
    if (status?.status === "error") {
      const detail = String(status.detail || "").trim();
      throw new Error(detail || driveCopy().errorAskFailed);
    }
    if (status?.status === "idle") {
      if (idleGracePolls > 0) {
        idleGracePolls -= 1;
        await driveSleep(DRIVE_ASK_POLL_MS);
        continue;
      }
      throw new Error(driveCopy().errorAskFailed);
    }
    idleGracePolls = 3;
    await driveSleep(DRIVE_ASK_POLL_MS);
  }
  throw new Error(driveCopy().errorAskTimeout);
}

async function postDriveAsk(question, options = {}) {
  const text = String(question || "").trim();
  if (!text) {
    throw new Error(driveCopy().questionRequired);
  }
  const response = await nanoFetch("/api/drive/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: text }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(driveAskDetailFromResponse(response, data));
  }
  if (response.status === 202 || data.status === "pending") {
    return waitForDriveAskResult({
      question: text,
      jobId: data.job_id,
      onProgress: options.onProgress,
    });
  }
  return String(data.content || "").trim();
}

window.parseDriveFileId = parseDriveFileId;
window.driveCanonicalFileUrl = driveCanonicalFileUrl;
window.normalizeWebUrlInput = normalizeWebUrlInput;
window.formatSelectedLinkTitle = formatSelectedLinkTitle;
window.composeDriveAgentMessage = composeDriveAgentMessage;
window.messageAlreadyHasDriveContext = messageAlreadyHasDriveContext;
window.mapDriveApiError = mapDriveApiError;
window.fetchDriveMetadata = fetchDriveMetadata;
window.fetchDriveContent = fetchDriveContent;
window.resolveDriveContextUrl = resolveDriveContextUrl;
window.fetchDriveLibrary = fetchDriveLibrary;
window.putDriveCache = putDriveCache;
window.waitForDriveCacheNormalization = waitForDriveCacheNormalization;
window.getDriveCache = getDriveCache;
window.fetchDriveCacheContent = fetchDriveCacheContent;
window.fetchDriveCacheRawContent = fetchDriveCacheRawContent;
window.deleteDriveCache = deleteDriveCache;
window.getDriveAskStatus = getDriveAskStatus;
window.waitForDriveAskResult = waitForDriveAskResult;
window.postDriveAsk = postDriveAsk;
window.driveAskDetailFromResponse = driveAskDetailFromResponse;
window.driveCopy = driveCopy;
window.driveNormalizePhaseToRail = driveNormalizePhaseToRail;
window.driveRailIndex = driveRailIndex;
window.formatDriveProgressChunk = formatDriveProgressChunk;
window.resolveDriveProcessingStateCopy = resolveDriveProcessingStateCopy;
window.resolveDriveAskStateCopy = resolveDriveAskStateCopy;
