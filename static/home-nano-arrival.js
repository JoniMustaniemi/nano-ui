const NANO_ESSENCE_ARRIVAL_SESSION_KEY = "nano.essenceArrivalPlayed";
const NANO_ESSENCE_ARRIVAL_FOLLOW_UP_LEGACY = "How can I be of assistance?";
const NANO_ESSENCE_ARRIVAL_LINE_GAP_MS = 260;
const NANO_ESSENCE_ARRIVAL_SETTLE_MS = 560;

function getEssenceArrivalIdlePrompt() {
  if (typeof IDLE_RESPONSE === "string" && IDLE_RESPONSE.trim()) {
    return IDLE_RESPONSE.trim();
  }
  return "How can I help?";
}

function getEssenceArrivalFollowUpLine() {
  return getEssenceArrivalIdlePrompt();
}

let nanoEssenceArrivalInFlight = null;
let pendingEssenceArrivalSpeechLines = null;
let essenceArrivalSpeechRetryPromise = null;
let essenceArrivalSettleResolvers = [];

function isEssenceArrivalLayoutLocked() {
  return (
    document.body.classList.contains("nano-essence-arriving") ||
    document.body.classList.contains("nano-essence-arrived") ||
    document.body.classList.contains("nano-essence-welcome-visible") ||
    document.body.classList.contains("nano-essence-arrival-settling")
  );
}

function waitForEssenceArrivalSettle() {
  if (!isEssenceArrivalLayoutLocked() && !nanoEssenceArrivalInFlight) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    essenceArrivalSettleResolvers.push(resolve);
  });
}

function resolveEssenceArrivalSettleWaiters() {
  if (!essenceArrivalSettleResolvers.length) {
    return;
  }
  const waiters = essenceArrivalSettleResolvers;
  essenceArrivalSettleResolvers = [];
  for (const resolve of waiters) {
    resolve();
  }
}

function shouldPlayNanoEssenceArrival() {
  if (document.body.classList.contains("nano-connection-active")) {
    return false;
  }
  try {
    return window.sessionStorage.getItem(NANO_ESSENCE_ARRIVAL_SESSION_KEY) !== "1";
  } catch (_error) {
    return true;
  }
}

function markNanoEssenceArrivalPlayed() {
  try {
    window.sessionStorage.setItem(NANO_ESSENCE_ARRIVAL_SESSION_KEY, "1");
  } catch (_error) {
    // Ignore storage failures.
  }
}

function beginNanoEssenceArrivalChrome() {
  document.body.classList.add("nano-essence-arriving");
  document.body.classList.remove("nano-essence-welcome-visible");
  if (typeof clearAnswerOutput === "function") {
    clearAnswerOutput();
  }
  if (typeof clearActivityStatusDisplay === "function") {
    clearActivityStatusDisplay();
  }
}

function isEssenceArrivalSuppressingCopy() {
  return (
    document.body.classList.contains("nano-essence-arriving") ||
    (document.body.classList.contains("nano-essence-arrived") &&
      !document.body.classList.contains("nano-essence-welcome-visible"))
  );
}

function finishNanoEssenceArrivalChrome() {
  document.body.classList.remove("nano-essence-arriving");
  document.body.classList.add("nano-essence-arrived");

  const wrap = document.querySelector(".essence-canvas-wrap");
  const halo = document.querySelector(".essence-zone");
  halo?.classList.add("essence-zone--arrival-reveal");
  wrap?.classList.add("essence-canvas-wrap--arrival-reveal");
  wrap?.addEventListener(
    "animationend",
    (event) => {
      if (event.animationName !== "essenceArrivalOrbReveal") {
        return;
      }
      wrap.classList.add("essence-canvas-wrap--arrival-revealed");
    },
    { once: true },
  );
}

function clearEssenceArrivalChrome() {
  document.querySelector(".essence-zone")?.classList.remove("essence-zone--arrival-reveal");
  const wrap = document.querySelector(".essence-canvas-wrap");
  wrap?.classList.remove(
    "essence-canvas-wrap--arrival-reveal",
    "essence-canvas-wrap--arrival-revealed",
  );
}

function markEssenceArrivalHeadlineSettled() {
  const answerEl =
    typeof answerOutput !== "undefined" && answerOutput
      ? answerOutput
      : document.getElementById("answer-output");
  answerEl?.classList.add("response-headline--essence-settled");
}

