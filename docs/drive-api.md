# Google Drive (read-only) — nano-ui integration

Nano Core exposes read-only Google Drive access (agent tool + optional REST). Nano UI provides a full-screen **Google Drive** view for asking questions about files.

## Prerequisites (Pi)

- Valid `token.json` with `drive.readonly` (re-run `nano-core auth-google` after enabling the Drive API in GCP).
- The Google account on the Pi must be able to open the file in Drive (sharing).

## Opening Drive mode

- **Commands → Interface → Google Drive** (supplemental `open_drive` client action).

## How users ask

1. Open **Choose file** and paste a web URL (any `https://` link, or a Google Drive file link / ID), then **Select file**.
2. Type a question in the composer and send.

The client calls `POST /api/chat` with `{ "message": "...", "mode": "agent" }` and body:

`{canonical_url}\n\n{question}`

The UI does **not** add English wrappers (`Context file`, `Question:`). Reply language follows the user’s question text (e.g. Finnish in → Finnish out), same as normal chat.

## File metadata (REST)

Same Bearer `API_KEY` as other `/api/*` routes (`nanoFetch`).

| Method | Path | Response |
|--------|------|----------|
| GET | `/api/drive/files/{file_id}` | JSON `{ id, name, mime_type, size }` — used for the Drive view file title |

`GET /api/drive/files/{file_id}/content` remains available for debugging or other clients; the Drive UI does not show inline file preview.

**Answers** appear as plain text in the Drive conversation thread (`#drive-thread`); the home headline and TTS are not used for Drive asks.

### Error hints

| HTTP | Meaning |
|------|---------|
| 503 | Missing/invalid Google token on Pi → run `nano-core auth-google` |
| 404 / 403 | File missing or not shared with the Pi account |

## Out of scope (v1)

- Drive file picker / `files.list`
- Saved link bookmarks
- Write/edit to Drive
- `mode: "chat"` for automatic Drive reads