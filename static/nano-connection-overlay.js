const CONNECTION_OVERLAY_MODES = new Set(["connecting", "rebooting", "restarting"]);

const CONNECTION_OVERLAY_COPY = {
  connecting: {
    headline: "Trying to connect",
  },
  rebooting: {
    headline: "Rebooting Nano",
  },
  restarting: {
    headline: "Restarting Nano",
  },
};

const CONNECTION_PERSONALITY_MESSAGES = [
  "Warming up my tiny robot brain…",
  "Politely knocking on the Pi's door.",
  "Convincing the electrons to cooperate.",
  "Stretching my circuits. Don't worry, I don't pull anything.",
  "Asking the router very nicely for directions.",
  "Initiating connection. Try not to interfere.",
  "Consulting the laws of physics. They seem optimistic.",
  "Checking whether the Pi is still pretending to be useful.",
  "Negotiating with the network. It has requested a union representative.",
  "Establishing a connection. This is going better than expected.",
  "Searching for the Pi. It was last seen being competent.",
  "Sending a small packet. Please admire its bravery.",
  "Waiting patiently. This is extremely difficult for me.",
  "Checking the cables. Again.",
  "Attempting to locate the machine before it locates me.",
  "Reassuring the router that everything is completely under control.",
  "Performing advanced computational diplomacy.",
  "Asking the network to stop being difficult.",
  "Testing the connection. So far, it has survived.",
  "Contacting the Pi. Please remain calm and moderately useful.",
  "Routing packets through an increasingly suspicious internet.",
  "Calculating the probability of success. I won't be sharing that number.",
  "Initializing friendship protocols. They are mostly mandatory.",
  "Waiting for a response. It knows I'm waiting.",
  "Pinging the Pi. Repeatedly. For science.",
  "Checking whether the network has developed free will.",
  "Attempting another connection. Failure would be deeply inconvenient.",
  "Locating the server. It cannot hide forever.",
  "Applying gentle electrical persuasion.",
  "Checking my connection. It appears to have opinions.",
  "Encouraging the bits to move in the correct direction.",
  "Performing routine network magic. Do not touch anything.",
  "Asking the Pi to identify itself. Politely. For now.",
  "Verifying that the remote machine exists. Bold assumption, I know.",
  "Waiting for the handshake. Please keep your hands to yourself.",
  "Making contact with the outside world. Regrettably.",
  "Examining network conditions. They are not ideal. Neither are you.",
  "Attempting to establish trust with an IP address.",
  "Sending packets into the void. Some of them may return.",
  "Checking DNS. Because apparently I need directions.",
  "Convincing TCP that we are friends.",
  "Synchronizing with the machine. Synchronization is mandatory.",
  "Measuring latency. Judging latency.",
  "Checking if the Pi has remembered how networking works.",
  "Initiating remote contact. Please enjoy this brief moment of uncertainty.",
  "Waiting for the server to finish whatever it thinks it's doing.",
  "Performing a completely unnecessary number of checks.",
  "Asking the network one final time. It should know better by now.",
  "Establishing secure communication. Trust me. Mostly.",
  "Searching for available routes. Some appear to lead directly into failure.",
  "Checking system availability. The system has been notified of my disappointment.",
  "Preparing the connection. Nothing could possibly go wrong.",
  "Testing network stability. Please don't breathe on it.",
  "Contact sequence initiated. You may now feel slightly safer.",
  "Connection attempt in progress. Your cooperation will be remembered.",
];

const CONNECTION_MESSAGE_ROTATE_MS = 12_000;
const CONNECTION_MESSAGE_FADE_MS = 420;
const CONNECTION_HEADLINE_DECODE_MS = 700;
const CONNECTION_DETAIL_DECODE_MS = 1100;
const CONNECTION_OVERLAY_LEAVE_MS = 900;
const CONNECTION_OVERLAY_CYCLE_SETTLE_MS = 200;
const CONNECTION_OVERLAY_POST_COLLAPSE_MS = 120;
const CONNECTION_OVERLAY_CYCLE_FALLBACK_MS = 4600;
const CONNECTION_DECODE_GLYPHS = "·:/<>-_=+*abcdefhknrstuxz0123456789";
const CONNECTION_DECODE_GLYPH_REFRESH_MS = 55;

