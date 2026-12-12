const VOICE_RIBBON_LINES = 22;
const voiceRibbonInstances = [];
let voiceWaveformRaf = 0;
let voiceWaveformResizeObserver = null;
let voiceWaveformAccentRgb = "56, 198, 186";
let voiceWaveformSecondaryRgb = "139, 124, 248";

function readVoiceWaveformAccent() {
  const styles = getComputedStyle(document.documentElement);
  const accent = styles.getPropertyValue("--accent-rgb").trim();
  const secondary = styles.getPropertyValue("--accent-secondary-rgb").trim();
  if (accent) {
    voiceWaveformAccentRgb = accent;
  }
  if (secondary) {
    voiceWaveformSecondaryRgb = secondary;
  }
}

function voiceWaveformEnergy() {
  const voicePanel = document.getElementById("view-panel-voice");
  const voiceOn = voicePanel?.dataset.voiceActive === "true";
  let energy = voiceOn ? 0.62 : 0.36;
  if (typeof speakingActive !== "undefined" && speakingActive) {
    energy = 0.92;
  } else if (typeof getDisplayState === "function") {
    const state = getDisplayState();
    if (state === "listening" || state === "working" || state === "speaking") {
      energy = Math.max(energy, 0.82);
    } else if (state === "standby") {
      energy = Math.max(energy, 0.42);
    }
  }
  return energy;
}

function voiceRibbonIsActive(instance) {
  const host = instance.root.closest(".view-panel");
  if (host) {
    return !host.hidden;
  }
  if (document.body.classList.contains("controls-hidden")) {
    return true;
  }
  return !document.body.classList.contains("view-modal-open");
}

function voiceWaveformEdgeFade(t) {
  const body = Math.pow(Math.sin(t * Math.PI), 1.35);
  const edgeIn = Math.min(1, t / 0.18);
  const edgeOut = Math.min(1, (1 - t) / 0.18);
  const edge = edgeIn * edgeOut;
  return body * Math.pow(edge, 0.75);
}

function voiceWaveformY(xNorm, lineIndex, lineCount, phase, energy, height) {
  const cy = height * 0.5;
  const fade = voiceWaveformEdgeFade(xNorm);
  const spread = (lineIndex / Math.max(1, lineCount - 1) - 0.5) * 2;
  const ribbonOffset = spread * height * (0.028 + energy * 0.016) * fade;
  const amp = height * (0.11 + energy * 0.32) * fade;
  const linePhase = phase + lineIndex * 0.16;
  const wave =
    Math.sin(xNorm * Math.PI * (1.65 + energy * 0.35) + linePhase) * 0.5 +
    Math.sin(xNorm * Math.PI * (3.6 + energy * 0.25) + linePhase * 1.12 + spread * 0.35) * 0.28 +
    Math.sin(xNorm * Math.PI * (6.8 + energy * 0.45) - linePhase * 0.48 + spread * 0.6) * 0.12 +
    Math.sin(xNorm * Math.PI * 10.5 + linePhase * 1.6) * 0.05 * energy;
  const y = cy + ribbonOffset + wave * amp;
  return cy + (y - cy) * fade;
}

function drawVoiceWaveformLine(ctx, width, height, line, phase, energy, ar, ag, ab, sr, sg, sb) {
  const spread = line / Math.max(1, VOICE_RIBBON_LINES - 1) - 0.5;
  const centerWeight = 1 - Math.abs(spread) * 0.62;
  const steps = Math.max(96, Math.floor(width / 2.5));
  const r = Math.round(ar + (sr - ar) * Math.abs(spread) * 0.65);
  const g = Math.round(ag + (sg - ag) * Math.abs(spread) * 0.65);
  const b = Math.round(ab + (sb - ab) * Math.abs(spread) * 0.65);

  ctx.beginPath();
  let drawing = false;
  for (let step = 0; step <= steps; step += 1) {
    const xNorm = step / steps;
    const fade = voiceWaveformEdgeFade(xNorm);
    const x = xNorm * width;
    const y = voiceWaveformY(xNorm, line, VOICE_RIBBON_LINES, phase, energy, height);
    if (fade < 0.02) {
      drawing = false;
      continue;
    }
    if (!drawing) {
      ctx.moveTo(x, y);
      drawing = true;
    } else {
      ctx.lineTo(x, y);
    }
  }

  const alpha = (0.08 + energy * 0.26) * (0.32 + centerWeight * 0.68);
  ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
  ctx.lineWidth = 0.65 + centerWeight * 0.45;
  ctx.shadowBlur = 6 + energy * 8;
  ctx.shadowColor = `rgba(${ar}, ${ag}, ${ab}, ${0.08 + energy * 0.14})`;
  ctx.stroke();
}

