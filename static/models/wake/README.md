# Android wake word models (openWakeWord)

Nano's Android PWA loads ONNX models from this directory for on-device **"hey nano"** detection.

## Bundled baseline (openWakeWord)

These files are required for every install:

- `melspectrogram.onnx`
- `embedding_model.onnx`
- `hey_nano_v0.1.onnx` — **custom** wake word (see below)

`scripts/download-wake-models.ps1` downloads the shared feature models and `hey_jarvis_v0.1.onnx` for pipeline testing only. **Jarvis is not the production wake word.**

## Train `hey_nano_v0.1.onnx`

1. Install [openWakeWord](https://github.com/dscripka/openWakeWord) in a Python venv on your dev machine.
2. Record 200–500 clips of people saying **"hey nano"** (and similar: hay nano, hey nanna) plus diverse background noise.
3. Follow openWakeWord custom model training docs; export ONNX as `hey_nano_v0.1.onnx`.
4. Copy the file into this folder on the Pi / static host next to `melspectrogram.onnx` and `embedding_model.onnx`.
5. Redeploy **nano-ui** (no nano-core change required for the model swap).

Until `hey_nano_v0.1.onnx` exists, the bridge may load `hey_jarvis_v0.1.onnx` only to verify the ONNX pipeline during development. Production should ship a trained **hey nano** model; Jarvis is not an end-user wake phrase.

## Manual checklist (Android)

1. Enable voice mode; debug panel shows **KWS** = `listening` when models are loaded.
2. Say **hey nano** only → ack in ~1s; **Wake src** = `kws`.
3. Say **hey nano**, pause, then a command → agent runs; **STT ms** shows Pi latency.
4. One breath: **hey nano, turn on the lights** → single command execution.
5. Pi offline → KWS + UI ack still work; command shows an error.