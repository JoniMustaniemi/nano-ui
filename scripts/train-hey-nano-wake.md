# Train a custom hey nano wake model

Use [openWakeWord](https://github.com/dscripka/openWakeWord) on a development machine (not on the Pi).

## Steps

1. Create a venv and install openWakeWord plus training extras per the upstream repo.
2. Collect WAV clips (16 kHz mono): speakers saying **hey nano**, **hay nano**, **hey nanna**, plus hard negatives (TV, speech without the wake phrase).
3. Train a small wake word classifier following upstream `notebooks/training_models.ipynb` (or current docs).
4. Export ONNX named **`hey_nano_v0.1.onnx`** compatible with openWakeWord's embedding pipeline (same input shape as `hey_jarvis_v0.1.onnx`).
5. Copy into `nano-ui/static/models/wake/` and redeploy the UI.

## Verify in browser

- Open Nano on Android with debug mode.
- **KWS** should read `listening`.
- Say the wake phrase; **Wake src** should be `kws` and score should appear briefly in **KWS**.

If detection is too eager or too dull, adjust `ANDROID_KWS_THRESHOLD` in `static/home-voice-kws.js` (default `0.55`).