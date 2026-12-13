# Room light (EGLO / awox-mesh)

nano-ui does not talk to the awox-mesh bridge directly. Quick actions come from **nano-core** tool metadata and run through the normal chat pipeline.

## Requirements on the Pi

- nano-core build that registers the room light agent tools and supports the **command fast path** on `POST /api/chat`.
- In `/home/nano/nano-core/.env` (or your core `.env`):

  ```env
  AWOX_BRIDGE_ENABLED=true
  AWOX_BRIDGE_BASE_URL=http://127.0.0.1:8087
  ```

- `awox-mesh` user service running; bridge health should report connected:

  ```bash
  curl -s http://127.0.0.1:8087/health
  ```

- Restart core after env changes: `sudo systemctl restart nano-core`.

Mesh credentials and bridge setup are **not** exposed in nano-ui. See nano-core **`deploy/awox-light.md`** for ops detail.

## UI behavior

1. On load, the UI calls `GET /api/tool-commands` (Bearer API key).
2. Commands with `category: "Home"` (`turn_room_light_on`, `turn_room_light_off`) render as quick-action cards.
3. **Brightness** and **Warmth** sliders on the Home panel (0–100%). Releasing a slider sends the command fast path for `set_room_light`. The preset “Dim light” card is hidden in favor of the sliders.
4. When Home commands exist, a **Home** tile appears on the Apps hub (`category-home`).
5. **Light on/off** send the canonical tool `message` only (for example `Turn off the room light`). Core matches that string on the direct tool fast path. **Brightness/warmth sliders** send the command envelope (`source`, `tool_id`, `arguments`); if core returns HTTP 500, the UI retries once with a spoken-style brightness/warmth message.
6. **Voice** and typed chat use the same `/api/chat` path with natural language only — no `source` / `tool_id` from the client.
7. Activity headlines while the agent runs may appear via `GET /api/events` (SSE), same as other tools.
8. Room light commands skip the generic pre-request task ack for a snappier feel; the UI still waits on HTTP 200 for the authoritative `content` result.

There is no settings screen for `AWOX_BRIDGE_*`. If the bridge is down, the assistant surfaces a normal error in chat (`content` at HTTP 200).

## Command fast path (Home controls)

For Home button and slider actions, nano-ui sends:

```json
{
  "message": "<tool message or Set the room light>",
  "mode": "agent",
  "source": "command",
  "tool_id": "<turn_room_light_on | turn_room_light_off | set_room_light>",
  "arguments": {}
}
```

- `source` must be `"command"`.
- `tool_id` must be one of the allowlisted room light tools.
- On/off: `arguments` is `{}`; `message` is the string from tool-commands (for example `Turn off the room light`).
- Brightness / warmth sliders: `tool_id` is `set_room_light`, `message` is `Set the room light`, and `arguments` includes both current slider values, for example `{ "brightness": 50, "warmth": 40 }` (0–100, clamped server-side).

## Manual verification

1. Open Apps → **Home** → tap **Light off** (or on) or move a slider.
2. Confirm Network: `POST /api/chat` includes `source`, `tool_id`, and `arguments` for Home controls.
3. Confirm the lamp changes (close the Eglo phone app while testing — one BLE client).
4. Optional: voice — “turn off the light” with wake word enabled; request body should **not** include `source` / `tool_id`.