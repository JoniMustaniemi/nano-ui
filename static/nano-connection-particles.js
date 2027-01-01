const CONNECTION_PARTICLE_COUNT = 160;
const ESSENCE_AMBIENT_PARTICLE_COUNT = 96;
const ESSENCE_AMBIENT_BURST_MS = 1620;
const ESSENCE_AMBIENT_BURST_SETTLE_MS = 420;
const ESSENCE_IDLE_TRAIL_POINTS = 10;
const CONNECTION_CYCLE_MS = 4500;
const CONNECTION_CYCLE_SLOW_SCALE = 1.3;
const CONNECTION_GATHER_END = 0.55;
const CONNECTION_SWIRL_END = 0.78;
const CONNECTION_COLLAPSE_MS = 900;
const CONNECTION_TRAIL_POINTS = 14;

const CONNECTION_PALETTES = {
  connecting: [
    [94, 234, 212],
    [56, 189, 184],
    [236, 253, 250],
  ],
  amber: [
    [252, 211, 77],
    [251, 191, 36],
    [254, 243, 199],
  ],
};

let connectionParticles = null;
let essenceAmbientParticles = null;
let particleEngineListenerCount = 0;
let essenceAmbientSyncRetry = null;
let essenceAmbientWrapObserver = null;
let essenceAmbientSettled = false;
const ESSENCE_AMBIENT_SYNC_RETRY_MS = 320;
const ESSENCE_AMBIENT_SYNC_MAX_RETRIES = 30;

function isEssenceAmbientLivePhase(phase) {
  return phase === "loop" || phase === "burst" || phase === "burst-settle";
}

function ensureEssenceAmbientFrame() {
  const state = essenceAmbientParticles;
  if (!state?.running || state.reducedMotion || state.frame) {
    return;
  }
  scheduleConnectionFrame(state);
}

function canUpdateEssenceAmbientInPlace(state, canvas) {
  return Boolean(
    state?.running && state.canvas === canvas && isEssenceAmbientLivePhase(state.phase),
  );
}

