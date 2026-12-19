import { OpenWakeWord, configureOrt } from "./openwakeword/openwakeword.js";

const VENDOR_URL = new URL("./vendor/", import.meta.url).href;
const MODELS_URL = new URL("./models/wake/", import.meta.url).href;
const WORKLET_URL = new URL("./openwakeword/mic-worklet.js", import.meta.url).href;

let owwInstance = null;
let kwsAudioContext = null;
let kwsSource = null;
let kwsNode = null;
let kwsSink = null;

function isAndroidKwsDevJarvisEnabled() {
  try {
    if (globalThis.localStorage?.getItem("nano.androidKwsDevJarvis") === "1") {
      return true;
    }
  } catch {
    /* ignore */
  }
  try {
    const params = new URLSearchParams(globalThis.location?.search || "");
    return params.get("debugWake") === "jarvis";
  } catch {
    return false;
  }
}

export async function probeHeyNanoWakeModel() {
  const nanoUrl = `${MODELS_URL}hey_nano_v0.1.onnx`;
  try {
    const response = await fetch(nanoUrl, { method: "HEAD" });
    return response.ok;
  } catch {
    return false;
  }
}

async function resolveWakeModels() {
  const nanoUrl = `${MODELS_URL}hey_nano_v0.1.onnx`;
  try {
    const response = await fetch(nanoUrl, { method: "HEAD" });
    if (response.ok) {
      return { models: ["hey_nano"], primary: true };
    }
  } catch {
    /* no nano model */
  }
  if (!isAndroidKwsDevJarvisEnabled()) {
    return { models: [], primary: false };
  }
  const jarvisUrl = `${MODELS_URL}hey_jarvis_v0.1.onnx`;
  try {
    const response = await fetch(jarvisUrl, { method: "HEAD" });
    if (response.ok) {
      return { models: ["hey_jarvis"], primary: false };
    }
  } catch {
    return { models: [], primary: false };
  }
  return { models: [], primary: false };
}

export async function startKwsOnStream(mediaStream, { threshold = 0.55, onDetection }) {
  if (!mediaStream || owwInstance) {
    return { started: false, primary: false };
  }
  configureOrt({
    wasmPaths: VENDOR_URL,
    numThreads: 1,
  });
  const resolved = await resolveWakeModels();
  if (!resolved.models.length) {
    return { started: false, primary: false };
  }
  owwInstance = await OpenWakeWord.create({
    baseUrl: MODELS_URL,
    wakewordModels: resolved.models,
    threshold,
    onDetection,
  });

  const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
  try {
    kwsAudioContext = new AudioCtx({ sampleRate: 16000 });
  } catch {
    kwsAudioContext = new AudioCtx();
  }
  if (kwsAudioContext.state === "suspended") {
    await kwsAudioContext.resume();
  }
  await kwsAudioContext.audioWorklet.addModule(WORKLET_URL);
  kwsSource = kwsAudioContext.createMediaStreamSource(mediaStream);
  kwsNode = new AudioWorkletNode(kwsAudioContext, "pcm-worklet");
  kwsNode.port.onmessage = (event) => {
    void owwInstance.predict(event.data);
  };
  kwsSource.connect(kwsNode);
  kwsSink = kwsAudioContext.createGain();
  kwsSink.gain.value = 0;
  kwsNode.connect(kwsSink);
  kwsSink.connect(kwsAudioContext.destination);
  return { started: true, primary: resolved.primary };
}

export async function stopKws() {
  if (kwsNode) {
    kwsNode.port.onmessage = null;
  }
  try {
    kwsSource?.disconnect();
    kwsNode?.disconnect();
    kwsSink?.disconnect();
  } catch {
    /* ignore */
  }
  if (kwsAudioContext) {
    await kwsAudioContext.close().catch(() => undefined);
  }
  if (owwInstance) {
    await owwInstance.reset().catch(() => undefined);
  }
  kwsAudioContext = null;
  kwsSource = null;
  kwsNode = null;
  kwsSink = null;
  owwInstance = null;
}