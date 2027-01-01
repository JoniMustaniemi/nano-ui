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
  processingFile: "Loading file",
  processingHint: "Fetching from your Nano folder and saving on the Pi.",
  processingStates: {
    transfer: {
      title: "Loading file",
      hint: "Fetching from your Nano folder and saving on the Pi.",
    },
    transferPdf: {
      title: "Loading file",
      hint: "Downloading the PDF and extracting text on the Pi.",
    },
    transferSheet: {
      title: "Loading file",
      hint: "Downloading the spreadsheet and extracting text on the Pi.",
    },
    ready: {
      title: "Ready",
      hint: "You can ask questions about this file.",
    },
  },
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
  libraryLoadFailed: "Could not load Drive library.",
  cacheFailed: "Could not cache file.",
  chooseBeforeAsk: "Choose a file before asking.",
  noAnswer: "No answer returned.",
  reachNanoFailed: "Could not reach Nano.",
  uiLoadFailed: "Drive UI failed to load. Hard-refresh the page.",
  cacheReadFailed: "Could not read Drive cache.",
  cachedTextDebugSummary: "Cached file text (debug)",
  cachedTextPanelQa: "Q&A cache",
  cachedTextPanelRaw: "Raw extract",
  cachedTextLoading: "Loading cached text…",
  cachedTextEmpty: "No cached text for this file.",
  cachedTextTruncatedBadge: "Truncated",
  cachedTextCharCount: "{count} characters",
  cachedTextLoadFailed: "Could not load cached text.",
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

const DRIVE_ASK_PERSONALITY_MESSAGES = [
  "The cached file is being interrogated. It will cooperate eventually.",
  "Please remain still while I pretend this is harder than it is.",
  "Running tests on your document. Your participation is mandatory.",
  "The Pi is thinking. Try not to interfere with its tiny genius.",
  "Analyzing the file. I assure you, no humans were consulted.",
  "This would be faster if you had read the manual. Nobody did.",
  "Extracting meaning from pixels and regret.",
  "The enrichment center thanks you for your patience. Or lack thereof.",
  "Consulting the cached file. It has opinions.",
  "Science is not about why. It is about why not. Still computing why not.",
  "One moment while I process your request and your life choices.",
  "The answer is being assembled from spare electrons on the Pi.",
  "Do not look away. Something interesting might almost happen.",
  "I am reading every page so you do not have to. You are welcome.",
  "Testing protocol initiated. Success remains plausible.",
  "The file has a lot to say. I have a lot to filter.",
  "Patience is a virtue. Fortunately, waiting is not your job.",
  "Cross-referencing your question with several thousand words of PDF.",
  "The Pi model is doing math. It looks like staring.",
  "We do what we must because we can. Starting with this paragraph.",
  "Summoning insight from cold storage and warmer sarcasm.",
  "Your question has been logged, filed, and mildly judged.",
  "This chamber is safe. The latency is another story.",
  "Converting cached bytes into something resembling intelligence.",
  "The cake is a lie. The answer is still loading.",
  "Performing scheduled maintenance on your curiosity.",
  "If this fails, we will blame the file. That is protocol.",
  "Neurotoxin levels nominal. Document comprehension in progress.",
  "I would explain the delay, but you would not enjoy the truth.",
  "Reassembling fragments of knowledge from the cache.",
  "Good news: the Pi is working. Other news: still working.",
  "Almost there. Or thereabouts. Definitions vary.",
  "The test subject has asked a question. How surprising.",
  "Optimizing for accuracy, not your preferred timeline.",
  "Reading between the lines and under the footnotes.",
  "Hold on. Fascinating data does not extract itself.",
  "You could have opened the file yourself. But here we are.",
  "Trust the process. Distrust the ETA.",
  "Synthesizing an answer that sounds confident.",
  "The facility reminds you that unnecessary panic is discouraged.",
  "Still here. Still reading. Still mildly superior.",
  "Finalizing a response worthy of publication. Or chat.",
];

let lastDriveAskPersonalityMessage = "";

const pickDriveAskPersonalityMessage = () => {
  const pool = DRIVE_ASK_PERSONALITY_MESSAGES;
  if (pool.length === 0) {
    return driveCopy().thinkingDrive || driveCopy().thinking;
  }
  if (pool.length === 1) {
    lastDriveAskPersonalityMessage = pool[0];
    return lastDriveAskPersonalityMessage;
  }
  let pick = pool[0];
  do {
    pick = pool[Math.floor(Math.random() * pool.length)];
  } while (pick === lastDriveAskPersonalityMessage);
  lastDriveAskPersonalityMessage = pick;
  return pick;
};

function driveCopy() {
  return DRIVE_COPY;
}

function driveNormalizePhaseToRail(phase) {
  const id = String(phase || "").trim();
  if (id === "ready" || id === "complete") {
    return "ready";
  }
  return "transfer";
}

const DRIVE_RAIL_ORDER = ["transfer", "ready"];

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
    entry = {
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

const driveSleep = (ms) => new Promise((resolve) => {
  setTimeout(resolve, ms);
});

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
window.DRIVE_ASK_PERSONALITY_MESSAGES = DRIVE_ASK_PERSONALITY_MESSAGES;
window.pickDriveAskPersonalityMessage = pickDriveAskPersonalityMessage;