function connectionEase(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function connectionEaseOutCubic(t) {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}

function connectionEaseInOutCubic(t) {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

function connectionBezier(t, p0, p1, p2, p3) {
  const mt = 1 - t;
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}

function prefersReducedConnectionMotion() {
  return shouldReduceHeavyMotion();
}

function paletteForConnectionMode(mode) {
  return mode === "connecting" ||
    mode === "rebooting" ||
    mode === "restarting" ||
    mode === "working"
    ? CONNECTION_PALETTES.amber
    : CONNECTION_PALETTES.connecting;
}

function measureEssenceParticleCore(state) {
  const width = state.width;
  const height = state.height;
  const base = Math.min(width, height);
  const canvas = state.canvas;
  const canvasRect = canvas?.getBoundingClientRect?.();
  const orbEl = document.getElementById("essence-canvas");
  const orbRect = orbEl?.getBoundingClientRect?.();
  if (canvasRect && orbRect && canvasRect.width > 0 && orbRect.width > 0) {
    const scaleX = width / canvasRect.width;
    const scaleY = height / canvasRect.height;
    const orbCx = orbRect.left + orbRect.width / 2;
    const orbCy = orbRect.top + orbRect.height / 2;
    const x = (orbCx - canvasRect.left) * scaleX;
    const y = (orbCy - canvasRect.top) * scaleY;
    const orbR = (Math.min(orbRect.width, orbRect.height) / 2) * ((scaleX + scaleY) / 2);
    return {
      x,
      y,
      radius: Math.max(20, orbR * 0.4),
    };
  }
  return {
    x: width / 2,
    y: height / 2,
    radius: Math.max(32, base * 0.24),
  };
}

function measureConnectionCore(state) {
  const width = state.width;
  const height = state.height;
  const base = Math.min(width, height);
  if (state.mount === "essence") {
    return measureEssenceParticleCore(state);
  }

  const wrap = document.querySelector(".essence-canvas-wrap");
  if (wrap) {
    const rect = wrap.getBoundingClientRect();
    const size = wrap.offsetWidth || rect.width;
    if (rect.width > 0 && size > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
        radius: Math.max(16, Math.min(size * 0.05, base * 0.038)),
      };
    }
  }
  return { x: width / 2, y: height * 0.42, radius: Math.max(16, base * 0.038) };
}

function sampleConnectionEdgePoint(width, height) {
  const pad = 24;
  const side = Math.random();
  if (side < 0.3) {
    return { x: Math.random() * width, y: height + pad };
  }
  if (side < 0.55) {
    return { x: -pad, y: Math.random() * height };
  }
  if (side < 0.8) {
    return { x: width + pad, y: Math.random() * height };
  }
  return { x: Math.random() * width, y: -pad };
}

function essenceIdleHomeRadius(state) {
  const { core } = state;
  return Math.max(core.radius * 1.85, Math.min(state.width, state.height) * 0.42);
}

function essenceIdleOccludeFactor(x, y, core) {
  const dist = Math.hypot(x - core.x, y - core.y);
  const maskR = core.radius * 0.9;
  if (dist >= maskR) {
    return 1;
  }
  const t = Math.min(1, Math.max(0, dist / Math.max(1, maskR)));
  return t * t * (3 - 2 * t);
}

function prepareEssenceBurstParticle(particle, state) {
  const { core } = state;
  const homeRadius = essenceIdleHomeRadius(state);
  const angle = Math.random() * Math.PI * 2;
  const inner = core.radius * (0.62 + Math.random() * 0.22);
  const outer = homeRadius * (0.72 + Math.random() * 0.28);
  const targetRadius = inner + Math.random() * Math.max(8, outer - inner);
  const spawnRadius = core.radius * (0.05 + Math.random() * 0.16);
  particle.burstAngle = angle;
  particle.burstRadius = targetRadius;
  particle.x = core.x + Math.cos(angle) * spawnRadius;
  particle.y = core.y + Math.sin(angle) * spawnRadius;
  particle.phase = Math.random() * Math.PI * 2;
  particle.size = 0.75 + Math.random() * 1.45;
  particle.tone = Math.random();
  particle.twinkle = 0.62 + Math.random() * 0.32;
  particle.trail = [];
  particle.alpha = 0.03 + Math.random() * 0.05;
  particle.burstDelayMs = Math.random() * 320;
  particle.burstTravelMs = 1080 + Math.random() * 440;
  particle.burstShoot = 0;
  particle.vx = 0;
  particle.vy = 0;
}

function resolveEssenceBurstExpansion(t) {
  const x = Math.min(1, Math.max(0, t));
  const breath = connectionEaseInOutCubic(x);
  const launch = connectionEase(Math.min(1, x / 0.2));
  return breath * launch;
}

function remapEssenceBurstParticles(state, prevCore) {
  const { core } = state;
  const radiusScale = prevCore ? core.radius / Math.max(1, prevCore.radius) : 1;
  for (const particle of state.particles) {
    if (particle.burstRadius == null || particle.burstAngle == null) {
      prepareEssenceBurstParticle(particle, state);
      continue;
    }
    particle.burstRadius *= radiusScale;
    const shoot = particle.burstShoot ?? 0;
    const dist = particle.burstRadius * shoot;
    particle.x = core.x + Math.cos(particle.burstAngle) * dist;
    particle.y = core.y + Math.sin(particle.burstAngle) * dist;
  }
}

function beginEssenceBurstSettle(state) {
  const { core } = state;
  for (const particle of state.particles) {
    const angle = particle.burstAngle;
    const radius = particle.burstRadius;
    const shoot = particle.burstShoot ?? 1;
    particle.x = core.x + Math.cos(angle) * radius * shoot;
    particle.y = core.y + Math.sin(angle) * radius * shoot;
    const outward = 0.06 + Math.random() * 0.08;
    particle.vx = Math.cos(angle) * outward;
    particle.vy = Math.sin(angle) * outward;
    particle.settleAlpha = 0.26 + Math.random() * 0.12;
  }
  state.phase = "burst-settle";
  state.settleStart = performance.now();
}

function finalizeEssenceBurstToIdle(state) {
  const { core } = state;
  for (const particle of state.particles) {
    const angle = particle.burstAngle;
    const radius = particle.burstRadius;
    particle.x = core.x + Math.cos(angle) * radius;
    particle.y = core.y + Math.sin(angle) * radius;
    particle.vx = Math.cos(angle) * (0.07 + Math.random() * 0.09);
    particle.vy = Math.sin(angle) * (0.07 + Math.random() * 0.09);
    particle.alpha = particle.settleAlpha ?? 0.24 + Math.random() * 0.12;
    particle.trail = [];
    delete particle.settleAlpha;
  }
  state.phase = "loop";
  state.lastFrame = 0;
  essenceAmbientSettled = true;
  const resolve = state.burstResolve;
  state.burstResolve = null;
  state.burstPromise = null;
  resolve?.();
}

function stepEssenceAmbientBurst(state, now, dt) {
  const elapsed = now - state.burstStart;
  const { core } = state;
  let peakExpand = 0;
  let allSettled = true;

  for (const particle of state.particles) {
    const delayMs = particle.burstDelayMs ?? 0;
    const travelMs = Math.max(520, particle.burstTravelMs ?? ESSENCE_AMBIENT_BURST_MS * 0.7);
    const localElapsed = elapsed - delayMs;
    const localT =
      localElapsed <= 0 ? 0 : Math.min(1, localElapsed / travelMs);
    if (localT < 1) {
      allSettled = false;
    }
    const shoot = resolveEssenceBurstExpansion(localT);
    particle.burstShoot = shoot;
    peakExpand = Math.max(peakExpand, shoot);
    const angle = particle.burstAngle;
    const dist = particle.burstRadius * shoot;
    const targetX = core.x + Math.cos(angle) * dist;
    const targetY = core.y + Math.sin(angle) * dist;
    const follow = 1 - Math.exp(-dt * 0.0058);
    particle.x += (targetX - particle.x) * follow;
    particle.y += (targetY - particle.y) * follow;
    const alphaTarget = 0.12 + 0.26 * connectionEase(Math.min(1, localT * 1.05));
    const alphaEase = 1 - Math.exp(-dt * 0.0065);
    particle.alpha += (alphaTarget - (particle.alpha ?? 0)) * alphaEase;
  }

  if (allSettled || elapsed >= ESSENCE_AMBIENT_BURST_MS) {
    beginEssenceBurstSettle(state);
  }
  return 0.14 + peakExpand * 0.24;
}

function stepEssenceBurstSettle(state, now, dt) {
  const t = Math.min(1, (now - state.settleStart) / ESSENCE_AMBIENT_BURST_SETTLE_MS);
  const eased = connectionEaseInOutCubic(t);
  const { core } = state;
  for (const particle of state.particles) {
    const angle = particle.burstAngle;
    const radius = particle.burstRadius;
    const homeX = core.x + Math.cos(angle) * radius;
    const homeY = core.y + Math.sin(angle) * radius;
    particle.vx = (particle.vx ?? 0) * 0.93;
    particle.vy = (particle.vy ?? 0) * 0.93;
    const blend = 1 - Math.exp(-dt * 0.0045);
    particle.x += (homeX - particle.x) * blend + particle.vx * dt * 0.04;
    particle.y += (homeY - particle.y) * blend + particle.vy * dt * 0.04;
    const alphaTarget = particle.settleAlpha ?? 0.3;
    particle.alpha += (alphaTarget - (particle.alpha ?? 0)) * (1 - Math.exp(-dt * 0.005));
  }
  if (t >= 1) {
    finalizeEssenceBurstToIdle(state);
  }
  return 0.28 + (1 - eased) * 0.12;
}

function seedEssenceIdleParticle(particle, state) {
  const { core } = state;
  const homeRadius = essenceIdleHomeRadius(state);
  const angle = Math.random() * Math.PI * 2;
  const inner = core.radius * (0.62 + Math.random() * 0.22);
  const outer = homeRadius * (0.72 + Math.random() * 0.28);
  const radius = inner + Math.random() * Math.max(8, outer - inner);
  particle.x = core.x + Math.cos(angle) * radius;
  particle.y = core.y + Math.sin(angle) * radius;
  particle.vx = (Math.random() - 0.5) * 0.14;
  particle.vy = (Math.random() - 0.5) * 0.14;
  particle.phase = Math.random() * Math.PI * 2;
  particle.size = 0.75 + Math.random() * 1.45;
  particle.tone = Math.random();
  particle.twinkle = 0.62 + Math.random() * 0.32;
  particle.trail = [];
  particle.alpha = 0.28 + Math.random() * 0.16;
}

function stepConnectionDrift(state, dt, options = {}) {
  const { core } = state;
  const homeRadius =
    options.homeRadius ??
    (state.mount === "essence"
      ? essenceIdleHomeRadius(state)
      : Math.min(state.width, state.height) * 0.32);
  const alphaTarget = options.alphaTarget ?? 0.32;
  const waveGain = options.waveGain ?? 0.0022;
  const pullGain = options.pullGain ?? 0.004;
  const damping = options.damping ?? 0.94;
  const alphaEase = options.alphaEase ?? 0.04;
  const timeScale = options.timeScale ?? 0.0004;
  const coreBase = options.coreIntensity ?? 0.16;

  for (const particle of state.particles) {
    const wave = particle.phase * 3 + state.time * timeScale;
    const dx = core.x - particle.x;
    const dy = core.y - particle.y;
    const dist = Math.hypot(dx, dy) || 1;
    const pull = dist > homeRadius ? ((dist - homeRadius) / homeRadius) * pullGain * dt : 0;
    particle.vx =
      (particle.vx ?? 0) * damping + Math.cos(wave * 1.3) * waveGain * dt + (dx / dist) * pull;
    particle.vy =
      (particle.vy ?? 0) * damping + Math.sin(wave * 1.1) * waveGain * dt + (dy / dist) * pull;
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.alpha += (alphaTarget - particle.alpha) * alphaEase;
  }

  if (typeof options.coreIntensity === "function") {
    return options.coreIntensity(state);
  }
  if (options.corePulse) {
    return coreBase + Math.sin(state.time * options.corePulse) * (options.corePulseAmp ?? 0.04);
  }
  return coreBase;
}

function stepEssenceIdle(state, dt) {
  return stepConnectionDrift(state, dt, {
    homeRadius: essenceIdleHomeRadius(state),
    alphaTarget: 0.4,
    waveGain: 0.0021,
    pullGain: 0.0038,
    damping: 0.945,
    timeScale: 0.00038,
    coreIntensity: 0.2,
    corePulse: 0.00052,
    corePulseAmp: 0.05,
  });
}

function repositionEssenceIdleParticles(state) {
  const { core } = state;
  const homeRadius = essenceIdleHomeRadius(state);
  for (const particle of state.particles) {
    const dx = particle.x - core.x;
    const dy = particle.y - core.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > homeRadius) {
      const scale = homeRadius / dist;
      particle.x = core.x + dx * scale;
      particle.y = core.y + dy * scale;
      particle.vx = (particle.vx ?? 0) * 0.6;
      particle.vy = (particle.vy ?? 0) * 0.6;
    }
  }
}

