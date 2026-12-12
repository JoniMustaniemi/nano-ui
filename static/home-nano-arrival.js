const NANO_ESSENCE_ARRIVAL_SESSION_KEY = "nano.essenceArrivalPlayed";
const NANO_ESSENCE_ARRIVAL_FOLLOW_UP = "How can I be of assistance?";
const NANO_ESSENCE_ARRIVAL_LINE_GAP_MS = 260;

let nanoEssenceArrivalInFlight = null;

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
  if (!wrap) {
    return;
  }

  wrap.style.transition = "none";
  wrap.style.opacity = "0";
  wrap.style.visibility = "visible";
  wrap.style.transform = "scale(0.42)";
  wrap.style.filter = "blur(10px)";
  halo?.classList.add("essence-zone--arrival-reveal");

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      wrap.style.transition = [
        "opacity 1.6s cubic-bezier(0.33, 0, 0.2, 1)",
        "transform 2.8s cubic-bezier(0.45, 0.05, 0.15, 1)",
        "filter 2.2s cubic-bezier(0.33, 0, 0.2, 1)",
      ].join(", ");
      wrap.style.opacity = "1";
      wrap.style.transform = "scale(1)";
      wrap.style.filter = "blur(0px)";
    });
  });

  window.setTimeout(() => {
    wrap.style.transition = "";
    wrap.style.opacity = "";
    wrap.style.transform = "";
    wrap.style.filter = "";
    wrap.style.visibility = "";
    if (typeof updateEssenceState === "function") {
      updateEssenceState();
    } else if (typeof syncEssenceAmbientParticles === "function") {
      syncEssenceAmbientParticles("standby");
    }
  }, 3000);
}

function finishEssenceArrivalCopy() {
  document.body.classList.remove("nano-essence-welcome-visible");
  document.body.classList.remove("nano-essence-arrived");
  if (typeof updateEssenceState === "function") {
    updateEssenceState();
  } else if (typeof syncEssenceAmbientParticles === "function") {
    syncEssenceAmbientParticles("standby");
  }
  if (typeof restoreBaseAnswer === "function") {
    restoreBaseAnswer();
  } else if (typeof renderActivityStatus === "function") {
    renderActivityStatus();
  }
}

function presentEssenceArrivalLine(line, { endSequence = false } = {}) {
  return new Promise((resolve) => {
    const SPEECH_LEAD_MS = 380;
    let rollingDone = false;
    let speechDone = typeof voiceAvailable === "undefined" || !voiceAvailable;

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
      if (voiceAvailable && typeof playVoice === "function") {
        try {
          await playVoice(line);
        } catch (_error) {
          // Rolling text still shows the welcome line.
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
      deferClearUntilSpeech:
        typeof voiceAvailable !== "undefined" && voiceAvailable,
      onRevealComplete: () => {
        rollingDone = true;
        finalize();
      },
    });
  });
}

async function speakNanoEssenceArrivalWelcome(welcome) {
  const introLine = String(welcome || window.NANO_ESSENCE_ARRIVAL_WELCOME || "Here I am.").trim();
  const followUpLine = String(
    window.NANO_ESSENCE_ARRIVAL_FOLLOW_UP || NANO_ESSENCE_ARRIVAL_FOLLOW_UP,
  ).trim();
  if (!introLine) {
    finishEssenceArrivalCopy();
    return;
  }
  await new Promise((resolve) => window.setTimeout(resolve, 220));
  await presentEssenceArrivalLine(introLine);
  if (!followUpLine) {
    finishEssenceArrivalCopy();
    return;
  }
  await new Promise((resolve) => window.setTimeout(resolve, NANO_ESSENCE_ARRIVAL_LINE_GAP_MS));
  await presentEssenceArrivalLine(followUpLine, { endSequence: true });
}

async function runNanoEssenceArrivalIntro() {
  if (typeof playNanoEssenceArrivalIntro !== "function") {
    return;
  }

  if (typeof prefersReducedNanoMotion === "function" && prefersReducedNanoMotion()) {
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

window.isEssenceArrivalSuppressingCopy = isEssenceArrivalSuppressingCopy;
window.shouldPlayNanoEssenceArrival = shouldPlayNanoEssenceArrival;
window.beginNanoEssenceArrivalChrome = beginNanoEssenceArrivalChrome;
window.maybePlayNanoEssenceArrivalIntro = maybePlayNanoEssenceArrivalIntro;
window.NANO_ESSENCE_ARRIVAL_FOLLOW_UP = NANO_ESSENCE_ARRIVAL_FOLLOW_UP;