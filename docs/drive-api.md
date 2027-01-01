# Google Drive (read-only) — nano-ui integration

Nano Core exposes read-only Google Drive access (library, cache on Pi, Q&A). Nano UI provides a full-screen **Google Drive** view for asking questions about one cached file at a time.

## Prerequisites (Pi)

- Valid `token.json` with `drive.readonly` (re-run `nano-core auth-google` after enabling the Drive API in GCP).
- The Google account on the Pi must be able to open files listed in the library.
- Put files Nano should read in a Drive folder named **Nano** (direct children only). That folder name is fixed in nano-core; users cannot pick another folder in the UI.

## Opening Drive mode

- **Apps → Google Drive** (or voice/tool `open_drive` when configured on the server).

## How users ask (cache flow)

1. Open **Choose file** → library from `GET /api/drive/library` (paginate with `page_token`).
2. Tap a file → `PUT /api/drive/cache` with `{ "file_id": "<id>" }` (downloads text on Pi, replaces prior cache). Raw extract is available immediately; LLM tidy runs on the Pi in the background (`normalization_pending: true`). While pending, poll `GET /api/drive/cache` for `normalization_phase` (`queued`, `preparse`, `model_chunks`, …) and optional `normalization_step` / `normalization_total` for chunk progress. The overlay maps these to Transfer → Structure → Model → Save. When `normalization_pending` is false, read `normalization_applied`, `normalization_method`, and optional `normalization_error`.
3. Header shows `name` from cache response. Expand **Cached text (debug)** to compare **Original extracted** (`GET /api/drive/cache/raw-content`) and **LLM tidied (Q&A)** (`GET /api/drive/cache/content`).
4. Send questions via `POST /api/drive/ask` with `{ "question": "…" }` only. The Pi returns **202** quickly with `{ status: pending, question, job_id }` and answers in the background; the UI polls `GET /api/drive/ask?job_id=<id>` until `status` is `ready` or `error` (thread shows “Answering from the cached file on your Pi.”). Answer language comes from nano-core (`content` shown as returned).
5. **Change file** → pick another row (`PUT` replaces cache); thread clears on file change.
6. **Clear** (header **Clear** when a file is selected) → `DELETE /api/drive/cache` (204); clears title, thread, and library row highlight.

On Drive view load, `GET /api/drive/cache` restores the current selection (404 = none).

The library list omits blank/untitled placeholders (e.g. *Untitled document*, *nimetön asiakirja*); the Pi filters those server-side—refresh after a backend deploy if the list looked cluttered before.

## Nano UI API usage

| Step | Method | Path | Body / notes |
|------|--------|------|----------------|
| Library | GET | `/api/drive/library?page_size=50&page_token=…` | `{ files: [{ id, name, mime_type, modified_time }], next_page_token? }` |
| Select | PUT | `/api/drive/cache` | `{ "file_id": "<id>" }` → meta incl. `normalization_pending`, `normalization_phase?`, `normalization_step?`, `normalization_total?`, `normalization_applied`, `normalization_method?`, `normalization_error?` |
| Current | GET | `/api/drive/cache` | 404 if none selected |
| Q&A text (tidy) | GET | `/api/drive/cache/content` | `text/plain`; headers `X-File-Name`, `X-Char-Count`, `X-Content-Truncated` when clipped; 404 if no cache |
| Raw extract | GET | `/api/drive/cache/raw-content` | Pre-normalize text from Pi cache; `X-Cache-Layer: raw`; 404 if no cache |
| Clear | DELETE | `/api/drive/cache` | 204 |
| Ask | POST | `/api/drive/ask` | `{ "question": "…" }` → **202** `{ status: pending, question, job_id }` or **200** `{ content, speak: false }` when background disabled |
| Ask status | GET | `/api/drive/ask?job_id=…` | `{ status, job_id?, phase?, step?, total?, question?, content?, detail? }` — poll until `ready` or `error` |

Legacy (still on Pi, not used by Drive panel): `GET /api/drive/files/{id}`, `…/content`, `POST /api/chat` with `url\n\nquestion`.

**Answers** appear in `#drive-thread`; home headline and TTS are not used for Drive asks.

### Error hints

API error responses include JSON `detail` when present. The UI shows `detail` as-is and only falls back to English client strings when `detail` is empty.

| HTTP | Meaning |
|------|---------|
| 404 | No cache on ask, or file missing |
| 403 | Not shared with Pi Google account |
| 503 | Missing/invalid Google token → `nano-core auth-google` |
| 405 | Pi too old (no `GET /api/drive/ask`) — deploy nano-core and restart |
| 500 | Server error without `detail` — check Pi logs (`journalctl -u nano-core`) |

## Smoke checks (after deploy)

From a host that can reach the Pi API (replace base URL):

```bash
curl -sS "$BASE/api/health"
curl -sS -X POST "$BASE/api/drive/ask" -H "Content-Type: application/json" -d '{"question":"what is this file about"}' -w "\n%{http_code}\n"
# Expect 202 and JSON with status pending (requires an existing cache from PUT /api/drive/cache).
curl -sS "$BASE/api/drive/ask?job_id=1"
```

Confirm `GOOGLE_DRIVE_CACHE_NORMALIZE_BACKGROUND`, `GOOGLE_DRIVE_CACHE_NORMALIZE_ENABLED`, and `GOOGLE_DRIVE_ASK_BACKGROUND` are `true` on the Pi `.env`.

## Client code

- [`static/home-drive-core.js`](../static/home-drive-core.js) — `fetchDriveLibrary`, `putDriveCache`, `getDriveCache`, `waitForDriveCacheNormalization`, `getDriveAskStatus`, `waitForDriveAskResult`, `deleteDriveCache`, `postDriveAsk`, `DRIVE_COPY` / `driveCopy` (English UI strings only)
- [`static/home-drive-ui.js`](../static/home-drive-ui.js) — library drawer, thread, `clearDriveSelection`, `submitDriveQuestion`