function seedConnectionParticle(particle, state) {
  const { core, width, height } = state;
  const spawn = sampleConnectionEdgePoint(width, height);
  const entryAngle = Math.random() * Math.PI * 2;
  const entryRadius = core.radius * (2 + Math.random() * 1.2);
  const entryX = core.x + Math.cos(entryAngle) * entryRadius;
  const entryY = core.y + Math.sin(entryAngle) * entryRadius;
  const dx = entryX - spawn.x;
  const dy = entryY - spawn.y;
  const len = Math.hypot(dx, dy) || 1;
  const perpX = -dy / len;
  const perpY = dx / len;
  const lateral = len * (0.12 + Math.random() * 0.22) * (Math.random() < 0.5 ? -1 : 1);
  const hook = len * (0.06 + Math.random() * 0.12) * (Math.random() < 0.5 ? -1 : 1);

  particle.spawnX = spawn.x;
  particle.spawnY = spawn.y;
  particle.entryX = entryX;
  particle.entryY = entryY;
  particle.entryAngle = entryAngle;
  particle.entryRadius = entryRadius;
  particle.cp1x = spawn.x + dx * (0.28 + Math.random() * 0.14) + perpX * lateral;
  particle.cp1y = spawn.y + dy * (0.28 + Math.random() * 0.14) + perpY * lateral;
  particle.cp2x = entryX - dx * (0.18 + Math.random() * 0.12) + perpX * hook;
  particle.cp2y = entryY - dy * (0.18 + Math.random() * 0.12) + perpY * hook;
  particle.perpX = perpX;
  particle.perpY = perpY;
  particle.delay = Math.random() * 0.24;
  particle.spinDir = Math.random() < 0.5 ? -1 : 1;
  particle.turns = 0.7 + Math.random() * 0.9;
  particle.innerRadius = core.radius * (0.35 + Math.random() * 0.75);
  particle.farRadius = Math.min(width, height) * (0.28 + Math.random() * 0.3);
  particle.phase = Math.random() * Math.PI * 2;
  particle.wobble = 6 + Math.random() * 16;
  particle.helix = 2 + Math.random() * 4;
  particle.size = 0.7 + Math.random() * 1.8;
  particle.tone = Math.random();
  particle.twinkle = 0.6 + Math.random() * 0.4;
  particle.trail = [];
}

function connectionOrbitPoint(particle, core, s) {
  const angle = particle.entryAngle + particle.spinDir * s * particle.turns * Math.PI * 2;
  const breath = 1 + Math.sin(particle.phase + s * 9) * 0.14;
  const radius =
    (particle.entryRadius + (particle.innerRadius - particle.entryRadius) * connectionEaseInOutCubic(s)) *
    breath;
  return { x: core.x + Math.cos(angle) * radius, y: core.y + Math.sin(angle) * radius, angle, radius };
}

