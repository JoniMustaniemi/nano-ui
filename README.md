# Nano UI

Web front end for [Nano Core](https://github.com/JoniMustaniemi/nano-core). Open it in a browser to use Nano on the Raspberry Pi.

This repository is part of the **Nano** project:

| Project | What it is |
|---------|------------|
| [**Nano Core**](https://github.com/JoniMustaniemi/nano-core) | The assistant on your Raspberry Pi: chat, voice, timers, calendar, and the API other clients call. |
| [**Nano UI**](https://github.com/JoniMustaniemi/nano-ui) | **This repo.** Browser front end for Nano Core. |
| [**Nano Watch**](https://github.com/JoniMustaniemi/nano-watch-companion) | Windows tray app: watch displays, run screen rules, optionally forward matches to Core. |
| [**Nano SailfishOS**](https://github.com/JoniMustaniemi/nano-sailfishOS) | Thin Android chat client for the Commodore Callback 8020 (text + quick commands, no browser). |

## How it works

```mermaid
flowchart LR
  browser[Browser]
  pi[Nano Core on Raspberry Pi]
  browser --> pi
```

Nano UI runs in the browser. Nano Core runs on the Raspberry Pi. Together they handle chat, voice, timers, calendar, and the rest.

## What Nano can do

### Chat and voice

- **Text** — double-click the essence orb on the home screen to type a message (keyboard closes after send); voice remains the main way to talk to Nano
- **Voice** — say “hey nano”, then ask or command; Nano can speak back on the Raspberry Pi speaker
- **Push-to-talk** — hold the mic button to speak from the browser when voice is available
- **Follow-ups** — Nano can ask yes/no questions or wait for a short answer (for example when confirming something)
- **Presence checks** — Nano can ask if you are there before continuing with something sensitive

### Timers and stopwatches

- Set **countdown timers** and get notified when they finish
- Run **stopwatches** and stop them when done
- Rename, cancel, or clear timers from the screen

### Calendar

- Connect a **Google Calendar** account on the Raspberry Pi and browse events in month, week, or day view
- Switch between calendars from the screen
- Set **meeting reminders** on upcoming events — 15 minutes, 30 minutes, or 1 hour before start

### Google Drive

- Open **Google Drive** from Commands to ask questions about files
- Save Drive links locally in the browser, paste a link or file ID, or ask a general question with no file
- Optional read-only preview via the Pi API; Nano reads files in agent mode when you ask

### Weather

- See **current weather** using your browser’s location

### Memory and files

- Review **internal follow-up notes** Nano keeps for later
- **Wipe stored data** after you confirm — useful when you want a fresh start
- Ask Nano to **read, write, and list files** in its workspace, or run small scripts locally (through chat or voice)

### Stay informed

- See what Nano is doing: standby, working, or if something went wrong
- Open **Brains** to read the activity log and see what happened behind the scenes
- Run a **health check** or **system analysis** and get a plain-language report on database, voice, model, and hardware
- Check **CPU temperature** on the Raspberry Pi
- See the **clock** and **Nano version**

### When Nano starts up

- On the Raspberry Pi, Nano can **check for updates** when it starts and pull the latest version automatically
- If the connection drops after a **restart** or **reboot**, the page waits and reconnects when Nano is back

### System actions

With confirmation, you can ask Nano to:

- **Restart** the Nano service on the Raspberry Pi
- **Reboot** the Raspberry Pi

## Connection settings

When the UI is not using the hosted `/api` proxy, open **Commands → Connection** and point it at your Pi:

| Field | Value |
|-------|-------|
| **API URL** | `http://<PI-IP>:8080` |
| **API key** | Same value as `API_KEY` in `/home/nano/nano-core/.env` |

Do **not** use:

- `http://localhost:8080` from another PC — that is your PC, not the Pi
- `http://<PI-IP>:8000` — that is hailo-ollama, not Nano

Get the Pi IP on the Pi:

```bash
hostname -I
```

Test from your PC before opening nano-ui:

```bash
curl http://<PI-IP>:8080/api/health
```

If the page loads but chat/API fails:

- F12 → Network → **401** = wrong API key
- F12 → Network → **CORS** = add the UI origin to the Pi `.env`, for example `CORS_ALLOWED_ORIGINS=["http://localhost:3000"]`, then run `sudo systemctl restart nano-core`

## Front-end module map

The home screen loads classic scripts in a fixed order from [`static/home-modules.json`](static/home-modules.json). [`static/home-entry.js`](static/home-entry.js) fetches that manifest and appends each file after the shared `nano-*` scripts from [`index.html`](index.html).

| Domain | Scripts (load order within the group) |
|--------|----------------------------------------|
| Shell | `home-dom.js`, `home-state.js`, `home-ui-*` (essence, chrome, speech, intent, status, answer, orchestrator), `home-debug.js`, `home-bootstrap.js` |
| Connection | `nano-api.js`, `nano-connection-particles.js`, `nano-connection-overlay.js`, `nano-settings.js` (from HTML only) |
| Voice | `home-voice-controls.js`, `home-voice-wake.js`, `home-voice-pending.js`, `home-voice-recognition.js`, `home-voice-playback.js` |
| Timers | `home-timer-api.js` through `home-timer-flow.js`, `home-timers.js`, `home-stopwatches.js` |
| Calendar / Drive | `home-calendar-*`, `home-meeting-reminders.js`, `home-drive-*` |
| Commands UI | `home-tool-commands-data.js`, `home-tool-commands-render.js`, `home-tool-commands.js`, `home-ui-commands.js` |

New feature code should add a `static/home-….js` file and a single entry in `home-modules.json` (do not duplicate script tags in `index.html`). [`tests/test_home.py`](tests/test_home.py) checks that every `home-*.js` file is listed in the manifest.

### JavaScript conventions

Scripts are classic globals, not bundled modules. Share behavior with `window.name = …` and respect manifest order.

| Topic | Convention |
|-------|------------|
| **Functions** | Prefer ES6 **arrow** syntax: `const fn = () => { … }`. Avoid new `function fn() { … }` declarations except when hoisting is required. |
| **Exports** | Assign public entry points on `window` at the end of the file (or once after definition). |
| **New files** | One concern per `static/home-….js` / `static/nano-….js` file; register in `home-modules.json` when part of the home bundle. |

Agent-facing detail: [`.cursor/rules/javascript-style.mdc`](.cursor/rules/javascript-style.mdc).

## Handoff docs (nano-core)

Specs written from the UI side for backend work on the Pi:

- [Meeting reminders API](./docs/meeting-reminders-api.md) — calendar reminder persistence (implemented in core)

## Hosting

The site is hosted on [Cloudflare Pages](https://pages.cloudflare.com/). Static files are served from the repo root, and `/api/*` requests are proxied to the Raspberry Pi by a Pages Function.
