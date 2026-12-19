import { OpenWakeWord, configureOrt } from "./openwakeword/openwakeword.js";

const VENDOR_URL = new URL("./vendor/", import.meta.url).href;
const MODELS_URL = new URL("./models/wake/", import.meta.url).href;
const WORKLET_URL = new URL("./openwakeword/mic-worklet.js", import.meta.url).href;

let owwInstance = null;
let kwsAudioContext = null;
let kwsSource = null;
let kwsNode = null;
let kwsSink = null;

async function resolveWakeModels() {
  const nanoUrl = `${MODELS_URL}hey_nano_v0.1.onnx`;
  try {
    const response = await fetch(nanoUrl, { method: "HEAD" });
    if (response.ok) {
      return ["hey_nano"];
    }
  } catch {
    /* fallback below */
  }
  const jarvisUrl = `${MODELS_URL}hey_jarvis_v0.1.onnx`;
  try {
    const response = await fetch(jarvisUrl, { method: "HEAD" });
    if (response.ok) {
      return ["hey_jarvis"];
    }
  } catch {
    return [];
  }
  return [];
}

export async function startKwsOnStream(mediaStream, { threshold = 0.55, onDetection }) {
  if (!mediaStream || owwInstance) {
    return false;
  }
  configureOrt({
    wasmPaths: VENDOR_URL,
    numThreads: 1,
  });
  const wakewordModels = await resolveWakeModels();
  if (!wakewordModels.length) {
    return false;
  }
  owwInstance = await OpenWakeWord.create({
    baseUrl: MODELS_URL,
    wakewordModels,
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
  return true;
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