function computeConnectionCyclePoint(particle, state, cycleT) {
  const { core } = state;
  if (cycleT < CONNECTION_GATHER_END) {
    const u = Math.max(0, (cycleT - particle.delay) / (CONNECTION_GATHER_END - particle.delay));
    const tm = connectionEase(u);
    const x = connectionBezier(tm, particle.spawnX, particle.cp1x, particle.cp2x, particle.entryX);
    const y = connectionBezier(tm, particle.spawnY, particle.cp1y, particle.cp2y, particle.entryY);
    const decay = Math.sin(Math.PI * Math.min(1, u));
    const wave = particle.phase + u * particle.helix * Math.PI * 2 + state.time * 0.0012;
    const sway = particle.wobble * decay;
    return {
      x: x + particle.perpX * Math.sin(wave) * sway + Math.cos(wave * 1.7) * sway * 0.35,
      y: y + particle.perpY * Math.sin(wave) * sway + Math.sin(wave * 1.4) * sway * 0.3,
      alpha: connectionEase(u / 0.18) * (0.55 + u * 0.35),
    };
  }

  if (cycleT < CONNECTION_SWIRL_END) {
    const s = (cycleT - CONNECTION_GATHER_END) / (CONNECTION_SWIRL_END - CONNECTION_GATHER_END);
    const point = connectionOrbitPoint(particle, core, s);
    const jitter = Math.sin(particle.phase + s * 22) * core.radius * 0.08;
    return {
      x: point.x + Math.cos(point.angle + Math.PI / 2) * jitter,
      y: point.y + Math.sin(point.angle + Math.PI / 2) * jitter,
      alpha: 0.9 + s * 0.1,
    };
  }

  const q = (cycleT - CONNECTION_SWIRL_END) / (1 - CONNECTION_SWIRL_END);
  const end = connectionOrbitPoint(particle, core, 1);
  const angle = end.angle + particle.spinDir * q * 0.9;
  const radius = end.radius + (particle.farRadius - end.radius) * connectionEaseOutCubic(q);
  return {
    x: core.x + Math.cos(angle) * radius,
    y: core.y + Math.sin(angle) * radius,
    alpha: (1 - q) ** 1.6 * 0.85,
  };
}