function drawVoiceRibbonInstance(instance) {
  const { root, canvas } = instance;
  if (!canvas) {
    return;
  }
  const width = root.clientWidth;
  const height = root.clientHeight;
  if (width < 2 || height < 2) {
    return;
  }

  const energy = voiceWaveformEnergy() * (instance.energyScale ?? 1);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.round(width * dpr);
  const targetH = Math.round(height * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const [ar, ag, ab] = voiceWaveformAccentRgb.split(",").map((part) => Number(part.trim()));
  const [sr, sg, sb] = voiceWaveformSecondaryRgb.split(",").map((part) => Number(part.trim()));

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalCompositeOperation = "lighter";

  for (let line = 0; line < VOICE_RIBBON_LINES; line += 1) {
    drawVoiceWaveformLine(ctx, width, height, line, instance.phase, energy, ar, ag, ab, sr, sg, sb);
  }

  ctx.globalCompositeOperation = "source-over";
  ctx.shadowBlur = 0;

  const reducedMotion =
    typeof shouldReduceHeavyMotion === "function"
      ? shouldReduceHeavyMotion()
      : window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reducedMotion) {
    instance.phase += (0.0028 + energy * 0.0065) * (instance.speedScale ?? 1);
  }
}

function drawVoiceWaveformFrame() {
  for (const instance of voiceRibbonInstances) {
    if (voiceRibbonIsActive(instance)) {
      drawVoiceRibbonInstance(instance);
    }
  }
}

function voiceWaveformLoop() {
  voiceWaveformRaf = 0;
  if (!shouldRunVoiceWaveformLoop()) {
    return;
  }
  drawVoiceWaveformFrame();
  voiceWaveformRaf = window.requestAnimationFrame(voiceWaveformLoop);
}

function shouldRunVoiceWaveformLoop() {
  if (document.visibilityState === "hidden") {
    return false;
  }
  return voiceRibbonInstances.some((instance) => voiceRibbonIsActive(instance));
}

function startVoiceWaveformLoop() {
  if (voiceWaveformRaf) {
    return;
  }
  voiceWaveformRaf = window.requestAnimationFrame(voiceWaveformLoop);
}

function stopVoiceWaveformLoop() {
  if (voiceWaveformRaf) {
    window.cancelAnimationFrame(voiceWaveformRaf);
    voiceWaveformRaf = 0;
  }
}

function mountVoiceRibbon(root) {
  if (!root || root.dataset.voiceRibbonReady === "true") {
    return;
  }
  root.dataset.voiceRibbonReady = "true";
  root.textContent = "";
  const canvas = document.createElement("canvas");
  canvas.className = "voice-wave-ribbon__canvas";
  canvas.setAttribute("aria-hidden", "true");
  root.appendChild(canvas);

  const instance = {
    root,
    canvas,
    phase: Math.random() * Math.PI * 2,
    energyScale: root.classList.contains("essence-voice-ribbon") ? 0.92 : 1,
    speedScale: root.classList.contains("essence-voice-ribbon") ? 0.85 : 1,
  };
  voiceRibbonInstances.push(instance);
  drawVoiceRibbonInstance(instance);
}

function initVoiceAppWaveform() {
  readVoiceWaveformAccent();
  document.querySelectorAll("[data-voice-ribbon]").forEach((root) => mountVoiceRibbon(root));

  if (typeof ResizeObserver === "function" && voiceRibbonInstances.length) {
    voiceWaveformResizeObserver = new ResizeObserver(() => {
      drawVoiceWaveformFrame();
    });
    for (const instance of voiceRibbonInstances) {
      voiceWaveformResizeObserver.observe(instance.root);
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (shouldRunVoiceWaveformLoop()) {
      startVoiceWaveformLoop();
    } else {
      stopVoiceWaveformLoop();
    }
  });

  const voicePanel = document.getElementById("view-panel-voice");
  if (voicePanel && typeof MutationObserver === "function") {
    const panelObserver = new MutationObserver(() => {
      if (shouldRunVoiceWaveformLoop()) {
        startVoiceWaveformLoop();
      } else {
        stopVoiceWaveformLoop();
        drawVoiceWaveformFrame();
      }
    });
    panelObserver.observe(voicePanel, { attributes: true, attributeFilter: ["hidden"] });
  }

  const bodyObserver = typeof MutationObserver === "function"
    ? new MutationObserver(() => {
        if (shouldRunVoiceWaveformLoop()) {
          startVoiceWaveformLoop();
        } else {
          drawVoiceWaveformFrame();
        }
      })
    : null;
  if (bodyObserver) {
    bodyObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"],
    });
  }

  startVoiceWaveformLoop();
}

initVoiceAppWaveform();