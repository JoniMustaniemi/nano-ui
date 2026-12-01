# Google Drive (read-only) — nano-ui integration

Nano Core exposes read-only Google Drive access (library, cache on Pi, Q&A). Nano UI provides a full-screen **Google Drive** view for asking questions about one cached file at a time.

## Prerequisites (Pi)

- Valid `token.json` with `drive.readonly` (re-run `nano-core auth-google` after enabling the Drive API in GCP).
- The Google account on the Pi must be able to open files listed in the library.

## Opening Drive mode

- **Commands → Interface → Google Drive** (supplemental `open_drive` client action).

## How users ask (cache flow)

1. Open **Choose file** → library from `GET /api/drive/library` (paginate with `page_token`).
2. Tap a file → `PUT /api/drive/cache` with `{ "file_id": "<id>" }` (downloads text on Pi, replaces prior cache).
3. Header shows `name` from cache response.
4. Send questions via `POST /api/drive/ask` with `{ "question": "…" }` only (no URL in body). Answers are always in Finnish.
5. **Change file** → pick another row (`PUT` replaces cache); thread clears on file change.
6. **Clear** (header **Clear** / **Poista** when a file is selected) → `DELETE /api/drive/cache` (204); clears title, thread, and library row highlight.

On Drive view load, `GET /api/drive/cache` restores the current selection (404 = none).

The library list omits blank/untitled placeholders (e.g. *Untitled document*, *nimetön asiakirja*); the Pi filters those server-side—refresh after a backend deploy if the list looked cluttered before.

## Nano UI API usage

| Step | Method | Path | Body / notes |
|------|--------|------|----------------|
| Library | GET | `/api/drive/library?page_size=50&page_token=…` | `{ files: [{ id, name, mime_type, modified_time }], next_page_token? }` |
| Select | PUT | `/api/drive/cache` | `{ "file_id": "<id>" }` → meta incl. `name`, `truncated` |
| Current | GET | `/api/drive/cache` | 404 if none selected |
| Clear | DELETE | `/api/drive/cache` | 204 |
| Ask | POST | `/api/drive/ask` | `{ "question": "…" }` → `{ content, speak: false }` |

Legacy (still on Pi, not used by Drive panel): `GET /api/drive/files/{id}`, `…/content`, `POST /api/chat` with `url\n\nquestion`.

**Answers** appear in `#drive-thread`; home headline and TTS are not used for Drive asks.

### Error hints

API error responses include JSON `detail` when possible (language follows Pi `GOOGLE_DRIVE_LOCALE`, default `fi`). The UI shows `detail` as-is and only falls back to localized client strings when `detail` is empty.

| HTTP | Meaning |
|------|---------|
| 404 | No cache on ask, or file missing |
| 403 | Not shared with Pi Google account |
| 503 | Missing/invalid Google token → `nano-core auth-google` |

### Localization

Drive panel labels (Commands → Interface **EN/FI**, `localStorage` key `nano.calendarLang`, shared with Calendar) switch between English and Finnish. Server `detail` and ask **content** are not re-translated in the browser.

## Client code

- [`static/home-drive-core.js`](../static/home-drive-core.js) — `fetchDriveLibrary`, `putDriveCache`, `getDriveCache`, `deleteDriveCache`, `postDriveAsk`, `DRIVE_COPY` / `driveCopy`
- [`static/home-drive-ui.js`](../static/home-drive-ui.js) — library drawer, thread, `clearDriveSelection`, `applyDriveLocaleUi`, `submitDriveQuestion`