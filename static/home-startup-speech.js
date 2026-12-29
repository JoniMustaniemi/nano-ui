async function waitForInitSessionSpeech() {
  if (typeof nanoEssenceArrivalInFlight !== "undefined" && nanoEssenceArrivalInFlight) {
    await nanoEssenceArrivalInFlight;
  }
  if (typeof bootGreetingSpeechPromise !== "undefined" && bootGreetingSpeechPromise) {
    await bootGreetingSpeechPromise;
  }
  try {
    await voicePlaybackQueue;
  } catch (_error) {
    /* queue errors are swallowed by playVoice */
  }
}