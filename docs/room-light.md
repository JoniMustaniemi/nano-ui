# Room light (EGLO / awox-mesh)

nano-ui does not talk to the awox-mesh bridge directly. Quick actions come from **nano-core** tool metadata and run through the normal chat pipeline.

## Requirements on the Pi

- nano-core build that registers the room light agent tools.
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
3. **Brightness** is a slider on the Home panel (0–100%). Releasing the slider sends `Set the room light to N% brightness` via chat (same intent as the `set_room_light` tool). The preset “Dim light” card is hidden in favor of the slider.
4. When Home commands exist, a **Home** tile appears on the Apps hub (`category-home`).
5. Tapping on/off cards sends `POST /api/chat` with that command’s **`message`** string (for example `Turn off the room light`), not the tool id.
6. **Voice** uses the same chat path — e.g. “set the room light to thirty percent brightness” — no separate UI control.
7. Activity headlines while the agent runs may appear via `GET /api/events` (SSE), same as other tools.

There is no settings screen for `AWOX_BRIDGE_*`. If the bridge is down, the assistant surfaces a normal error in chat.

## Manual verification

1. Open Apps → **Home** → tap **Light off** (or on / dim).
2. Confirm Network: `POST /api/chat` with the expected message.
3. Confirm the lamp changes (close the Eglo phone app while testing — one BLE client).
4. Optional: voice — “turn off the light” with wake word enabled.