function finishEssenceArrivalCopy() {
  document.body.classList.add("nano-essence-arrival-settling");
  document.body.classList.remove("nano-essence-welcome-visible");
  markEssenceArrivalHeadlineSettled();

  window.setTimeout(() => {
    document.body.classList.remove("nano-essence-arrived", "nano-essence-arrival-settling");
    clearEssenceArrivalChrome();
    if (typeof updateEssenceState === "function") {
      updateEssenceState();
    } else if (typeof syncEssenceAmbientParticles === "function") {
      syncEssenceAmbientParticles("standby");
    }
    if (typeof renderState === "function") {
      renderState();
    } else if (typeof renderActivityStatus === "function") {
      renderActivityStatus({ animate: true });
    }
    resolveEssenceArrivalSettleWaiters();
  }, NANO_ESSENCE_ARRIVAL_SETTLE_MS);
}

function queuePendingEssenceArrivalSpeech(lines) {
  const pending = (Array.isArray(lines) ? lines : [])
    .map((entry) => String(entry || "").trim())
    .filter(Boolean);
  if (!pending.length) {
    return;
  }
  pendingEssenceArrivalSpeechLines = pending;
}

function canAttemptEssenceArrivalSpeech() {
  return typeof playVoice === "function";
}

function presentEssenceArrivalLine(line, { endSequence = false } = {}) {
  return new Promise((resolve) => {
    const SPEECH_LEAD_MS = 380;
    let rollingDone = false;
    let speechDone = !canAttemptEssenceArrivalSpeech();

    const finalize = () => {
      if (!rollingDone || !speechDone) {
        return;
      }
      if (endSequence) {
        window.setTimeout(() => {
          finishEssenceArrivalCopy();
        }, 120);
      }
      resolve();
    };

    document.body.classList.add("nano-essence-welcome-visible");

    window.setTimeout(async () => {
      if (canAttemptEssenceArrivalSpeech()) {
        const spoke = await playVoice(line, {
          forcePlayback: true,
          suppressPlaybackErrorStatus: true,
        });
        if (spoke) {
          if (Array.isArray(pendingEssenceArrivalSpeechLines)) {
            const trimmed = String(line || "").trim();
            const index = pendingEssenceArrivalSpeechLines.findIndex(
              (entry) => String(entry || "").trim() === trimmed,
            );
            if (index >= 0) {
              pendingEssenceArrivalSpeechLines.splice(index, 1);
            }
            if (!pendingEssenceArrivalSpeechLines.length) {
              pendingEssenceArrivalSpeechLines = null;
            }
          }
        } else {
          const backlog = Array.isArray(pendingEssenceArrivalSpeechLines)
            ? pendingEssenceArrivalSpeechLines
            : [];
          if (!backlog.some((entry) => String(entry || "").trim() === String(line || "").trim())) {
            queuePendingEssenceArrivalSpeech([line, ...backlog]);
          }
        }
      }
      speechDone = true;
      finalize();
    }, SPEECH_LEAD_MS);

    if (typeof setAnswer !== "function") {
      rollingDone = true;
      speechDone = true;
      finalize();
      return;
    }

    setAnswer(line, {
      animate: true,
      bypassSpeechGuard: true,
      deferClearUntilSpeech: canAttemptEssenceArrivalSpeech(),
      onRevealComplete: () => {
        rollingDone = true;
        finalize();
      },
    });
  });
}

async function speakEssenceArrivalVoiceLine(line, options = {}) {
  if (!canAttemptEssenceArrivalSpeech() || !String(line || "").trim()) {
    return false;
  }
  return playVoice(line, {
    forcePlayback: true,
    suppressPlaybackErrorStatus: true,
    skipAnswerUpdate: true,
    suppressEssenceStateUpdate: true,
    suspendWakeListening: false,
    ...options,
  });
}