function connectionParticleColor(state, particle, alpha) {
  const palette = state.palette;
  const rgb = particle.tone < 0.45 ? palette[0] : particle.tone < 0.8 ? palette[1] : palette[2];
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function drawConnectionParticle(ctx, state, particle, alpha) {
  let strength = alpha * particle.twinkle;
  if (state.mount === "essence" && state.behavior === "idle" && state.phase === "loop") {
    strength *= essenceIdleOccludeFactor(particle.x, particle.y, state.core);
    if (strength < 0.015) {
      return;
    }
  }
  const trail = particle.trail;
  const last = trail[trail.length - 1];
  if (!last || Math.hypot(last.x - particle.x, last.y - particle.y) > 0.6) {
    trail.push({ x: particle.x, y: particle.y });
  }
  const trailLimit =
    state.phase === "burst" || state.phase === "burst-settle"
      ? 14
      : state.behavior === "idle"
        ? ESSENCE_IDLE_TRAIL_POINTS
        : CONNECTION_TRAIL_POINTS;
  while (trail.length > trailLimit) {
    trail.shift();
  }
  if (strength < 0.015) {
    return;
  }

  if (trail.length >= 3) {
    const tail = trail[0];
    const gradient = ctx.createLinearGradient(tail.x, tail.y, particle.x, particle.y);
    gradient.addColorStop(0, connectionParticleColor(state, particle, 0));
    gradient.addColorStop(0.6, connectionParticleColor(state, particle, strength * 0.32));
    gradient.addColorStop(1, connectionParticleColor(state, particle, strength * 0.72));
    ctx.strokeStyle = gradient;
    ctx.lineWidth = Math.max(
      0.28,
      particle.size * (state.behavior === "idle" ? 0.38 : 0.42),
    );
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (let index = 1; index < trail.length - 1; index += 1) {
      const current = trail[index];
      const next = trail[index + 1];
      ctx.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
    }
    ctx.lineTo(particle.x, particle.y);
    ctx.stroke();
  }

  const radius = Math.max(0.6, particle.size * 1.1);
  const glow = ctx.createRadialGradient(particle.x, particle.y, 0, particle.x, particle.y, radius);
  glow.addColorStop(0, connectionParticleColor(state, particle, strength * 0.7));
  glow.addColorStop(1, connectionParticleColor(state, particle, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawConnectionCore(ctx, state, intensity) {
  const scale = state.intensityScale ?? 1;
  const scaled = intensity * scale;
  if (scaled <= 0.01) {
    return;
  }
  const { core } = state;
  const rgb = state.palette[0];
  const bright = state.palette[2];
  const isEssenceAmbient =
    state.mount === "essence" &&
    state.behavior === "idle" &&
    state.phase !== "loop" &&
    state.phase !== "burst-settle";
  const radiusScale = isEssenceAmbient ? 1.55 + scaled * 0.45 : 2.4 + scaled * 1.2;
  const radius = core.radius * radiusScale;
  const gradient = ctx.createRadialGradient(core.x, core.y, 0, core.x, core.y, radius);
  gradient.addColorStop(0, `rgba(${bright[0]}, ${bright[1]}, ${bright[2]}, ${0.22 * scaled})`);
  gradient.addColorStop(0.3, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${0.12 * scaled})`);
  gradient.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(core.x, core.y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function connectionCoreIntensity(cycleT) {
  if (cycleT < CONNECTION_GATHER_END) {
    return 0.18 + connectionEase(cycleT / CONNECTION_GATHER_END) * 0.3;
  }
  if (cycleT < CONNECTION_SWIRL_END) {
    const s = (cycleT - CONNECTION_GATHER_END) / (CONNECTION_SWIRL_END - CONNECTION_GATHER_END);
    return 0.48 + connectionEase(s) * 0.52;
  }
  const q = (cycleT - CONNECTION_SWIRL_END) / (1 - CONNECTION_SWIRL_END);
  return 1 - connectionEaseOutCubic(q) * 0.82;
}

function resizeConnectionParticles(state) {
  let width = window.innerWidth;
  let height = window.innerHeight;
  if (state.mount === "essence") {
    const wrap = state.canvas?.parentElement;
    const baseW = wrap?.clientWidth || state.canvas?.clientWidth || 280;
    const baseH = wrap?.clientHeight || state.canvas?.clientHeight || 280;
    const pad = 1.32;
    width = Math.max(1, Math.round(baseW * pad));
    height = Math.max(1, Math.round(baseH * pad));
  }
  const prevCore = state.core ? { ...state.core } : null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.canvas.width = Math.floor(width * dpr);
  state.canvas.height = Math.floor(height * dpr);
  state.canvas.style.width = `${width}px`;
  state.canvas.style.height = `${height}px`;
  state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  state.width = width;
  state.height = height;
  state.core = measureConnectionCore(state);
  if (state.behavior === "idle") {
    if (state.phase === "burst" || state.phase === "burst-settle") {
      if (state.particles.length > 0) {
        remapEssenceBurstParticles(state, prevCore);
      }
    } else {
      repositionEssenceIdleParticles(state);
    }
  }
}

function cycleDurationForConnectionMode(mode) {
  const slow =
    mode === "connecting" ||
    mode === "rebooting" ||
    mode === "restarting" ||
    mode === "standby" ||
    mode === "listening" ||
    mode === "speaking" ||
    mode === "working";
  return CONNECTION_CYCLE_MS * (slow ? CONNECTION_CYCLE_SLOW_SCALE : 1) * (0.9 + Math.random() * 0.2);
}

function notifyConnectionCycleComplete(state) {
  if (state.cycleEndNotified) {
    return;
  }
  state.cycleEndNotified = true;
  const resolve = state.cycleCompleteResolve;
  state.cycleCompleteResolve = null;
  resolve?.();
}

function stepConnectionLoop(state, now) {
  const elapsed = now - state.cycleStart;
  if (elapsed >= state.cycleMs) {
    if (state.exitAfterCycle) {
      notifyConnectionCycleComplete(state);
      const cycleT = 1;
      for (const particle of state.particles) {
        const point = computeConnectionCyclePoint(particle, state, cycleT);
        particle.x = point.x;
        particle.y = point.y;
        particle.alpha = point.alpha;
      }
      return connectionCoreIntensity(cycleT);
    }
    state.cycleStart = now;
    state.cycleMs = cycleDurationForConnectionMode(state.mode);
    state.core = measureConnectionCore(state);
    for (const particle of state.particles) {
      seedConnectionParticle(particle, state);
    }
  }
  const cycleT = Math.min(1, (now - state.cycleStart) / state.cycleMs);
  for (const particle of state.particles) {
    const point = computeConnectionCyclePoint(particle, state, cycleT);
    particle.x = point.x;
    particle.y = point.y;
    particle.alpha = point.alpha;
  }
  return connectionCoreIntensity(cycleT);
}

function stepConnectionFailed(state, dt) {
  return stepConnectionDrift(state, dt, {
    homeRadius: Math.min(state.width, state.height) * 0.32,
  });
}

function stepConnectionCollapse(state, now) {
  const t = Math.min(1, (now - state.collapseStart) / CONNECTION_COLLAPSE_MS);
  const eased = connectionEaseInOutCubic(t);
  const { core } = state;
  for (const particle of state.particles) {
    const angle = particle.collapseAngle + particle.spinDir * eased * Math.PI * 1.2;
    const radius = particle.collapseRadius * (1 - eased) ** 1.4;
    particle.x = core.x + Math.cos(angle) * radius;
    particle.y = core.y + Math.sin(angle) * radius;
    particle.alpha = particle.collapseAlpha + (1 - particle.collapseAlpha) * eased * 0.6;
    if (t > 0.82) {
      particle.alpha *= 1 - (t - 0.82) / 0.18;
    }
  }
  if (t >= 1) {
    state.phase = "done";
    const resolve = state.collapseResolve;
    state.collapseResolve = null;
    resolve?.();
  }
  return 0.6 + Math.sin(Math.PI * t) * 0.6;
}

function renderConnectionFrame(state, now) {
  state.frame = null;
  if (!state.running || document.hidden) {
    return;
  }
  const dt = state.lastFrame ? Math.min(48, now - state.lastFrame) : 16;
  state.lastFrame = now;
  state.time += dt;

  let coreIntensity = 0;
  if (state.behavior === "idle" && state.phase === "burst") {
    coreIntensity = stepEssenceAmbientBurst(state, now, dt);
  } else if (state.behavior === "idle" && state.phase === "burst-settle") {
    coreIntensity = stepEssenceBurstSettle(state, now, dt);
  } else if (state.behavior === "idle" && state.phase === "loop") {
    coreIntensity = stepEssenceIdle(state, dt);
  } else if (state.phase === "loop") {
    coreIntensity = stepConnectionLoop(state, now);
  } else if (state.phase === "failed") {
    coreIntensity = stepConnectionFailed(state, dt);
  } else if (state.phase === "collapse") {
    coreIntensity = stepConnectionCollapse(state, now);
  }

  const { ctx, width, height } = state;
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const skipEssenceCoreGlow =
    state.mount === "essence" && state.behavior === "idle" && state.phase === "loop";
  if (!skipEssenceCoreGlow) {
    drawConnectionCore(ctx, state, coreIntensity);
  }
  for (const particle of state.particles) {
    drawConnectionParticle(ctx, state, particle, particle.alpha ?? 0);
  }
  ctx.restore();

  if (state.phase === "done") {
    return;
  }
  state.frame = requestAnimationFrame((time) => renderConnectionFrame(state, time));
}

function renderConnectionStaticCore(state) {
  const { ctx, width, height } = state;
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const skipEssenceCoreGlow = state.mount === "essence" && state.behavior === "idle";
  if (!skipEssenceCoreGlow) {
    drawConnectionCore(ctx, state, state.phase === "failed" ? 0.3 : 0.7);
  }
  if (state.behavior === "idle") {
    for (const particle of state.particles) {
      drawConnectionParticle(ctx, state, particle, particle.alpha ?? 0);
    }
  }
  ctx.restore();
}

function scheduleConnectionFrame(state) {
  if (state.frame || !state.running || document.hidden) {
    return;
  }
  state.lastFrame = 0;
  state.frame = requestAnimationFrame((time) => renderConnectionFrame(state, time));
}

function handleAllParticleEnginesVisibility() {
  for (const state of [connectionParticles, essenceAmbientParticles]) {
    if (!state) {
      continue;
    }
    if (document.hidden) {
      if (state.frame) {
        cancelAnimationFrame(state.frame);
        state.frame = null;
      }
      continue;
    }
    if (state.phase === "loop" && state.behavior !== "idle") {
      state.cycleStart = performance.now() - state.cycleMs;
    }
    if (!state.reducedMotion) {
      scheduleConnectionFrame(state);
    }
  }
}

function handleAllParticleEnginesResize() {
  for (const state of [connectionParticles, essenceAmbientParticles]) {
    if (!state) {
      continue;
    }
    resizeConnectionParticles(state);
    if (state.reducedMotion) {
      renderConnectionStaticCore(state);
    }
  }
}

function attachParticleEngineListeners() {
  if (particleEngineListenerCount === 0) {
    window.addEventListener("resize", handleAllParticleEnginesResize);
    document.addEventListener("visibilitychange", handleAllParticleEnginesVisibility);
  }
  particleEngineListenerCount += 1;
}

function detachParticleEngineListeners() {
  particleEngineListenerCount = Math.max(0, particleEngineListenerCount - 1);
  if (particleEngineListenerCount === 0) {
    window.removeEventListener("resize", handleAllParticleEnginesResize);
    document.removeEventListener("visibilitychange", handleAllParticleEnginesVisibility);
  }
}

function startConnectionParticles(canvas, { mode = "connecting" } = {}) {
  if (!canvas) {
    return;
  }
  if (connectionParticles?.canvas === canvas && connectionParticles.running) {
    setConnectionParticlesMode(mode);
    if (connectionParticles.phase !== "loop") {
      connectionParticles.phase = "loop";
      connectionParticles.cycleStart = performance.now() - connectionParticles.cycleMs;
      scheduleConnectionFrame(connectionParticles);
    }
    return;
  }
  stopConnectionParticles();

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  const state = {
    canvas,
    ctx,
    mount: "overlay",
    mode,
    palette: paletteForConnectionMode(mode),
    particles: [],
    phase: "loop",
    running: true,
    reducedMotion: prefersReducedConnectionMotion(),
    intensityScale: 1,
    frame: null,
    lastFrame: 0,
    time: 0,
    cycleStart: 0,
    cycleMs: cycleDurationForConnectionMode(mode),
    collapseResolve: null,
  };
  connectionParticles = state;
  resizeConnectionParticles(state);

  for (let index = 0; index < CONNECTION_PARTICLE_COUNT; index += 1) {
    const particle = {};
    seedConnectionParticle(particle, state);
    particle.x = particle.spawnX;
    particle.y = particle.spawnY;
    particle.alpha = 0;
    state.particles.push(particle);
  }
  state.cycleStart = performance.now();

  attachParticleEngineListeners();

  if (state.reducedMotion) {
    renderConnectionStaticCore(state);
    return;
  }
  scheduleConnectionFrame(state);
}

function setConnectionParticlesMode(mode) {
  const state = connectionParticles;
  if (!state) {
    return;
  }
  state.mode = mode;
  state.palette = paletteForConnectionMode(mode);
  if (state.reducedMotion) {
    renderConnectionStaticCore(state);
  }
}

function setConnectionParticlesFailed() {
  const state = connectionParticles;
  if (!state || state.phase === "collapse") {
    return;
  }
  state.phase = "failed";
  for (const particle of state.particles) {
    particle.vx = (Math.random() - 0.5) * 0.6;
    particle.vy = (Math.random() - 0.5) * 0.6;
  }
  if (state.reducedMotion) {
    renderConnectionStaticCore(state);
  }
}

function waitConnectionParticleCycleComplete() {
  const state = connectionParticles;
  if (!state || !state.running || state.reducedMotion || document.hidden) {
    return Promise.resolve();
  }
  if (state.phase !== "loop") {
    return Promise.resolve();
  }
  if (state.cycleEndNotified) {
    return Promise.resolve();
  }
  state.exitAfterCycle = true;
  const remaining = Math.max(0, state.cycleMs - (performance.now() - state.cycleStart));
  return new Promise((resolve) => {
    state.cycleCompleteResolve = resolve;
    window.setTimeout(() => {
      notifyConnectionCycleComplete(state);
      resolve();
    }, remaining + 320);
  });
}

function collapseConnectionParticles() {
  const state = connectionParticles;
  if (!state || !state.running || state.reducedMotion || document.hidden) {
    return Promise.resolve();
  }
  if (state.phase === "collapse" && state.collapsePromise) {
    return state.collapsePromise;
  }
  state.core = measureConnectionCore(state);
  const { core } = state;
  for (const particle of state.particles) {
    const dx = particle.x - core.x;
    const dy = particle.y - core.y;
    particle.collapseAngle = Math.atan2(dy, dx);
    particle.collapseRadius = Math.hypot(dx, dy);
    particle.collapseAlpha = particle.alpha ?? 0;
  }
  state.phase = "collapse";
  state.collapseStart = performance.now();
  state.collapsePromise = new Promise((resolve) => {
    state.collapseResolve = resolve;
    window.setTimeout(resolve, CONNECTION_COLLAPSE_MS + 400);
  });
  scheduleConnectionFrame(state);
  return state.collapsePromise;
}

function stopConnectionParticles() {
  const state = connectionParticles;
  if (!state) {
    return;
  }
  state.running = false;
  if (state.frame) {
    cancelAnimationFrame(state.frame);
    state.frame = null;
  }
  state.collapseResolve?.();
  state.ctx.clearRect(0, 0, state.width, state.height);
  connectionParticles = null;
  if (!essenceAmbientParticles) {
    detachParticleEngineListeners();
  }
}

function resolveEssenceAmbientMode(essenceState) {
  if (essenceState === "working") {
    return "working";
  }
  if (essenceState === "listening") {
    return "listening";
  }
  if (essenceState === "speaking") {
    return "speaking";
  }
  return "standby";
}

function shouldRunEssenceAmbientParticles() {
  if (document.body.classList.contains("nano-connection-active")) {
    return false;
  }
  if (document.body.classList.contains("nano-materialize-active")) {
    if (document.body.classList.contains("view-hub-releasing")) {
      return true;
    }
    return false;
  }
  if (document.body.classList.contains("nano-essence-arriving")) {
    return false;
  }
  if (typeof reconnectInProgress !== "undefined" && reconnectInProgress) {
    return false;
  }
  const wrap = document.querySelector(".essence-canvas-wrap");
  return Boolean(wrap && wrap.offsetWidth > 0);
}

function setEssenceAmbientMode(mode) {
  const state = essenceAmbientParticles;
  if (!state) {
    return;
  }
  state.mode = mode;
  state.palette = paletteForConnectionMode(mode);
  state.cycleMs = cycleDurationForConnectionMode(mode);
  if (state.reducedMotion) {
    renderConnectionStaticCore(state);
  }
}

function seedEssenceAmbientBurst(state) {
  state.phase = "burst";
  state.particles.length = 0;
  for (let index = 0; index < ESSENCE_AMBIENT_PARTICLE_COUNT; index += 1) {
    const particle = {};
    prepareEssenceBurstParticle(particle, state);
    state.particles.push(particle);
  }
  state.burstStart = performance.now();
}

function attachEssenceAmbientBurstTimeout(state) {
  state.burstPromise = new Promise((resolve) => {
    state.burstResolve = resolve;
    window.setTimeout(() => {
      if (state.phase === "burst" || state.phase === "burst-settle") {
        finalizeEssenceBurstToIdle(state);
      } else {
        resolve();
      }
    }, ESSENCE_AMBIENT_BURST_MS + ESSENCE_AMBIENT_BURST_SETTLE_MS + 520);
  });
  return state.burstPromise;
}

function startEssenceAmbientParticles(canvas, { mode = "standby", emerge = true } = {}) {
  if (!canvas) {
    return;
  }
  if (essenceAmbientParticles?.canvas === canvas && essenceAmbientParticles.running) {
    setEssenceAmbientMode(mode);
    if (essenceAmbientParticles.phase !== "loop" && essenceAmbientParticles.phase !== "burst" && essenceAmbientParticles.phase !== "burst-settle") {
      essenceAmbientParticles.phase = "loop";
      essenceAmbientParticles.cycleStart = performance.now() - essenceAmbientParticles.cycleMs;
      scheduleConnectionFrame(essenceAmbientParticles);
    } else if (!essenceAmbientParticles.frame) {
      scheduleConnectionFrame(essenceAmbientParticles);
    }
    return;
  }
  stopEssenceAmbientParticles();

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const reducedMotion = prefersReducedConnectionMotion();
  const state = {
    canvas,
    ctx,
    mount: "essence",
    behavior: "idle",
    mode,
    palette: paletteForConnectionMode(mode),
    particles: [],
    phase: reducedMotion || !emerge ? "loop" : "burst",
    running: true,
    reducedMotion,
    intensityScale: 0.68,
    frame: null,
    lastFrame: 0,
    time: 0,
    burstStart: 0,
    burstPromise: null,
    burstResolve: null,
    cycleStart: 0,
    cycleMs: cycleDurationForConnectionMode(mode),
    collapseResolve: null,
  };
  essenceAmbientParticles = state;
  resizeConnectionParticles(state);

  if (state.phase === "burst") {
    seedEssenceAmbientBurst(state);
    attachEssenceAmbientBurstTimeout(state);
  } else {
    for (let index = 0; index < ESSENCE_AMBIENT_PARTICLE_COUNT; index += 1) {
      const particle = {};
      prepareEssenceBurstParticle(particle, state);
      particle.burstShoot = 1;
      const angle = particle.burstAngle;
      const dist = particle.burstRadius;
      particle.x = state.core.x + Math.cos(angle) * dist;
      particle.y = state.core.y + Math.sin(angle) * dist;
      particle.alpha = 0.28 + Math.random() * 0.14;
      particle.vx = Math.cos(angle) * (0.07 + Math.random() * 0.08);
      particle.vy = Math.sin(angle) * (0.07 + Math.random() * 0.08);
      state.particles.push(particle);
    }
    state.cycleStart = performance.now();
    essenceAmbientSettled = true;
  }

  attachParticleEngineListeners();

  if (state.reducedMotion) {
    renderConnectionStaticCore(state);
    return;
  }
  scheduleConnectionFrame(state);
}

function stopEssenceAmbientParticles() {
  const state = essenceAmbientParticles;
  if (!state) {
    return;
  }
  state.running = false;
  state.collapseResolve = null;
  state.collapsePromise = null;
  state.burstResolve = null;
  state.burstPromise = null;
  if (state.frame) {
    cancelAnimationFrame(state.frame);
    state.frame = null;
  }
  state.ctx.clearRect(0, 0, state.width, state.height);
  essenceAmbientParticles = null;
  if (!connectionParticles) {
    detachParticleEngineListeners();
  }
}

function collapseEssenceAmbientParticles() {
  const state = essenceAmbientParticles;
  if (!state || !state.running || state.reducedMotion || document.hidden) {
    stopEssenceAmbientParticles();
    return Promise.resolve();
  }
  if (state.phase === "collapse" && state.collapsePromise) {
    return state.collapsePromise;
  }

  clearEssenceAmbientSyncRetry();
  resizeConnectionParticles(state);
  state.core = measureConnectionCore(state);
  const { core } = state;
  for (const particle of state.particles) {
    const dx = particle.x - core.x;
    const dy = particle.y - core.y;
    particle.collapseAngle = Math.atan2(dy, dx);
    particle.collapseRadius = Math.hypot(dx, dy);
    particle.collapseAlpha = particle.alpha ?? 0.28;
    particle.spinDir = particle.spinDir ?? (Math.random() > 0.5 ? 1 : -1);
  }

  state.phase = "collapse";
  state.collapseStart = performance.now();
  state.collapsePromise = new Promise((resolve) => {
    const finish = () => {
      if (!essenceAmbientParticles) {
        resolve();
        return;
      }
      stopEssenceAmbientParticles();
      resolve();
    };
    state.collapseResolve = finish;
    window.setTimeout(finish, CONNECTION_COLLAPSE_MS + 360);
  });
  scheduleConnectionFrame(state);
  return state.collapsePromise;
}

function releaseEssenceAmbientParticles(essenceState = "standby") {
  clearEssenceAmbientSyncRetry();
  const canvas = document.getElementById("essence-particles-canvas");
  if (!canvas || !shouldRunEssenceAmbientParticles()) {
    return Promise.resolve();
  }
  if (prefersReducedConnectionMotion()) {
    startEssenceAmbientParticles(canvas, { mode: resolveEssenceAmbientMode(essenceState) });
    return Promise.resolve();
  }

  const mode = resolveEssenceAmbientMode(essenceState);
  if (canUpdateEssenceAmbientInPlace(essenceAmbientParticles, canvas)) {
    setEssenceAmbientMode(mode);
    ensureEssenceAmbientFrame();
    return essenceAmbientParticles.burstPromise ?? Promise.resolve();
  }

  stopEssenceAmbientParticles();

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return Promise.resolve();
  }

  const state = {
    canvas,
    ctx,
    mount: "essence",
    behavior: "idle",
    mode,
    palette: paletteForConnectionMode(mode),
    particles: [],
    phase: "burst",
    running: true,
    reducedMotion: false,
    intensityScale: 0.68,
    frame: null,
    lastFrame: 0,
    time: 0,
    burstStart: 0,
    burstPromise: null,
    burstResolve: null,
    cycleStart: 0,
    cycleMs: cycleDurationForConnectionMode(mode),
    collapseResolve: null,
  };
  essenceAmbientParticles = state;
  resizeConnectionParticles(state);
  seedEssenceAmbientBurst(state);
  attachEssenceAmbientBurstTimeout(state);

  attachParticleEngineListeners();
  scheduleConnectionFrame(state);
  return state.burstPromise;
}

function clearEssenceAmbientSyncRetry() {
  if (essenceAmbientSyncRetry) {
    window.clearTimeout(essenceAmbientSyncRetry);
    essenceAmbientSyncRetry = null;
  }
}

function shouldRetryEssenceAmbientSync() {
  if (document.body.classList.contains("nano-connection-active")) {
    return false;
  }
  if (document.body.classList.contains("nano-materialize-active")) {
    if (document.body.classList.contains("view-hub-releasing")) {
      return true;
    }
    return false;
  }
  if (typeof reconnectInProgress !== "undefined" && reconnectInProgress) {
    return false;
  }
  return true;
}

function scheduleEssenceAmbientSyncRetry(essenceState, attempt = 0) {
  if (essenceAmbientSyncRetry || attempt >= ESSENCE_AMBIENT_SYNC_MAX_RETRIES) {
    return;
  }
  if (!shouldRetryEssenceAmbientSync()) {
    return;
  }
  essenceAmbientSyncRetry = window.setTimeout(() => {
    essenceAmbientSyncRetry = null;
    syncEssenceAmbientParticles(essenceState, attempt + 1);
  }, ESSENCE_AMBIENT_SYNC_RETRY_MS);
}

function ensureEssenceAmbientWrapObserver() {
  const wrap = document.querySelector(".essence-canvas-wrap");
  if (!wrap || essenceAmbientWrapObserver) {
    return;
  }
  essenceAmbientWrapObserver = new ResizeObserver(() => {
    if (!shouldRunEssenceAmbientParticles()) {
      return;
    }
    if (essenceAmbientParticles?.running) {
      resizeConnectionParticles(essenceAmbientParticles);
      return;
    }
    syncEssenceAmbientParticles();
  });
  essenceAmbientWrapObserver.observe(wrap);
}

function isEssenceArrivalTransitionActive() {
  return (
    document.body.classList.contains("nano-essence-welcome-visible") ||
    document.body.classList.contains("nano-essence-arrival-settling")
  );
}

function syncEssenceAmbientParticles(essenceState = "standby", retryAttempt = 0) {
  const canvas = document.getElementById("essence-particles-canvas");
  if (!canvas) {
    return;
  }
  ensureEssenceAmbientWrapObserver();
  const mode = resolveEssenceAmbientMode(essenceState);
  if (isEssenceArrivalTransitionActive()) {
    if (canUpdateEssenceAmbientInPlace(essenceAmbientParticles, canvas)) {
      setEssenceAmbientMode(mode);
      ensureEssenceAmbientFrame();
    }
    return;
  }
  if (!shouldRunEssenceAmbientParticles()) {
    stopEssenceAmbientParticles();
    if (shouldRetryEssenceAmbientSync()) {
      scheduleEssenceAmbientSyncRetry(essenceState, retryAttempt);
    } else {
      clearEssenceAmbientSyncRetry();
    }
    return;
  }
  clearEssenceAmbientSyncRetry();
  if (canUpdateEssenceAmbientInPlace(essenceAmbientParticles, canvas)) {
    setEssenceAmbientMode(mode);
    ensureEssenceAmbientFrame();
    return;
  }
  if (essenceAmbientSettled || prefersReducedConnectionMotion()) {
    startEssenceAmbientParticles(canvas, { mode, emerge: false });
    return;
  }
  releaseEssenceAmbientParticles(essenceState);
}

window.startConnectionParticles = startConnectionParticles;
window.syncEssenceAmbientParticles = syncEssenceAmbientParticles;
window.stopEssenceAmbientParticles = stopEssenceAmbientParticles;
window.collapseEssenceAmbientParticles = collapseEssenceAmbientParticles;
window.releaseEssenceAmbientParticles = releaseEssenceAmbientParticles;
window.setConnectionParticlesMode = setConnectionParticlesMode;
window.setConnectionParticlesFailed = setConnectionParticlesFailed;
window.collapseConnectionParticles = collapseConnectionParticles;
window.waitConnectionParticleCycleComplete = waitConnectionParticleCycleComplete;
window.stopConnectionParticles = stopConnectionParticles;
