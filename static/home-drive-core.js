const DRIVE_FILE_PATH_PATTERN = /\/file\/d\/([a-zA-Z0-9_-]+)/;
const DRIVE_OPEN_ID_PATTERN = /[?&]id=([a-zA-Z0-9_-]+)/;
const DRIVE_BARE_ID_PATTERN = /^[a-zA-Z0-9_-]{10,}$/;

const DRIVE_COPY = {
  en: {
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
    drawerSubtitle: "Files your Pi can read. Tap one to load it for questions.",
    closeDrawer: "Close",
    libraryListAria: "Google Drive files",
    loadMore: "Load more",
    thinking: "Thinking…",
    mimeFile: "File",
    mimeSpreadsheet: "Spreadsheet",
    mimeDocument: "Document",
    mimePresentation: "Presentation",
    mimePdf: "PDF",
    mimeText: "Text",
    libraryEmpty: "No readable files found.",
    libraryLoading: "Loading files…",
    libraryDownloading: "Downloading to Pi…",
    libraryLoadFailed: "Could not load Drive library.",
    cacheFailed: "Could not cache file.",
    chooseBeforeAsk: "Choose a file before asking.",
    noAnswer: "No answer returned.",
    reachNanoFailed: "Could not reach Nano.",
    uiLoadFailed: "Drive UI failed to load. Hard-refresh the page.",
    cacheReadFailed: "Could not read Drive cache.",
    invalidFileId: "Invalid Drive file link or ID.",
    missingFileId: "Missing file id.",
    questionRequired: "Question is required.",
    invalidUrl: "Enter a valid web URL (https://…).",
    selectedLink: "Selected link",
    errorNotConnected:
      "Google is not connected on the Pi. Enable the Drive API in GCP, then run `nano-core auth-google`.",
    errorForbidden: "File not found or not shared with the Pi Google account.",
    errorDefault: "Could not load Drive file.",
  },
  fi: {
    noFileSelected: "Ei tiedostoa valittuna",
    selectedFile: "Valittu tiedosto",
    selectedFileTitle: "Valittu Google Drive -tiedosto",
    chooseFile: "Valitse tiedosto",
    changeFile: "Vaihda tiedosto",
    chooseFileAria: "Valitse Google Drive -tiedosto",
    changeFileAria: "Vaihda valittua Google Drive -tiedostoa",
    clearSelection: "Poista valinta",
    clear: "Poista",
    stageAria: "Drive-kysymykset ja vastaukset",
    threadAria: "Keskustelu",
    composerAria: "Kysy tästä tiedostosta",
    questionPlaceholder: "Kysy tästä tiedostosta…",
    questionAria: "Kysymys",
    sendAria: "Lähetä kysymys",
    drawerTitle: "Valitse tiedosto",
    drawerSubtitle: "Tiedostot, joita Pi voi lukea. Napauta tiedostoa kysymyksiä varten.",
    closeDrawer: "Sulje",
    libraryListAria: "Google Drive -tiedostot",
    loadMore: "Lataa lisää",
    thinking: "Ajattelee…",
    mimeFile: "Tiedosto",
    mimeSpreadsheet: "Taulukko",
    mimeDocument: "Dokumentti",
    mimePresentation: "Esitys",
    mimePdf: "PDF",
    mimeText: "Teksti",
    libraryEmpty: "Luettavia tiedostoja ei löytynyt.",
    libraryLoading: "Ladataan tiedostoja…",
    libraryDownloading: "Ladataan Pi:lle…",
    libraryLoadFailed: "Drive-kirjastoa ei voitu ladata.",
    cacheFailed: "Tiedostoa ei voitu tallentaa välimuistiin.",
    chooseBeforeAsk: "Valitse tiedosto ennen kysymistä.",
    noAnswer: "Vastausta ei palautunut.",
    reachNanoFailed: "Nano ei tavoitettavissa.",
    uiLoadFailed: "Drive-käyttöliittymää ei voitu ladata. Päivitä sivu.",
    cacheReadFailed: "Drive-välimuistia ei voitu lukea.",
    invalidFileId: "Virheellinen Drive-linkki tai tunniste.",
    missingFileId: "Tiedoston tunniste puuttuu.",
    questionRequired: "Kysymys vaaditaan.",
    invalidUrl: "Anna kelvollinen verkko-osoite (https://…).",
    selectedLink: "Valittu linkki",
    errorNotConnected:
      "Google ei ole yhdistetty Pi:llä. Ota Drive API käyttöön GCP:ssä ja aja `nano-core auth-google`.",
    errorForbidden: "Tiedostoa ei löydy tai sitä ei ole jaettu Pi:n Google-tilille.",
    errorDefault: "Drive-tiedostoa ei voitu ladata.",
  },
};

let driveLocale = "en";

function driveCopy() {
  return DRIVE_COPY[driveLocale] || DRIVE_COPY.en;
}

function loadStoredDriveLocale() {
  try {
    const stored = window.localStorage.getItem(CALENDAR_LANG_STORAGE_KEY);
    if (stored === "en" || stored === "fi") {
      driveLocale = stored;
    }
  } catch (_error) {
    driveLocale = "en";
  }
}

function setDriveLocale(locale) {
  if (locale !== "en" && locale !== "fi") {
    return;
  }
  driveLocale = locale;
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
  return copy.errorDefault;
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

async function deleteDriveCache() {
  const response = await nanoFetch("/api/drive/cache", { method: "DELETE" });
  if (response.status === 204 || response.ok) {
    return;
  }
  const data = await response.json().catch(() => ({}));
  throw new Error(driveDetailFromResponse(response, data));
}

async function postDriveAsk(question) {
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
    throw new Error(driveDetailFromResponse(response, data));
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
window.deleteDriveCache = deleteDriveCache;
window.postDriveAsk = postDriveAsk;
window.driveCopy = driveCopy;
window.setDriveLocale = setDriveLocale;
window.loadStoredDriveLocale = loadStoredDriveLocale;

loadStoredDriveLocale();