async function speakNanoEssenceArrivalWelcome(welcome) {
  const introLine = String(welcome || window.NANO_ESSENCE_ARRIVAL_WELCOME || "Here I am.").trim();
  const followUpLine = String(
    window.NANO_ESSENCE_ARRIVAL_FOLLOW_UP || getEssenceArrivalFollowUpLine(),
  ).trim();
  const displayLine = followUpLine || introLine;
  if (!displayLine) {
    finishEssenceArrivalCopy();
    return;
  }

  const welcomeSpeechLines = [introLine, followUpLine].filter(Boolean);
  pendingEssenceArrivalSpeechLines = welcomeSpeechLines.length ? [...welcomeSpeechLines] : null;

  document.body.classList.add("nano-essence-welcome-visible");

  if (typeof setAnswer === "function") {
    await new Promise((resolve) => {
      setAnswer(displayLine, {
        animate: true,
        revealStyle: "fade",
        bypassSpeechGuard: true,
        bypassEssenceArrivalSuppress: true,
        suppressActivityRender: true,
        isBaseState: true,
        onRevealComplete: () => {
          markEssenceArrivalHeadlineSettled();
          resolve();
        },
      });
      if (!answerOutput?.classList.contains("response-headline--fading-in")) {
        resolve();
      }
    });
  }

  await new Promise((resolve) => window.setTimeout(resolve, 160));

  if (introLine) {
    const spokeIntro = await speakEssenceArrivalVoiceLine(introLine);
    if (!spokeIntro && pendingEssenceArrivalSpeechLines) {
      queuePendingEssenceArrivalSpeech(pendingEssenceArrivalSpeechLines);
    }
  }

  if (followUpLine && followUpLine !== introLine) {
    if (!pendingEssenceArrivalSpeechLines) {
      await new Promise((resolve) => window.setTimeout(resolve, NANO_ESSENCE_ARRIVAL_LINE_GAP_MS));
    }
    await speakEssenceArrivalVoiceLine(followUpLine);
  }

  pendingEssenceArrivalSpeechLines = null;
  await new Promise((resolve) => window.setTimeout(resolve, 140));
  finishEssenceArrivalCopy();
}

async function replayPendingEssenceArrivalSpeech() {
  if (essenceArrivalSpeechRetryPromise) {
    return essenceArrivalSpeechRetryPromise;
  }
  const lines = Array.isArray(pendingEssenceArrivalSpeechLines)
    ? pendingEssenceArrivalSpeechLines.filter((line) => String(line || "").trim())
    : [];
  if (!lines.length || typeof playVoice !== "function") {
    return;
  }
  essenceArrivalSpeechRetryPromise = (async () => {
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      const spoke = await playVoice(line, {
        forcePlayback: true,
        skipAnswerUpdate: true,
        suppressPlaybackErrorStatus: true,
        suspendWakeListening: false,
      });
      if (!spoke) {
        queuePendingEssenceArrivalSpeech(lines.slice(index));
        return;
      }
    }
    pendingEssenceArrivalSpeechLines = null;
  })();
  try {
    await essenceArrivalSpeechRetryPromise;
  } finally {
    essenceArrivalSpeechRetryPromise = null;
  }
}

async function runNanoEssenceArrivalIntro() {
  if (typeof playNanoEssenceArrivalIntro !== "function") {
    return;
  }

  if (shouldReduceHeavyMotion()) {
    finishNanoEssenceArrivalChrome();
    markNanoEssenceArrivalPlayed();
    await speakNanoEssenceArrivalWelcome();
    return;
  }

  beginNanoEssenceArrivalChrome();

  const revealEssence = () => {
    finishNanoEssenceArrivalChrome();
  };

  let result;
  try {
    result = await playNanoEssenceArrivalIntro({ onHandoff: revealEssence });
  } catch (_error) {
    revealEssence();
    markNanoEssenceArrivalPlayed();
    await speakNanoEssenceArrivalWelcome();
    return;
  }

  markNanoEssenceArrivalPlayed();
  await speakNanoEssenceArrivalWelcome(result?.welcome);
}

async function maybePlayNanoEssenceArrivalIntro() {
  if (!shouldPlayNanoEssenceArrival()) {
    return;
  }
  if (nanoEssenceArrivalInFlight) {
    return nanoEssenceArrivalInFlight;
  }

  nanoEssenceArrivalInFlight = runNanoEssenceArrivalIntro().finally(() => {
    nanoEssenceArrivalInFlight = null;
  });
  return nanoEssenceArrivalInFlight;
}

window.isEssenceArrivalLayoutLocked = isEssenceArrivalLayoutLocked;
window.waitForEssenceArrivalSettle = waitForEssenceArrivalSettle;
window.isEssenceArrivalSuppressingCopy = isEssenceArrivalSuppressingCopy;
window.shouldPlayNanoEssenceArrival = shouldPlayNanoEssenceArrival;
window.beginNanoEssenceArrivalChrome = beginNanoEssenceArrivalChrome;
window.maybePlayNanoEssenceArrivalIntro = maybePlayNanoEssenceArrivalIntro;
window.getEssenceArrivalFollowUpLine = getEssenceArrivalFollowUpLine;
window.NANO_ESSENCE_ARRIVAL_FOLLOW_UP = getEssenceArrivalFollowUpLine();