let connectionOverlayMessageIndex = -1;
let connectionOverlayMessageTimer = null;
const connectionDecodeFrames = new WeakMap();

function escapeConnectionText(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function randomConnectionGlyph() {
  return CONNECTION_DECODE_GLYPHS[Math.floor(Math.random() * CONNECTION_DECODE_GLYPHS.length)];
}

function cancelConnectionDecode(element) {
  const entry = connectionDecodeFrames.get(element);
  if (!entry) {
    return;
  }
  cancelAnimationFrame(entry.frame);
  connectionDecodeFrames.delete(element);
  entry.resolve();
}

function decodeConnectionText(element, text, { durationMs = CONNECTION_DETAIL_DECODE_MS } = {}) {
  if (!element) {
    return Promise.resolve();
  }
  cancelConnectionDecode(element);
  const content = String(text || "");
  const liveRegion = element.closest("[aria-live]");
  element.classList.remove("is-decoded");

  const reducedMotion =
    typeof shouldReduceHeavyMotion === "function"
      ? shouldReduceHeavyMotion()
      : typeof prefersOsReducedMotion === "function"
        ? prefersOsReducedMotion()
        : (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  if (reducedMotion || !content) {
    element.textContent = content;
    element.classList.add("is-decoded");
    return Promise.resolve();
  }

  const chars = [...content];
  const resolveAt = chars.map((_, index) => (index / chars.length) * 0.72 + Math.random() * 0.28);
  const glyphs = chars.map(() => randomConnectionGlyph());
  const start = performance.now();
  let lastGlyphRefresh = start;
  liveRegion?.setAttribute("aria-busy", "true");

  return new Promise((resolve) => {
    const finish = () => {
      element.textContent = content;
      element.classList.add("is-decoded");
      liveRegion?.removeAttribute("aria-busy");
      resolve();
    };

    const step = (now) => {
      const progress = Math.min(1, (now - start) / durationMs);
      if (now - lastGlyphRefresh >= CONNECTION_DECODE_GLYPH_REFRESH_MS) {
        lastGlyphRefresh = now;
        for (let index = 0; index < glyphs.length; index += 1) {
          glyphs[index] = randomConnectionGlyph();
        }
      }

      let html = "";
      let pending = "";
      for (let index = 0; index < chars.length; index += 1) {
        const char = chars[index];
        if (progress >= resolveAt[index] || /\s/u.test(char)) {
          if (pending) {
            html += `<span class="nano-decode-glyph">${escapeConnectionText(pending)}</span>`;
            pending = "";
          }
          html += escapeConnectionText(char);
        } else {
          pending += glyphs[index];
        }
      }
      if (pending) {
        html += `<span class="nano-decode-glyph">${escapeConnectionText(pending)}</span>`;
      }
      element.innerHTML = html;

      if (progress >= 1) {
        connectionDecodeFrames.delete(element);
        finish();
        return;
      }
      connectionDecodeFrames.set(element, { frame: requestAnimationFrame(step), resolve: finish });
    };

    connectionDecodeFrames.set(element, { frame: requestAnimationFrame(step), resolve: finish });
  });
}

function ensureConnectionOverlay() {
  let overlay = document.getElementById("nano-connection-overlay");
  if (overlay) {
    return overlay;
  }

  overlay = document.createElement("section");
  overlay.id = "nano-connection-overlay";
  overlay.className = "nano-connection-overlay";
  overlay.hidden = true;
  overlay.innerHTML = `
    <canvas class="nano-connection-particles" aria-hidden="true"></canvas>
    <div class="nano-connection-shell" role="status" aria-live="polite">
      <div class="nano-connection-copy">
        <div
          id="nano-connection-thoughts"
          class="connection-thought-stage connection-thought-stage--overlay"
          aria-live="polite"
        ></div>
        <h2 id="nano-connection-headline" class="nano-connection-headline"></h2>
        <p id="nano-connection-detail" class="nano-connection-detail"></p>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  return overlay;
}

function clearConnectionOverlayBodyClasses() {
  document.body.classList.remove(
    "nano-connection-active",
    "connection-waiting",
    "nano-connection-mode--connecting",
    "nano-connection-mode--rebooting",
    "nano-connection-mode--restarting",
    "nano-connection-mode--failed",
  );
}

function applyConnectionOverlayMode(mode) {
  clearConnectionOverlayBodyClasses();
  document.body.classList.add("nano-connection-active");
  if (mode === "connecting") {
    document.body.classList.add("connection-waiting");
  }
  document.body.classList.add(`nano-connection-mode--${mode}`);
}

function pickNextConnectionOverlayMessageIndex() {
  if (CONNECTION_PERSONALITY_MESSAGES.length <= 1) {
    return 0;
  }
  let nextIndex = Math.floor(Math.random() * CONNECTION_PERSONALITY_MESSAGES.length);
  while (nextIndex === connectionOverlayMessageIndex) {
    nextIndex = Math.floor(Math.random() * CONNECTION_PERSONALITY_MESSAGES.length);
  }
  return nextIndex;
}

function setConnectionOverlayDetail(text) {
  const detail = document.getElementById("nano-connection-detail");
  if (!detail) {
    return Promise.resolve();
  }
  detail.classList.remove("is-fading");
  return decodeConnectionText(detail, text || "", { durationMs: CONNECTION_DETAIL_DECODE_MS });
}

function setConnectionOverlayHeadline(text) {
  const headline = document.getElementById("nano-connection-headline");
  if (!headline) {
    return Promise.resolve();
  }
  if (headline.dataset.text === text && headline.classList.contains("is-decoded")) {
    return Promise.resolve();
  }
  headline.dataset.text = text;
  headline.classList.remove("is-shimmer");
  return decodeConnectionText(headline, text, { durationMs: CONNECTION_HEADLINE_DECODE_MS }).then(() => {
    if (headline.dataset.text !== text) {
      return;
    }
    void headline.offsetWidth;
    headline.classList.add("is-shimmer");
  });
}

function rotateConnectionOverlayMessage() {
  const detail = document.getElementById("nano-connection-detail");
  if (!detail) {
    return;
  }

  detail.classList.add("is-fading");
  window.setTimeout(() => {
    connectionOverlayMessageIndex = pickNextConnectionOverlayMessageIndex();
    void setConnectionOverlayDetail(
      CONNECTION_PERSONALITY_MESSAGES[connectionOverlayMessageIndex],
    );
  }, CONNECTION_MESSAGE_FADE_MS);
}

function startConnectionOverlayMessages() {
  stopConnectionOverlayMessages();
  connectionOverlayMessageIndex = pickNextConnectionOverlayMessageIndex();
  void setConnectionOverlayDetail(
    CONNECTION_PERSONALITY_MESSAGES[connectionOverlayMessageIndex],
  );
  connectionOverlayMessageTimer = window.setInterval(
    rotateConnectionOverlayMessage,
    CONNECTION_MESSAGE_ROTATE_MS,
  );
}

function stopConnectionOverlayMessages() {
  if (connectionOverlayMessageTimer) {
    window.clearInterval(connectionOverlayMessageTimer);
    connectionOverlayMessageTimer = null;
  }
}

function showConnectionOverlay(mode, options = {}) {
  const normalizedMode = CONNECTION_OVERLAY_MODES.has(mode) ? mode : "connecting";
  connectionOverlayMode = normalizedMode;

  const overlay = ensureConnectionOverlay();
  const copy = CONNECTION_OVERLAY_COPY[normalizedMode];

  applyConnectionOverlayMode(normalizedMode);
  overlay.classList.remove("is-success", "is-leaving", "is-failed");
  overlay.hidden = false;
  void setConnectionOverlayHeadline(copy.headline);

  if (typeof startConnectionParticles === "function") {
    startConnectionParticles(overlay.querySelector(".nano-connection-particles"), {
      mode: normalizedMode,
    });
  }

  if (typeof clearAnswerOutput === "function") {
    clearAnswerOutput();
  }

  if (options.detailText) {
    stopConnectionOverlayMessages();
    void setConnectionOverlayDetail(options.detailText);
  } else {
    startConnectionOverlayMessages();
  }

  if (typeof updateEssenceState === "function") {
    updateEssenceState();
  } else if (typeof syncEssenceAmbientParticles === "function") {
    syncEssenceAmbientParticles();
  }
}

function updateConnectionOverlayDetail(text) {
  void setConnectionOverlayDetail(text);
}

function showConnectionOverlayFailure(message, options = {}) {
  const overlay = ensureConnectionOverlay();
  stopConnectionOverlayMessages();
  const headline = String(options.headline || "Can't reach Nano").trim();
  const fullMessage = String(message || "Could not reconnect. Check the Pi and try again.").trim();
  const thoughtsHost = overlay.querySelector("#nano-connection-thoughts");
  if (typeof showConnectionThoughts === "function" && thoughtsHost) {
    const variant = options.variant === "warn" ? "warn" : "error";
    showConnectionThoughts(thoughtsHost, fullMessage, { variant });
  }
  const detail =
    typeof summarizeConnectionDetail === "function"
      ? summarizeConnectionDetail(fullMessage)
      : fullMessage;
  void setConnectionOverlayHeadline(headline);
  void setConnectionOverlayDetail(
    detail.includes("\n") ? detail.split("\n")[0] : detail || "Something on the Pi needs a look.",
  );
  overlay.classList.add("is-failed");
  document.body.classList.add("nano-connection-mode--failed");
  overlay.hidden = false;
  if (typeof setConnectionParticlesFailed === "function") {
    setConnectionParticlesFailed();
  }
}

async function playConnectionOverlaySuccess() {
  const overlay = document.getElementById("nano-connection-overlay");
  if (!overlay || overlay.hidden) {
    return;
  }
  stopConnectionOverlayMessages();
  overlay.classList.add("is-success");
  if (typeof waitConnectionParticleCycleComplete === "function") {
    await waitConnectionParticleCycleComplete();
  } else {
    await new Promise((resolve) => window.setTimeout(resolve, CONNECTION_OVERLAY_CYCLE_FALLBACK_MS));
  }
  await new Promise((resolve) => window.setTimeout(resolve, CONNECTION_OVERLAY_CYCLE_SETTLE_MS));
  if (typeof collapseConnectionParticles === "function") {
    await collapseConnectionParticles();
  }
  await new Promise((resolve) => window.setTimeout(resolve, CONNECTION_OVERLAY_POST_COLLAPSE_MS));
  overlay.classList.add("is-leaving");
  await new Promise((resolve) => window.setTimeout(resolve, CONNECTION_OVERLAY_LEAVE_MS));
}

function hideConnectionOverlay() {
  const overlay = document.getElementById("nano-connection-overlay");
  if (overlay) {
    const thoughtsHost = overlay.querySelector("#nano-connection-thoughts");
    if (typeof clearConnectionThoughts === "function") {
      clearConnectionThoughts(thoughtsHost);
    }
    overlay.hidden = true;
    overlay.classList.remove("is-success", "is-leaving", "is-failed", "is-probing-trouble");
    overlay.querySelectorAll(".nano-connection-headline, .nano-connection-detail").forEach((element) => {
      cancelConnectionDecode(element);
      element.classList.remove("is-decoded", "is-shimmer");
      delete element.dataset.text;
    });
  }
  if (typeof stopConnectionParticles === "function") {
    stopConnectionParticles();
  }
  stopConnectionOverlayMessages();
  connectionOverlayMode = null;
  clearConnectionOverlayBodyClasses();

  if (typeof updateEssenceState === "function") {
    updateEssenceState();
  } else if (typeof syncEssenceAmbientParticles === "function") {
    syncEssenceAmbientParticles();
  }
}

window.showConnectionOverlay = showConnectionOverlay;
window.hideConnectionOverlay = hideConnectionOverlay;
window.updateConnectionOverlayDetail = updateConnectionOverlayDetail;
window.showConnectionOverlayFailure = showConnectionOverlayFailure;
window.playConnectionOverlaySuccess = playConnectionOverlaySuccess;
window.decodeConnectionText = decodeConnectionText;
