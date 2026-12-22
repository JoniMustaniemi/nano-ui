const LISTENING_Q_MAX = 12;
const LISTENING_Q_SPAWN_MS = 420;
const LISTENING_Q_MIN_LIFE = 2.1;
const LISTENING_Q_MAX_LIFE = 3.4;

let listeningQuestionCanvas = null;
let listeningQuestionCtx = null;
let listeningQuestionLayout = {
  width: 0,
  height: 0,
  spawnX: 0,
  spawnY: 0,
  spawnSpreadX: 0,
};
let listeningQuestionParticles = [];
let listeningQuestionActive = false;
let listeningQuestionRaf = 0;
let listeningQuestionLastSpawn = 0;
let listeningQuestionLastFrame = 0;
let listeningQuestionAccent = "148, 210, 204";
let listeningQuestionResizeObserver = null;

function listeningQuestionsReducedMotion() {
  return typeof prefersOsReducedMotion === "function"
    ? prefersOsReducedMotion()
    : (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
}

function readListeningQuestionAccent() {
  const styles = getComputedStyle(document.documentElement);
  const rgb = styles.getPropertyValue("--accent-soft-rgb").trim()
    || styles.getPropertyValue("--state-listening-rgb").trim()
    || styles.getPropertyValue("--accent-rgb").trim();
  if (rgb) {
    listeningQuestionAccent = rgb;
  }
}

function measureListeningQuestionStage() {
  const wrap =
    document.querySelector(".essence-canvas-wrap") ||
    document.getElementById("essence-canvas") ||
    document.querySelector(".essence-zone");
  if (!wrap) {
    return null;
  }
  const core = wrap.getBoundingClientRect();
  if (core.width < 8 || core.height < 8) {
    return null;
  }
  const stageWidth = Math.min(Math.max(core.width * 1.15, 220), 460);
  const stageHeight = Math.min(
    Math.max(core.height * 1.75, core.height + 120),
    window.innerHeight * 0.48,
  );
  const coreCenterX = core.left + core.width / 2;
  const coreCenterY = core.top + core.height * 0.5;
  const spawnYInStage = stageHeight * 0.68;
  const top = coreCenterY - spawnYInStage + 8;
  const left = coreCenterX - stageWidth / 2;
  return {
    left,
    top,
    width: stageWidth,
    height: stageHeight,
    spawnX: stageWidth * 0.5,
    spawnY: spawnYInStage,
    spawnSpreadX: stageWidth * 0.28,
  };
}

function ensureListeningQuestionCanvas() {
  if (listeningQuestionCanvas) {
    return listeningQuestionCanvas;
  }
  const canvas = document.createElement("canvas");
  canvas.id = "listening-question-canvas";
  canvas.className = "listening-question-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  listeningQuestionCanvas = canvas;
  listeningQuestionCtx = canvas.getContext("2d");

  const wrap = document.querySelector(".essence-canvas-wrap");
  if (wrap && typeof ResizeObserver === "function") {
    listeningQuestionResizeObserver = new ResizeObserver(() => {
      resizeListeningQuestionCanvas();
      if (listeningQuestionActive) {
        drawListeningQuestionFrame(0);
      }
    });
    listeningQuestionResizeObserver.observe(wrap);
  }

  window.addEventListener("resize", resizeListeningQuestionCanvas);
  document.addEventListener("visibilitychange", onListeningQuestionVisibilityChange);
  resizeListeningQuestionCanvas();
  return canvas;
}

function resizeListeningQuestionCanvas() {
  const canvas = listeningQuestionCanvas;
  if (!canvas) {
    return;
  }
  const stage = measureListeningQuestionStage();
  if (!stage) {
    return;
  }
  canvas.style.left = `${stage.left}px`;
  canvas.style.top = `${stage.top}px`;
  canvas.style.width = `${stage.width}px`;
  canvas.style.height = `${stage.height}px`;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(stage.width * dpr);
  canvas.height = Math.round(stage.height * dpr);
  listeningQuestionCtx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  listeningQuestionLayout = {
    width: stage.width,
    height: stage.height,
    spawnX: stage.spawnX,
    spawnY: stage.spawnY,
    spawnSpreadX: stage.spawnSpreadX,
  };
}

function spawnListeningQuestionParticle() {
  const { width, height, spawnX, spawnY, spawnSpreadX } = listeningQuestionLayout;
  if (width < 2 || height < 2) {
    return null;
  }
  return {
    x: spawnX + (Math.random() - 0.5) * spawnSpreadX,
    y: spawnY + (Math.random() - 0.5) * 14,
    vx: (Math.random() - 0.5) * 8,
    vy: -(38 + Math.random() * 24),
    size: 16 + Math.random() * 12,
    wobbleAmp: 3 + Math.random() * 6,
    wobbleSpeed: 1.4 + Math.random() * 1.8,
    wobblePhase: Math.random() * Math.PI * 2,
    rotation: (Math.random() - 0.5) * 0.28,
    spin: (Math.random() - 0.5) * 0.4,
    life: 0,
    maxLife: LISTENING_Q_MIN_LIFE + Math.random() * (LISTENING_Q_MAX_LIFE - LISTENING_Q_MIN_LIFE),
  };
}

function listeningQuestionOpacityForLife(life, maxLife) {
  const t = life / maxLife;
  if (t < 0.1) {
    return t / 0.1;
  }
  if (t > 0.82) {
    return Math.max(0, (1 - t) / 0.18);
  }
  return 1;
}

function listeningQuestionScaleForLife(life, maxLife) {
  const t = life / maxLife;
  const grow = Math.min(1, t / 0.2);
  const shrink = t > 0.74 ? (1 - t) / 0.26 : 1;
  return 0.5 + grow * 0.45 * shrink;
}

function updateListeningQuestionParticles(dt) {
  resizeListeningQuestionCanvas();

  const next = [];
  for (const particle of listeningQuestionParticles) {
    particle.life += dt;
    if (particle.life >= particle.maxLife) {
      continue;
    }
    particle.y += particle.vy * dt;
    particle.x += particle.vx * dt;
    particle.wobblePhase += particle.wobbleSpeed * dt;
    particle.x += Math.sin(particle.wobblePhase) * particle.wobbleAmp * dt;
    particle.rotation += particle.spin * dt;
    particle.vy *= 1 - Math.min(0.35, dt * 0.12);
    next.push(particle);
  }
  listeningQuestionParticles = next;

  if (!listeningQuestionActive || document.visibilityState === "hidden") {
    return;
  }

  const now = performance.now();
  if (
    listeningQuestionParticles.length < LISTENING_Q_MAX &&
    now - listeningQuestionLastSpawn >= LISTENING_Q_SPAWN_MS
  ) {
    const spawned = spawnListeningQuestionParticle();
    if (spawned) {
      listeningQuestionParticles.push(spawned);
      listeningQuestionLastSpawn = now;
    }
  }
}

function drawListeningQuestionFrame(_dt) {
  const ctx = listeningQuestionCtx;
  const canvas = listeningQuestionCanvas;
  if (!ctx || !canvas) {
    return;
  }
  const { width, height } = listeningQuestionLayout;
  ctx.clearRect(0, 0, width, height);

  for (const particle of listeningQuestionParticles) {
    const alpha =
      listeningQuestionOpacityForLife(particle.life, particle.maxLife) * 0.9;
    const scale = listeningQuestionScaleForLife(particle.life, particle.maxLife);
    if (alpha <= 0.01) {
      continue;
    }
    ctx.save();
    ctx.translate(particle.x, particle.y);
    ctx.rotate(particle.rotation);
    ctx.scale(scale, scale);
    ctx.font = `500 ${particle.size}px var(--font-body, system-ui, sans-serif)`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowBlur = 12;
    ctx.shadowColor = `rgba(${listeningQuestionAccent}, ${alpha * 0.5})`;
    ctx.fillStyle = `rgba(${listeningQuestionAccent}, ${alpha})`;
    ctx.fillText("?", 0, 0);
    ctx.restore();
  }
}

function listeningQuestionLoop(now) {
  listeningQuestionRaf = 0;
  if (!listeningQuestionActive) {
    return;
  }
  if (!listeningQuestionLastFrame) {
    listeningQuestionLastFrame = now;
  }
  const dt = Math.min(0.05, (now - listeningQuestionLastFrame) / 1000);
  listeningQuestionLastFrame = now;
  updateListeningQuestionParticles(dt);
  drawListeningQuestionFrame(dt);
  if (listeningQuestionActive) {
    listeningQuestionRaf = window.requestAnimationFrame(listeningQuestionLoop);
  }
}

function onListeningQuestionVisibilityChange() {
  if (document.visibilityState === "hidden") {
    if (listeningQuestionRaf) {
      window.cancelAnimationFrame(listeningQuestionRaf);
      listeningQuestionRaf = 0;
    }
    return;
  }
  if (listeningQuestionActive) {
    listeningQuestionLastFrame = 0;
    startListeningQuestionLoop();
  }
}

function startListeningQuestionLoop() {
  if (listeningQuestionRaf) {
    return;
  }
  listeningQuestionRaf = window.requestAnimationFrame(listeningQuestionLoop);
}

function stopListeningQuestionLoop() {
  if (listeningQuestionRaf) {
    window.cancelAnimationFrame(listeningQuestionRaf);
    listeningQuestionRaf = 0;
  }
  listeningQuestionLastFrame = 0;
}

function startListeningQuestionMarks() {
  if (listeningQuestionsReducedMotion()) {
    return;
  }
  readListeningQuestionAccent();
  const canvas = ensureListeningQuestionCanvas();
  if (!canvas) {
    return;
  }
  canvas.classList.add("listening-question-canvas--active");
  listeningQuestionActive = true;
  listeningQuestionLastSpawn = 0;
  listeningQuestionParticles = [];
  resizeListeningQuestionCanvas();
  const seeded = spawnListeningQuestionParticle();
  if (seeded) {
    listeningQuestionParticles.push(seeded);
    listeningQuestionLastSpawn = performance.now();
  }
  startListeningQuestionLoop();
}

function stopListeningQuestionMarks() {
  listeningQuestionActive = false;
  stopListeningQuestionLoop();
  listeningQuestionParticles = [];
  if (listeningQuestionCtx && listeningQuestionLayout.width > 0) {
    listeningQuestionCtx.clearRect(
      0,
      0,
      listeningQuestionLayout.width,
      listeningQuestionLayout.height,
    );
  }
  if (listeningQuestionCanvas) {
    listeningQuestionCanvas.classList.remove("listening-question-canvas--active");
  }
}

window.startListeningQuestionMarks = startListeningQuestionMarks;
window.stopListeningQuestionMarks = stopListeningQuestionMarks;