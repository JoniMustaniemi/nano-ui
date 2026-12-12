/**
 * Nano materialize animations (essence orb → UI targets).
 *
 * Entry: playNanoMaterialize(orb, targetRect | targetRect[], { preset, ...overrides, onHandoff }).
 * Presets: NANO_MATERIALIZE_PRESETS — extend via registerNanoMaterializePreset(name, partialConfig).
 * Full merge: resolveNanoMaterializeConfig(options) for tests or custom runners.
 */
const NANO_MATERIALIZE_DEFAULTS = {
  mode: "single",
  durationMs: 1800,
  handoffProgress: 0.7,
  particleCount: 360,
  timing: {
    orbBurstRatio: 0.3,
    emitTravelRatio: 0.14,
    pathEase: "sine",
    emitDelayMax: 0.08,
    introRatio: 0.28,
    introEmitFactor: 0.58,
    outroRatio: 0.04,
    perTargetMs: 340,
    sectionHandoff: 0.68,
    slotFill: 0.96,
    ghostLineStart: 0.55,
  },
  target: {
    distribution: "bottom-band",
    flow: "auto",
    particlesPerTargetMin: 28,
    particlesPerTargetMax: 56,
  },
  ghost: {
    style: "line",
    showTileOutline: false,
  },
  emit: {
    spiralScale: 0.26,
    spiralScaleDown: 0.12,
    downwardCone: Math.PI * 0.48,
    directionMode: "cone",
    sectorSpread: Math.PI / 5,
    fromCenter: false,
    burstRadiusMin: 0.18,
    burstRadiusMax: 0.62,
  },
  motion: {
    continuousFlow: false,
    follow: 0,
    pathCurvature: 1,
    pathSplit: 0.34,
    uniformPath: false,
  },
  visual: {
    alphaScale: 0.65,
    strandScale: 1.35,
    lineScale: 0.5,
    headScale: 0.72,
    strokeAlpha: 0.62,
    headAlpha: 0.78,
    softHead: false,
    trailPoints: 8,
    useRibbonTrail: false,
    branchCount: 0,
    branchSpread: 2,
    branchAlpha: 0.32,
    branchLengthScale: 0.72,
  },
};

const NANO_MATERIALIZE_PRESETS = {
  "keyboard-compose": {
    durationMs: 3000,
    handoffProgress: 0.85,
    particleCount: 340,
    target: { distribution: "bottom-band", flow: "down" },
    ghost: { style: "line" },
    timing: {
      emitDelayMax: 0.2,
      emitTravelRatio: 0.1,
      pathEase: "linear",
      ghostLineStart: 0.4,
      orbBurstRatio: 0.24,
    },
    motion: {
      continuousFlow: true,
      follow: 0.26,
      pathCurvature: 1.55,
      pathSplit: 0.36,
      uniformPath: true,
    },
    emit: {
      directionMode: "tri",
      sectorSpread: Math.PI / 4.2,
      fromCenter: true,
      burstRadiusMin: 0.12,
      burstRadiusMax: 0.48,
    },
    visual: {
      alphaScale: 0.52,
      strandScale: 5.4,
      lineScale: 0.4,
      headScale: 0.46,
      strokeAlpha: 0.68,
      headAlpha: 0.42,
      softHead: true,
      trailPoints: 18,
      useRibbonTrail: true,
      branchCount: 3,
      branchSpread: 3.2,
      branchAlpha: 0.4,
      branchLengthScale: 0.78,
    },
  },
  "view-panel": {
    durationMs: 3000,
    handoffProgress: 0.84,
    particleCount: 380,
    target: { distribution: "bottom-band", flow: "down" },
    ghost: { style: "panel" },
    timing: {
      emitDelayMax: 0.22,
      emitTravelRatio: 0.1,
      pathEase: "linear",
      travelFadeIn: 0.14,
      ghostLineStart: 0.38,
      orbBurstRatio: 0.24,
    },
    motion: {
      continuousFlow: true,
      uniformPath: true,
      follow: 0.28,
      followSettleFrom: 0.88,
      pathCurvature: 1.52,
      pathSplit: 0.34,
      pathMessiness: 1.42,
      wanderScale: 1.08,
      viewPanelTether: true,
    },
    emit: {
      directionMode: "tri",
      sectorSpread: Math.PI / 4.1,
      fromCenter: true,
      burstRadiusMin: 0.1,
      burstRadiusMax: 0.5,
    },
    visual: {
      alphaScale: 0.52,
      strandScale: 5.4,
      lineScale: 0.4,
      headScale: 0.46,
      strokeAlpha: 0.68,
      headAlpha: 0.42,
      softHead: true,
      trailPoints: 18,
      useRibbonTrail: true,
      branchCount: 3,
      branchSpread: 3.2,
      branchAlpha: 0.4,
      branchLengthScale: 0.78,
    },
  },
  "hub-sequence": {
    mode: "sequence",
    handoffProgress: 1,
    particleCount: 380,
    target: {
      distribution: "bottom-band",
      flow: "down",
      particlesPerTargetMin: 40,
      particlesPerTargetMax: 48,
    },
    ghost: { style: "line", showTileOutline: true },
    timing: {
      introRatio: 0.26,
      introEmitFactor: 0.2,
      outroRatio: 0.015,
      perTargetMs: 6200,
      sectionHandoff: 0.86,
      slotFill: 0.98,
      pathEase: "linear",
      emitDelayMax: 0.28,
      slotEmitStagger: 0.72,
      ghostLineStart: 0.4,
      orbBurstRatio: 0.24,
    },
    motion: {
      continuousFlow: true,
      uniformPath: true,
      follow: 0.22,
      pathCurvature: 1.55,
      pathSplit: 0.36,
    },
    emit: {
      directionMode: "tri",
      sectorSpread: Math.PI / 4.2,
      fromCenter: true,
      burstRadiusMin: 0.12,
      burstRadiusMax: 0.48,
    },
    visual: {
      alphaScale: 0.52,
      strandScale: 5.4,
      lineScale: 0.4,
      headScale: 0.46,
      strokeAlpha: 0.68,
      headAlpha: 0.42,
      softHead: true,
      trailPoints: 18,
      useRibbonTrail: true,
      branchCount: 3,
      branchSpread: 3.2,
      branchAlpha: 0.4,
      branchLengthScale: 0.78,
    },
  },
  "hub-tile-compose": {
    durationMs: 3000,
    handoffProgress: 1,
    particleCount: 420,
    target: { distribution: "orb-form", flow: "down" },
    ghost: { style: "ring", showTileOutline: false },
    timing: {
      emitDelayMax: 0.2,
      emitTravelRatio: 0.1,
      pathEase: "linear",
      travelFadeIn: 0.14,
      travelFadeOutStart: 1,
      hubTravelPhaseRatio: 0.3,
      hubOrbitHandoff: 0,
      hubPathLagScale: 2.15,
      hubStreamSustainRatio: 0.62,
      ghostLineStart: 0.55,
      orbBurstRatio: 0.24,
    },
    motion: {
      continuousFlow: true,
      uniformPath: true,
      hubOrbitForm: true,
      hubEmitFromCore: true,
      hubOrbitChaos: 1.18,
      hubOrbitFollow: 0.34,
      follow: 0.26,
      followSettleFrom: 0.9,
      hubStreamSustain: true,
      hubComposeSustain: true,
      holdTrailOnFade: true,
      pathCurvature: 1.55,
      pathSplit: 0.36,
      pathMessiness: 1.38,
      wanderScale: 1.05,
    },
    emit: {
      directionMode: "bearing",
      sectorSpread: Math.PI / 4.2,
      fromCenter: true,
      burstRadiusMin: 0.12,
      burstRadiusMax: 0.48,
    },
    visual: {
      alphaScale: 0.52,
      strandScale: 5.4,
      lineScale: 0.4,
      headScale: 0.46,
      strokeAlpha: 0.68,
      headAlpha: 0.42,
      softHead: true,
      trailPoints: 18,
      useRibbonTrail: true,
      branchCount: 3,
      branchSpread: 3.2,
      branchAlpha: 0.4,
      branchLengthScale: 0.78,
    },
  },
  "app-section-open": {
    durationMs: 2160,
    handoffProgress: 0.74,
    particleCount: 300,
    target: { distribution: "fill", flow: "auto" },
    ghost: { style: "panel" },
    timing: {
      emitDelayMax: 0.18,
      emitTravelRatio: 0.11,
      pathEase: "linear",
      travelFadeIn: 0.12,
      ghostLineStart: 0.36,
      orbBurstRatio: 0.22,
    },
    motion: {
      continuousFlow: true,
      uniformPath: true,
      follow: 0.3,
      viewPanelTether: true,
      followSettleFrom: 0.88,
      pathCurvature: 1.32,
      pathSplit: 0.32,
      pathMessiness: 0.98,
      wanderScale: 0.9,
    },
    emit: {
      directionMode: "tri",
      sectorSpread: Math.PI / 4.5,
      fromCenter: true,
      burstRadiusMin: 0.08,
      burstRadiusMax: 0.42,
    },
    visual: {
      alphaScale: 0.46,
      strandScale: 4.1,
      lineScale: 0.36,
      headScale: 0.4,
      strokeAlpha: 0.6,
      headAlpha: 0.36,
      softHead: true,
      trailPoints: 14,
      useRibbonTrail: true,
      branchCount: 2,
      branchSpread: 2.4,
      branchAlpha: 0.3,
      branchLengthScale: 0.7,
    },
  },
  "app-section-close": {
    durationMs: 1840,
    handoffProgress: 1,
    particleCount: 260,
    target: { distribution: "fill", flow: "auto" },
    ghost: { style: "panel" },
    timing: {
      emitDelayMax: 0.14,
      emitTravelRatio: 0.1,
      pathEase: "linear",
      travelFadeIn: 0.1,
      ghostLineStart: 0.34,
      orbBurstRatio: 0.2,
    },
    motion: {
      continuousFlow: true,
      uniformPath: true,
      follow: 0.28,
      viewPanelTether: true,
      followSettleFrom: 0.86,
      pathCurvature: 1.28,
      pathSplit: 0.3,
      pathMessiness: 0.92,
      wanderScale: 0.85,
    },
    emit: {
      directionMode: "tri",
      sectorSpread: Math.PI / 4.8,
      fromCenter: true,
      burstRadiusMin: 0.08,
      burstRadiusMax: 0.4,
    },
    visual: {
      alphaScale: 0.42,
      strandScale: 3.8,
      lineScale: 0.34,
      headScale: 0.38,
      strokeAlpha: 0.56,
      headAlpha: 0.34,
      softHead: true,
      trailPoints: 12,
      useRibbonTrail: true,
      branchCount: 1,
      branchSpread: 2.2,
      branchAlpha: 0.28,
      branchLengthScale: 0.68,
    },
  },
  "essence-arrival": {
    durationMs: 4200,
    handoffProgress: 0.94,
    particleCount: 480,
    suppressOrbBurst: true,
    target: {
      distribution: "converge-orb-form",
      flow: "converge",
      convergeOrigin: "screen-bottom",
      convergeTarget: "core",
    },
    ghost: { style: "none" },
    timing: {
      emitDelayMax: 0.34,
      emitTravelRatio: 0.11,
      pathEase: "sine",
      travelFadeIn: 0.22,
      travelFadeOutStart: 0.98,
      hubStreamSustainRatio: 0.22,
      ghostLineStart: 0.38,
      orbBurstRatio: 0.2,
    },
    motion: {
      continuousFlow: true,
      uniformPath: true,
      hubOrbitForm: false,
      hubStreamSustain: true,
      holdTrailOnFade: true,
      follow: 0.4,
      followSettleFrom: 0.9,
      arrivalSettle: true,
      essenceCoreSpin: true,
      pathCurvature: 1.38,
      pathSplit: 0.32,
      pathMessiness: 1.02,
      wanderScale: 0.78,
    },
    emit: {
      directionMode: "tri",
      sectorSpread: Math.PI / 5.2,
      fromCenter: false,
      burstRadiusMin: 0.12,
      burstRadiusMax: 0.42,
    },
    visual: {
      alphaScale: 0.54,
      strandScale: 5.6,
      lineScale: 0.42,
      headScale: 0.48,
      strokeAlpha: 0.7,
      headAlpha: 0.44,
      softHead: true,
      trailPoints: 18,
      useRibbonTrail: true,
      branchCount: 4,
      branchSpread: 3.85,
      branchAlpha: 0.46,
      branchLengthScale: 0.86,
    },
  },
};

const MATERIALIZE_PARTICLE_COUNT = NANO_MATERIALIZE_DEFAULTS.particleCount;
const MATERIALIZE_DURATION_MS = NANO_MATERIALIZE_DEFAULTS.durationMs;
const KEYBOARD_COMPOSE_DURATION_MS = NANO_MATERIALIZE_PRESETS["keyboard-compose"].durationMs;
const MATERIALIZE_EMIT_END = NANO_MATERIALIZE_DEFAULTS.timing.orbBurstRatio;
const MATERIALIZE_EMIT_TRAVEL_RATIO = NANO_MATERIALIZE_DEFAULTS.timing.emitTravelRatio;
const HUB_COMPOSE_ORB_TETHER_TARGET = 0.48;

let hubComposeOrbTether = 0;

function resetHubComposeOrbTether() {
  hubComposeOrbTether = 0;
}

function tickHubComposeOrbTether(target, ease = 0.16) {
  hubComposeOrbTether += (target - hubComposeOrbTether) * ease;
  return hubComposeOrbTether;
}

function drawHubComposeOrbTether(ctx, width, height, orb, target = HUB_COMPOSE_ORB_TETHER_TARGET) {
  const strength = tickHubComposeOrbTether(target);
  drawOrbBurst(ctx, width, height, 1, orb, 1, { sustainStrength: strength });
}

function getNanoMaterializeEase(name) {
  if (name === "linear") {
    return (t) => t;
  }
  if (name === "cubic") {
    return easeInOutCubic;
  }
  return easeInOutSine;
}

function clamp01(t) {
  return Math.min(1, Math.max(0, t));
}

function pathSegmentU(travel, start, end, uniformPath) {
  const span = end - start;
  if (span <= 0.0001) {
    return 1;
  }
  const raw = clamp01((travel - start) / span);
  return uniformPath ? raw : smoothstep(raw);
}

function resolvePathTravelU(raw, config) {
  const eased = config.pathEaseFn(raw);
  if (config.motion.continuousFlow && config.motion.uniformPath) {
    return eased;
  }
  return smoothstep(eased);
}

function mergeNanoMaterializeLayer(base, override) {
  if (!override) {
    return base;
  }
  return { ...base, ...override };
}

function resolveNanoMaterializeConfig(options = {}) {
  const preset =
    typeof options.preset === "string" && NANO_MATERIALIZE_PRESETS[options.preset]
      ? NANO_MATERIALIZE_PRESETS[options.preset]
      : {};
  const { preset: _ignoredPreset, ...optionOverrides } = options;
  const launchIconRect = optionOverrides.launchIconRect ?? null;
  if (launchIconRect) {
    delete optionOverrides.launchIconRect;
  }
  if (optionOverrides.ghostStyle) {
    optionOverrides.ghost = {
      ...optionOverrides.ghost,
      style: optionOverrides.ghostStyle === "panel" ? "panel" : "line",
    };
    delete optionOverrides.ghostStyle;
  }
  if (optionOverrides.targetMode) {
    optionOverrides.target = {
      ...optionOverrides.target,
      distribution: optionOverrides.targetMode,
    };
    delete optionOverrides.targetMode;
  }

  const merged = {
    ...NANO_MATERIALIZE_DEFAULTS,
    ...preset,
    ...optionOverrides,
    launchIconRect: launchIconRect ?? preset.launchIconRect ?? null,
    timing: mergeNanoMaterializeLayer(
      mergeNanoMaterializeLayer(NANO_MATERIALIZE_DEFAULTS.timing, preset.timing),
      optionOverrides.timing,
    ),
    target: mergeNanoMaterializeLayer(
      mergeNanoMaterializeLayer(NANO_MATERIALIZE_DEFAULTS.target, preset.target),
      optionOverrides.target,
    ),
    ghost: mergeNanoMaterializeLayer(
      mergeNanoMaterializeLayer(NANO_MATERIALIZE_DEFAULTS.ghost, preset.ghost),
      optionOverrides.ghost,
    ),
    emit: mergeNanoMaterializeLayer(
      mergeNanoMaterializeLayer(NANO_MATERIALIZE_DEFAULTS.emit, preset.emit),
      optionOverrides.emit,
    ),
    motion: mergeNanoMaterializeLayer(
      mergeNanoMaterializeLayer(NANO_MATERIALIZE_DEFAULTS.motion, preset.motion),
      optionOverrides.motion,
    ),
    visual: mergeNanoMaterializeLayer(
      mergeNanoMaterializeLayer(NANO_MATERIALIZE_DEFAULTS.visual, preset.visual),
      optionOverrides.visual,
    ),
  };

  merged.pathEaseFn = getNanoMaterializeEase(merged.timing.pathEase);
  return merged;
}

function registerNanoMaterializePreset(name, preset) {
  if (!name || typeof preset !== "object" || preset === null) {
    return false;
  }
  NANO_MATERIALIZE_PRESETS[name] = preset;
  return true;
}

function normalizeMaterializeTargets(targets) {
  if (!targets) {
    return [];
  }
  if (typeof targets.left === "number" && typeof targets.width === "number") {
    return [targets];
  }
  if (!Array.isArray(targets)) {
    return [];
  }
  return targets;
}

function resolveMaterializeSequenceDuration(config, targetCount) {
  if (typeof config.durationMs === "number") {
    return config.durationMs;
  }
  return NANO_MATERIALIZE_DEFAULTS.durationMs + targetCount * config.timing.perTargetMs;
}

function resolveFlowDown(orb, targetRect, flowSetting) {
  if (flowSetting === "down") {
    return true;
  }
  if (flowSetting === "free" || flowSetting === "converge") {
    return false;
  }
  return targetRect.top + targetRect.height - 4 > orb.y - orb.radius * 0.15;
}

function sampleEmitAngle(materializeConfig, flowDown) {
  if (!flowDown) {
    return Math.random() * Math.PI * 2;
  }

  const emit = materializeConfig.emit;
  const mode = emit.directionMode || "cone";
  if (mode === "slot") {
    return null;
  }

  if (mode !== "tri") {
    const cone = emit.downwardCone;
    return Math.PI / 2 + (Math.random() - 0.5) * cone;
  }

  const spread = emit.sectorSpread || Math.PI / 5;
  const roll = Math.random();
  if (roll < 0.34) {
    return Math.PI + (Math.random() - 0.5) * spread * 1.65;
  }
  if (roll < 0.68) {
    return (Math.random() - 0.5) * spread * 1.65;
  }
  return Math.PI / 2 + (Math.random() - 0.5) * spread * 1.45;
}

function prefersReducedNanoMotion() {
  if (typeof shouldReduceHeavyMotion === "function") {
    return shouldReduceHeavyMotion();
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function easeOutQuart(t) {
  return 1 - (1 - t) ** 4;
}

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function easeInOutQuint(t) {
  return t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2;
}

function easeInOutSine(t) {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function smoothstep(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function cubicBezierPoint(t, p0x, p0y, p1x, p1y, p2x, p2y, p3x, p3y) {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  const x =
    uu * u * p0x +
    3 * uu * t * p1x +
    3 * u * tt * p2x +
    tt * t * p3x;
  const y =
    uu * u * p0y +
    3 * uu * t * p1y +
    3 * u * tt * p2y +
    tt * t * p3y;
  return { x, y };
}

function roundRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function measureEssenceOrb() {
  const zone = document.querySelector(".essence-zone");
  if (!zone) {
    return {
      x: window.innerWidth / 2,
      y: window.innerHeight * 0.52,
      radius: Math.min(window.innerWidth, window.innerHeight) * 0.16,
    };
  }
  const zoneRect = zone.getBoundingClientRect();
  return {
    x: zoneRect.left + zoneRect.width / 2,
    y: zoneRect.top + zoneRect.height / 2,
    radius: Math.min(zoneRect.width, zoneRect.height) * 0.38,
  };
}

function bloomEssenceOrb() {
  const zone = document.querySelector(".essence-zone");
  if (!zone) {
    return;
  }
  zone.classList.remove("essence-zone--keyboard-bloom");
  void zone.offsetWidth;
  zone.classList.add("essence-zone--keyboard-bloom");
  window.setTimeout(() => {
    zone.classList.remove("essence-zone--keyboard-bloom");
  }, 720);
}

function setEssenceNanoPresent(active) {
  const zone = document.querySelector(".essence-zone");
  if (!zone) {
    return;
  }
  zone.classList.toggle("essence-zone--nano-present", Boolean(active));
}

function setEssenceNanoRecessed(active) {
  const zone = document.querySelector(".essence-zone");
  if (!zone) {
    return;
  }
  zone.classList.toggle("essence-zone--nano-recessed", Boolean(active));
}

function clearEssenceNanoPresent() {
  setEssenceNanoPresent(false);
  setEssenceNanoRecessed(false);
}

function particleStrokeColor(particle, alpha) {
  if (particle.tone < 0.45) {
    return `rgba(94, 234, 212, ${alpha})`;
  }
  if (particle.tone < 0.78) {
    return `rgba(56, 189, 184, ${alpha})`;
  }
  return `rgba(236, 253, 250, ${alpha * 0.82})`;
}

function pushParticleTrail(particle, visual) {
  const maxPoints = Math.max(4, visual.trailPoints || 8);
  if (!particle.trail) {
    particle.trail = [];
  }
  const gentle = visual.hubGentleStreams;
  const minStep = gentle ? 1.05 : visual.hubContinuousStream ? 0.26 : 0.6;
  const last = particle.trail[particle.trail.length - 1];
  if (!last || Math.hypot(last.x - particle.x, last.y - particle.y) > minStep) {
    particle.trail.push({ x: particle.x, y: particle.y });
  }
  while (particle.trail.length > maxPoints) {
    particle.trail.shift();
  }
}

function strokeEssencePath(ctx, points, strength, visual, particle, lineScale = 1) {
  if (points.length < 2) {
    return;
  }
  const head = points[points.length - 1];
  const tail = points[0];
  const strandGradient = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
  strandGradient.addColorStop(0, particleStrokeColor(particle, 0));
  strandGradient.addColorStop(0.35, particleStrokeColor(particle, strength * visual.strokeAlpha * 0.32));
  strandGradient.addColorStop(0.72, particleStrokeColor(particle, strength * visual.strokeAlpha * 0.62));
  strandGradient.addColorStop(1, particleStrokeColor(particle, strength * visual.strokeAlpha * 0.92));

  ctx.strokeStyle = strandGradient;
  ctx.lineWidth = Math.max(0.25, particle.size * visual.lineScale * lineScale);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  if (points.length === 2) {
    ctx.lineTo(points[1].x, points[1].y);
  } else {
    for (let index = 1; index < points.length - 1; index += 1) {
      const current = points[index];
      const next = points[index + 1];
      ctx.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
    }
    ctx.lineTo(head.x, head.y);
  }
  ctx.stroke();
}

function drawParticleStrand(ctx, particle, alpha, visual = NANO_MATERIALIZE_DEFAULTS.visual) {
  const twinkle = visual.steadyGlow ? 1 : particle.twinkle;
  const visBoost = visual.hubStreamVisibility ?? 1;
  const strength = alpha * visual.alphaScale * twinkle * visBoost;
  if (strength < 0.015) {
    if (!visual.hubContinuousStream) {
      particle.trail = [];
    }
    particle.prevX = particle.x;
    particle.prevY = particle.y;
    return;
  }

  pushParticleTrail(particle, visual);

  const velocityX = particle.x - particle.prevX;
  const velocityY = particle.y - particle.prevY;
  const speed = Math.hypot(velocityX, velocityY) || 1;
  const perpX = -velocityY / speed;
  const perpY = velocityX / speed;
  const gentle = visual.hubGentleStreams;
  const speedCap = gentle ? 5.5 : 20;
  const speedFactor = gentle ? 0.28 : 1;
  const strandScale = gentle ? visual.strandScale * 0.86 : visual.strandScale;
  const tailLength =
    particle.strand * strandScale * (1.02 + (Math.min(speed, speedCap) / 22) * speedFactor);
  const tailX = particle.x - (velocityX / speed) * tailLength;
  const tailY = particle.y - (velocityY / speed) * tailLength;

  if (visual.useRibbonTrail && !gentle && particle.trail.length >= 4) {
    const weaveScale = visual.ribbonWeave ?? 0.46;
    const ribbon = particle.trail.map((point, index) => {
      const weave =
        (Math.sin(particle.phase + index * 0.65 + particle.x * 0.008) +
          Math.sin(particle.phase * 1.37 + index * 0.41 + particle.y * 0.011) * 0.45) *
        visual.branchSpread *
        weaveScale;
      return {
        x: point.x + perpX * weave,
        y: point.y + perpY * weave * 0.55,
      };
    });
    strokeEssencePath(ctx, ribbon, strength * (gentle ? 0.9 : 0.92), visual, particle, 1);
    if (!gentle) {
      strokeEssencePath(
        ctx,
        ribbon,
        strength * 0.48,
        visual,
        particle,
        0.62,
      );
    }
  } else {
    const simple = [{ x: tailX, y: tailY }, { x: particle.x, y: particle.y }];
    strokeEssencePath(ctx, simple, strength, visual, particle, 1);
  }

  const branchCount = gentle ? 0 : visual.branchCount || 0;
  for (let branch = 0; branch < branchCount; branch += 1) {
    const side = branch % 2 === 0 ? 1 : -1;
    const layer = Math.floor(branch / 2) + 1;
    const offset = side * visual.branchSpread * layer;
    const branchLen = tailLength * visual.branchLengthScale * (0.92 - layer * 0.12);
    const curve =
      Math.sin(particle.phase + branch * 1.7 + particle.y * 0.01) * visual.branchSpread * 0.35;
    const bx = particle.x - (velocityX / speed) * branchLen + perpX * (offset + curve);
    const by = particle.y - (velocityY / speed) * branchLen + perpY * (offset + curve);
    const branchPoints = [
      { x: bx + perpX * curve * 0.2, y: by + perpY * curve * 0.2 },
      {
        x: particle.x + perpX * offset * 0.35,
        y: particle.y + perpY * offset * 0.35,
      },
    ];
    strokeEssencePath(ctx, branchPoints, strength * visual.branchAlpha, visual, particle, 0.55);
  }

  const tipRadius = Math.max(0.35, particle.size * visual.headScale * 0.55);
  if (visual.softHead) {
    const glow = ctx.createRadialGradient(
      particle.x,
      particle.y,
      0,
      particle.x,
      particle.y,
      tipRadius,
    );
    glow.addColorStop(0, particleStrokeColor(particle, strength * visual.headAlpha * 0.65));
    glow.addColorStop(0.55, particleStrokeColor(particle, strength * visual.headAlpha * 0.18));
    glow.addColorStop(1, particleStrokeColor(particle, 0));
    ctx.fillStyle = glow;
  } else {
    ctx.fillStyle = particleStrokeColor(particle, strength * visual.headAlpha);
  }
  ctx.beginPath();
  ctx.arc(particle.x, particle.y, tipRadius, 0, Math.PI * 2);
  ctx.fill();

  particle.prevX = particle.x;
  particle.prevY = particle.y;
}

function hubOrbMetrics(targetRect) {
  const cx = targetRect.left + targetRect.width / 2;
  const cy = targetRect.top + targetRect.height / 2;
  const base = Math.min(targetRect.width, targetRect.height);
  return {
    cx,
    cy,
    outer: base * 0.44,
    mid: base * 0.34,
    inner: base * 0.245,
    core: base * 0.175,
  };
}

function samplePointOnRing(cx, cy, radius, band) {
  const theta = Math.random() * Math.PI * 2;
  const r = radius + (Math.random() - 0.5) * band;
  return { x: cx + Math.cos(theta) * r, y: cy + Math.sin(theta) * r };
}

function sampleHubOrbTargetPoint(targetRect) {
  const { cx, cy, outer, mid, inner, core } = hubOrbMetrics(targetRect);
  const roll = Math.random();
  if (roll < 0.18) {
    return samplePointOnRing(cx, cy, outer, outer * 0.1);
  }
  if (roll < 0.36) {
    return samplePointOnRing(cx, cy, mid, mid * 0.105);
  }
  if (roll < 0.52) {
    return samplePointOnRing(cx, cy, inner, inner * 0.11);
  }
  if (roll < 0.78) {
    const shellT = Math.sqrt(Math.random());
    const radius = inner * 0.72 + (outer * 0.96 - inner * 0.72) * shellT;
    const angle = Math.random() * Math.PI * 2;
    return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
  }
  const coreT = Math.sqrt(Math.random());
  const coreRadius = core * 1.08 * coreT;
  const coreAngle = Math.random() * Math.PI * 2;
  return { x: cx + Math.cos(coreAngle) * coreRadius, y: cy + Math.sin(coreAngle) * coreRadius };
}

function sampleHubRingTargetPoint(targetRect) {
  return sampleHubOrbTargetPoint(targetRect);
}

function sampleEssenceCoreTargetPoint(targetRect) {
  const { cx, cy, core } = hubOrbMetrics(targetRect);
  if (Math.random() < 0.78) {
    return { x: cx, y: cy };
  }
  const radius = core * 0.07 * Math.sqrt(Math.random());
  const angle = Math.random() * Math.PI * 2;
  return {
    x: cx + Math.cos(angle) * radius,
    y: cy + Math.sin(angle) * radius,
  };
}

function tuneConvergeCoreParticlePath(particle, origin, targetRect, materializeConfig) {
  const { cx, cy, core } = hubOrbMetrics(targetRect);
  const radius = core * 0.035 * Math.sqrt(Math.random());
  const angle = Math.random() * Math.PI * 2;
  const targetX = cx + Math.cos(angle) * radius;
  const targetY = cy + Math.sin(angle) * radius;

  particle.targetX = targetX;
  particle.targetY = targetY;
  particle.formTargetX = cx;
  particle.formTargetY = cy;
  particle.hubCx = cx;
  particle.hubCy = cy;
  particle.hubCore = core;
  particle.convergeToCenter = true;
  particle.coreChaos = 0.42 + Math.random() * 0.58;
  particle.coreVortex = (Math.random() < 0.5 ? -1 : 1) * (0.55 + Math.random() * 0.95);
  particle.coreHelixFreq = 2.4 + Math.random() * 5.2;
  particle.coreFlutter = 0.55 + Math.random() * 0.85;

  const deltaX = targetX - origin.x;
  const deltaY = targetY - origin.y;
  const pathLen = Math.hypot(deltaX, deltaY) || 1;
  const dirX = deltaX / pathLen;
  const dirY = deltaY / pathLen;
  const perpX = -dirY;
  const perpY = dirX;
  const messiness = (materializeConfig.motion?.pathMessiness ?? 1) * 0.62;
  const lateral = pathLen * (0.042 + Math.random() * 0.1) * messiness;
  const side = Math.random() < 0.5 ? -1 : 1;
  const hookSide = Math.random() < 0.5 ? -1 : 1;
  const arcLift = pathLen * (0.05 + particle.coreChaos * 0.09) * hookSide;

  particle.cp1x =
    origin.x +
    dirX * pathLen * (0.24 + Math.random() * 0.18) +
    perpX * (lateral * side * 0.82 + arcLift * 0.55);
  particle.cp1y =
    origin.y +
    dirY * pathLen * (0.22 + Math.random() * 0.16) +
    perpY * (lateral * side * 0.68 + arcLift * 0.42);
  particle.cp2x =
    cx -
    dirX * pathLen * (0.1 + Math.random() * 0.08) +
    perpX * lateral * hookSide * (0.42 + particle.coreChaos * 0.28);
  particle.cp2y =
    cy -
    dirY * pathLen * (0.08 + Math.random() * 0.07) +
    perpY * lateral * hookSide * (0.36 + particle.coreChaos * 0.22);
  particle.pathSway = lateral * (0.48 + particle.coreChaos * 0.34);
  particle.streamChaos = particle.coreChaos * 0.92;
  particle.pathPerpX = perpX;
  particle.pathPerpY = perpY;
  particle.wanderAmp *= 0.58 + particle.coreChaos * 0.34;
  particle.spinAngle0 = Math.atan2(origin.y - cy, origin.x - cx) + Math.PI;
}

function applyEssenceCoreTravelChaos(particle, tm, globalProgress, x, y) {
  const chaos = particle.coreChaos ?? 0;
  if (chaos <= 0.05) {
    return { x, y };
  }

  const travelEnvelope =
    smoothstep(Math.min(1, tm / 0.1)) * (1 - smoothstep(Math.max(0, (tm - 0.7) / 0.3)));
  const churn = chaos * travelEnvelope;
  const helix =
    particle.phase + tm * (particle.coreHelixFreq ?? 3.4) * Math.PI * 1.45 + globalProgress * 2.6;
  const sway = (particle.pathSway || 14) * (0.95 + churn * 0.75);
  const perpX = particle.pathPerpX ?? 0;
  const perpY = particle.pathPerpY ?? 0;
  const arc =
    Math.sin(helix * 0.88) * sway * 0.62 * churn +
    Math.sin(helix * 1.68 + particle.phase * 1.2) * sway * 0.34 * churn;
  const drift = (particle.wanderAmp || 12) * churn;
  const flutterX =
    Math.cos(helix * 1.35) * drift * 0.42 + Math.sin(helix * 2.45 + particle.wanderFreq) * drift * 0.22;
  const flutterY =
    Math.sin(helix * 1.22) * drift * 0.38 + Math.cos(helix * 2.2 + particle.phase) * drift * 0.2;

  return {
    x: x + perpX * arc + flutterX,
    y: y + perpY * arc + flutterY,
  };
}

function applyEssenceCoreApproachChaos(particle, tm, globalProgress, x, y) {
  const chaos = particle.coreChaos ?? 0;
  if (chaos <= 0.05) {
    return { x, y };
  }

  const cx = particle.hubCx;
  const cy = particle.hubCy;
  const core = particle.hubCore ?? 36;
  const dist = Math.hypot(x - cx, y - cy) || 1;
  const nx = (x - cx) / dist;
  const ny = (y - cy) / dist;
  const tx = -ny;
  const ty = nx;
  const rampIn = smoothstep(Math.max(0, (tm - 0.34) / 0.42));
  const rampOut = 1 - smoothstep(Math.max(0, (tm - 0.88) / 0.12));
  const envelope = rampIn * rampOut;
  const churn = chaos * envelope;
  const helix = particle.phase + tm * (particle.coreHelixFreq ?? 3.4) * Math.PI * 2 + globalProgress * 3.4;
  const flutterScale = (particle.wanderAmp || 12) * (particle.coreFlutter ?? 0.7);
  const radialPulse =
    Math.sin(helix * 1.22 + particle.wanderFreq) * core * 0.1 * churn +
    Math.cos(helix * 0.86 + particle.phase * 1.3) * core * 0.05 * churn;
  const swirl =
    (particle.coreVortex ?? 1) *
    churn *
    core *
    (0.12 + (1 - tm) * 0.2 + Math.sin(helix * 0.71) * 0.08);
  const flutterX =
    Math.sin(helix * 2.08) * flutterScale * 0.38 * churn +
    Math.sin(helix * 3.35 + particle.phase) * flutterScale * 0.16 * churn;
  const flutterY =
    Math.cos(helix * 1.94) * flutterScale * 0.34 * churn +
    Math.cos(helix * 2.62 + particle.phase * 0.8) * flutterScale * 0.14 * churn;

  return {
    x: x + tx * swirl + nx * radialPulse + flutterX,
    y: y + ty * swirl + ny * radialPulse + flutterY,
  };
}

function attachEssenceCoreSpinMetadata(particles, targetRect) {
  const { cx, cy } = hubOrbMetrics(targetRect);
  for (const particle of particles) {
    particle.essenceCoreSpin = true;
    const tx = particle.formTargetX ?? particle.targetX;
    const ty = particle.formTargetY ?? particle.targetY;
    particle.spinAngle0 = Math.atan2(ty - cy, tx - cx);
    particle.spinDir = Math.random() < 0.5 ? -1 : 1;
    particle.spinLane = 0.18 + Math.random() * 0.82;
    particle.spinSpeed = 0.68 + Math.random() * 0.88;
    if (particle.coreChaos == null) {
      particle.coreChaos = 0.38 + Math.random() * 0.52;
    }
  }
}

function computeEssenceCoreSpinKinematics(particle, spinT, targetRect, brightness) {
  const { cx, cy, core } = hubOrbMetrics(targetRect);
  const lane = particle.spinLane ?? 0.45;
  const speed = particle.spinSpeed ?? 1;
  const chaos = particle.coreChaos ?? 0.48;
  const revolutions = spinT * (0.95 + speed * 1.05);
  const angleJitter =
    Math.sin(spinT * (8.4 + chaos * 5.2) + particle.phase * 1.8) * chaos * 0.62 +
    Math.sin(spinT * 14.5 + particle.wanderFreq * 2.1) * chaos * 0.28;
  const angle =
    (particle.spinAngle0 ?? 0) +
    (particle.spinDir ?? 1) * revolutions * Math.PI * 2 +
    angleJitter;
  const radiusBreath =
    1 + Math.sin(spinT * 6.8 + particle.phase) * 0.16 * chaos + Math.cos(spinT * 11.2) * 0.08 * chaos;
  const radius = core * (0.014 + lane * 0.055) * (1 + spinT * 0.04) * radiusBreath;
  const wobble =
    Math.sin(particle.phase + spinT * 9.5) * core * (0.008 + chaos * 0.006) +
    Math.cos(particle.phase * 1.37 + spinT * 6.1) * core * (0.005 + chaos * 0.004);
  const tangentKick =
    Math.sin(particle.phase + spinT * 16.2) * core * 0.028 * chaos * spinT * (1 - spinT * 0.35);
  const centerX = particle.hubCx ?? cx;
  const centerY = particle.hubCy ?? cy;
  const brighten = Math.max(0.2, brightness);
  const px = centerX + Math.cos(angle) * radius;
  const py = centerY + Math.sin(angle) * radius;
  return {
    x: px + wobble + Math.cos(angle + Math.PI / 2) * tangentKick,
    y: py + wobble * 0.76 + Math.sin(angle + Math.PI / 2) * tangentKick,
    alpha: particle.twinkle * brighten,
  };
}

const ESSENCE_ARRIVAL_RISE_END = 0.7;
const ESSENCE_ARRIVAL_WEAVE_END = 0.84;
const ESSENCE_ARRIVAL_REVEAL_AT = 0.74;
const ESSENCE_ARRIVAL_DISSOLVE_START = 0.8;

function resolveEssenceArrivalTimeline(t) {
  const riseEnd = ESSENCE_ARRIVAL_RISE_END;
  const weaveEnd = ESSENCE_ARRIVAL_WEAVE_END;
  const dissolveStart = ESSENCE_ARRIVAL_DISSOLVE_START;

  if (t < riseEnd) {
    const rise = t / riseEnd;
    return {
      particleProgress: rise,
      particleAlpha: 0.32 + smoothstep(rise) * 0.42,
      brightness: 0.34 + smoothstep(rise) * 0.34,
      follow: 0.34,
      atmosphere: smoothstep(rise * 0.65) * 0.22,
      spinT: 0,
    };
  }

  if (t < weaveEnd) {
    const weaveT = (t - riseEnd) / (weaveEnd - riseEnd);
    return {
      particleProgress: 1,
      spinT: weaveT,
      particleAlpha: 0.58 + weaveT * 0.42,
      brightness: 0.62 + easeInOutCubic(weaveT) * 1.05,
      follow: 0.5 + weaveT * 0.32,
      atmosphere: 0.18 + weaveT * 0.32,
    };
  }

  const dissolveT = (t - dissolveStart) / Math.max(0.001, 1 - dissolveStart);
  const fade = 1 - easeInOutQuint(Math.min(1, dissolveT));
  return {
    particleProgress: 1,
    spinT: 1 + dissolveT * 0.35,
    particleAlpha: fade * 0.82,
    brightness: 1.45 * fade,
    follow: 0.78,
    atmosphere: 0.42 * fade,
    dissolveT,
  };
}

function drawEssenceArrivalAtmosphere(ctx, width, height, targetRect, t, strength) {
  if (strength <= 0.01) {
    return;
  }

  const metrics = hubOrbMetrics(targetRect);
  const { cx, cy, inner, core } = metrics;
  const breath = 0.5 + 0.5 * Math.sin(t * Math.PI * 1.15);

  ctx.save();
  for (let layer = 0; layer < 5; layer += 1) {
    const layerT = clamp01(t - layer * 0.035);
    const layerStrength = strength * (0.55 + layer * 0.1) * (0.85 + breath * 0.15);
    const radius = inner * (0.55 + layer * 0.14 + breath * 0.01);
    const offsetY = (layer - 2) * 2.5;
    const gradient = ctx.createRadialGradient(cx, cy + offsetY, radius * 0.15, cx, cy, radius);
    gradient.addColorStop(0, `rgba(24, 58, 55, ${0.05 * layerStrength})`);
    gradient.addColorStop(0.42, `rgba(18, 42, 40, ${0.07 * layerStrength})`);
    gradient.addColorStop(0.78, `rgba(12, 28, 27, ${0.04 * layerStrength})`);
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy + offsetY * 0.35, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  const mistStrength = strength * 0.48;
  for (let index = 0; index < 52; index += 1) {
    const orbit = (index / 52) * Math.PI * 2 + t * 0.55 + index * 0.09;
    const shell = core * 0.22 + inner * 0.38 * ((index % 7) / 7);
    const px = cx + Math.cos(orbit) * shell;
    const py = cy + Math.sin(orbit) * shell * 0.92;
    const speck = mistStrength * (0.018 + 0.014 * Math.sin(index * 2.1 + t * 5.5));
    if (speck <= 0.004) {
      continue;
    }
    ctx.fillStyle = `rgba(62, 130, 122, ${speck})`;
    ctx.beginPath();
    ctx.arc(px, py, 0.45 + (index % 4) * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  const wash = ctx.createRadialGradient(cx, cy, core * 0.35, cx, cy, Math.max(width, height) * 0.42);
  wash.addColorStop(0, `rgba(0, 0, 0, ${0.04 * strength})`);
  wash.addColorStop(0.55, `rgba(0, 0, 0, ${0.08 * strength})`);
  wash.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawEssenceArrivalSpinParticles(ctx, particles, orb, targetRect, phase, config) {
  const brightness = phase.brightness ?? 1;
  const alphaScale = phase.particleAlpha ?? 1;
  const spinT = phase.spinT ?? 0;
  const visual = {
    ...config.visual,
    alphaScale: config.visual.alphaScale * (0.7 + brightness * 0.45),
    headAlpha: Math.min(1, config.visual.headAlpha * brightness * 1.15),
    strokeAlpha: Math.min(1, config.visual.strokeAlpha * brightness),
    strandScale: config.visual.strandScale * (0.88 + brightness * 0.14),
    trailPoints: Math.min(
      28,
      Math.round(config.visual.trailPoints * (0.8 + brightness * 0.25)),
    ),
  };
  const follow = Math.min(0.88, phase.follow ?? 0.6);

  for (const particle of particles) {
    const kin = computeEssenceCoreSpinKinematics(particle, spinT, targetRect, brightness);
    const originX = particle.originX ?? orb.x;
    const originY = particle.originY ?? orb.y;
    applyMotionFollow(particle, kin.x, kin.y, follow, originX, originY, {
      travelU: 1,
      followSettleFrom: config.motion.followSettleFrom,
    });
    const alpha = kin.alpha * alphaScale * (config.frameAlphaScale ?? 1);
    if (alpha <= 0.02) {
      if (!config.motion.holdTrailOnFade) {
        particle.trail = [];
      }
      continue;
    }
    drawParticleStrand(ctx, particle, alpha, visual);
  }
}

function drawEssenceArrivalFrame(ctx, width, height, timeline, particles, orb, targetRect, config) {
  const phase = resolveEssenceArrivalTimeline(timeline);
  ctx.clearRect(0, 0, width, height);

  if (phase.particleAlpha > 0.02) {
    if (timeline < ESSENCE_ARRIVAL_RISE_END) {
      const frameConfig = {
        ...config,
        suppressOrbBurst: true,
        ghost: { style: "none" },
        frameAlphaScale: phase.particleAlpha,
        motion: {
          ...config.motion,
          follow: phase.follow,
          followSettleFrom: 0.84,
        },
        visual: {
          ...config.visual,
          headAlpha: config.visual.headAlpha * (0.5 + phase.brightness * 0.35),
          strokeAlpha: config.visual.strokeAlpha * (0.55 + phase.brightness * 0.3),
        },
      };
      drawMaterializeFrame(
        ctx,
        width,
        height,
        particles,
        phase.particleProgress,
        orb,
        targetRect,
        frameConfig,
      );
    } else {
      drawEssenceArrivalSpinParticles(ctx, particles, orb, targetRect, phase, config);
    }
  }

  drawEssenceArrivalAtmosphere(ctx, width, height, targetRect, timeline, phase.atmosphere);
}

function drawOrbMaterializeBloom(ctx, targetRect, progress) {
  const metrics = hubOrbMetrics(targetRect);
  const { cx, cy, outer, mid, inner, core } = metrics;
  let strength;
  if (progress < 0.36) {
    strength = easeOutCubic(progress / 0.36);
  } else if (progress < 0.54) {
    strength = 1;
  } else {
    const tail = (progress - 0.54) / 0.46;
    strength = 1 - easeOutCubic(tail);
  }
  if (strength <= 0.01) {
    return;
  }

  const haloR = outer * (1.1 + strength * 0.14);
  ctx.save();
  ctx.shadowColor = `rgba(94, 234, 212, ${0.28 * strength})`;
  ctx.shadowBlur = 16 * strength;
  const grad = ctx.createRadialGradient(cx, cy, core * 0.12, cx, cy, haloR);
  grad.addColorStop(0, `rgba(252, 255, 254, ${0.58 * strength})`);
  grad.addColorStop(0.26, `rgba(200, 248, 242, ${0.42 * strength})`);
  grad.addColorStop(0.52, `rgba(94, 234, 212, ${0.26 * strength})`);
  grad.addColorStop(0.78, `rgba(56, 189, 184, ${0.14 * strength})`);
  grad.addColorStop(1, "rgba(56, 189, 184, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 32; i += 1) {
    const angle = (i / 32) * Math.PI * 2 + progress * Math.PI * 3.2;
    const ringR = i % 3 === 0 ? outer : i % 3 === 1 ? mid : inner;
    const px = cx + Math.cos(angle) * ringR * (0.82 + (i % 4) * 0.05);
    const py = cy + Math.sin(angle) * ringR * (0.82 + (i % 4) * 0.05);
    const speckAlpha = strength * (0.12 + (i % 5) * 0.06);
    ctx.fillStyle = `rgba(212, 251, 246, ${speckAlpha})`;
    ctx.beginPath();
    ctx.arc(px, py, 1 + (i % 2) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = `rgba(168, 240, 232, ${0.22 * strength})`;
  ctx.lineWidth = 1;
  for (const ringR of [outer, mid, inner]) {
    ctx.beginPath();
    ctx.arc(cx, cy, ringR * (0.94 + strength * 0.06), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawOrbFormGhostRings(ctx, metrics, frameStrength, { spin = null } = {}) {
  const { cx, cy, outer, mid, inner, core } = metrics;
  const reveal = Math.max(0, Math.min(1, frameStrength));
  const rings = [
    { r: outer, alpha: 0.5, width: 1.15, dashShift: 0 },
    { r: mid, alpha: 0.38, width: 1, dashShift: 0.18 },
    { r: inner, alpha: 0.32, width: 0.9, dashShift: 0.34 },
  ];
  ctx.save();
  ctx.shadowColor = "rgba(94, 234, 212, 0.34)";
  ctx.shadowBlur = 16 * reveal;
  const fillGrad = ctx.createRadialGradient(cx, cy, core * 0.2, cx, cy, outer * 0.98);
  fillGrad.addColorStop(0, `rgba(236, 253, 250, ${0.14 * reveal})`);
  fillGrad.addColorStop(0.45, `rgba(94, 234, 212, ${0.08 * reveal})`);
  fillGrad.addColorStop(1, "rgba(56, 189, 184, 0)");
  ctx.fillStyle = fillGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, outer * 0.88 * (spin == null ? 0.3 + reveal * 0.7 : 0.96), 0, Math.PI * 2);
  ctx.fill();
  for (const ring of rings) {
    const ringR = ring.r * (0.92 + reveal * 0.08);
    ctx.strokeStyle = `rgba(168, 240, 232, ${ring.alpha * reveal})`;
    ctx.lineWidth = ring.width;
    const dash = [2 + ring.width, 3 + ring.width * 1.4];
    ctx.setLineDash(dash);
    if (spin == null) {
      const sweep = reveal * Math.PI * 2 * 1.02;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + sweep);
      ctx.stroke();
    } else {
      const spinAngle = spin * Math.PI * 2;
      ctx.lineDashOffset = -(spinAngle * ringR * 0.42 + ring.dashShift * ringR);
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, spinAngle - Math.PI / 2, spinAngle + Math.PI * 1.5);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = `rgba(168, 240, 232, ${0.22 * reveal})`;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(cx, cy, core * 1.08, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function createDownFlowMaterializeParticle(
  orb,
  targetRect,
  targetX,
  targetY,
  timing = {},
  materializeConfig = NANO_MATERIALIZE_DEFAULTS,
) {
  const targetWidth = Math.max(24, targetRect.width * 0.85);
  const flowDown = resolveFlowDown(orb, targetRect, materializeConfig.target.flow);
  const emitMode = materializeConfig.emit.directionMode || "cone";
  const unifiedStream = Boolean(materializeConfig.motion?.unifiedStream);
  const slotCx = targetRect.left + targetRect.width / 2;
  const slotCy = targetRect.top + targetRect.height / 2;
  let angle;
  if (flowDown && emitMode === "slot") {
    const bearing = Math.atan2(slotCy - orb.y, slotCx - orb.x);
    const spread = materializeConfig.emit.sectorSpread ?? Math.PI / 9;
    angle = bearing + (Math.random() - 0.5) * spread;
  } else if (flowDown && emitMode === "bearing") {
    const bearing = Math.atan2(targetY - orb.y, targetX - orb.x);
    const spread = materializeConfig.emit.sectorSpread ?? Math.PI / 2;
    const spreadJitter = 0.5 + Math.random() * 1.15;
    angle = bearing + (Math.random() - 0.5) * spread * spreadJitter;
  } else {
    angle = sampleEmitAngle(materializeConfig, flowDown);
  }
  const fromCenter = flowDown && materializeConfig.emit.fromCenter !== false;

  let emitX;
  let emitY;
  let cp1x;
  let cp1y;
  let cp2x;
  let cp2y;
  let pathSway = 0;
  let pathPerpX = 0;
  let pathPerpY = 0;

  if (fromCenter) {
    emitX = orb.x;
    emitY = orb.y;
    const deltaX = targetX - orb.x;
    const deltaY = targetY - orb.y;
    const pathLen = Math.hypot(deltaX, deltaY) || 1;
    const dirX = deltaX / pathLen;
    const dirY = deltaY / pathLen;
    const perpX = -dirY;
    const perpY = dirX;
    const curvature = materializeConfig.motion?.pathCurvature ?? 1;
    const messiness = materializeConfig.motion?.pathMessiness ?? 1;
    const side = unifiedStream ? (Math.random() - 0.5) * 2 : Math.random() < 0.5 ? -1 : 1;
    const chaotic = unifiedStream && (materializeConfig.motion?.streamChaos ?? 0) > 0;
    const lateralScale = unifiedStream
      ? pathLen * (0.048 + Math.random() * 0.11) + 7 + Math.random() * 20
      : pathLen * (0.09 + Math.random() * 0.18) + 14 + Math.random() * 34;
    const lateral = lateralScale * curvature * messiness;
    const hubCoreEmanate = Boolean(materializeConfig.motion?.hubEmitFromCore);
    const exitLen = pathLen * (
      hubCoreEmanate
        ? 0.09 + Math.random() * 0.07
        : unifiedStream
          ? 0.16 + Math.random() * 0.08
          : 0.2 + Math.random() * 0.12
    );
    const enterLen = pathLen * (
      hubCoreEmanate
        ? 0.2 + Math.random() * 0.11
        : unifiedStream
          ? 0.18 + Math.random() * 0.1
          : 0.22 + Math.random() * 0.14
    );
    const emitDirX = Math.cos(angle);
    const emitDirY = Math.sin(angle);
    const bearingBlend = unifiedStream
      ? 0.78 + Math.random() * 0.2
      : 0.28 + Math.random() * 0.52;
    let leaveX = emitDirX * (1 - bearingBlend) + dirX * bearingBlend;
    let leaveY = emitDirY * (1 - bearingBlend) + dirY * bearingBlend;
    const leaveLen = Math.hypot(leaveX, leaveY) || 1;
    leaveX /= leaveLen;
    leaveY /= leaveLen;
    const curlJitter = unifiedStream
      ? (chaotic ? 0.11 : 0.06) + Math.random() * (chaotic ? 0.22 : 0.1) * messiness
      : 0.12 + Math.random() * 0.22 * messiness;
    cp1x = orb.x + leaveX * exitLen + perpX * lateral * side * curlJitter;
    cp1y = orb.y + leaveY * exitLen + perpY * lateral * side * (curlJitter * 0.72);
    cp2x =
      targetX -
      dirX * enterLen +
      perpX * lateral * side * (unifiedStream ? 0.14 + Math.random() * 0.1 : 0.38 + Math.random() * 0.22);
    cp2y =
      targetY -
      dirY * enterLen +
      perpY * lateral * side * (unifiedStream ? 0.1 + Math.random() * 0.08 : 0.22 + Math.random() * 0.18);
    pathSway =
      lateral *
      side *
      (unifiedStream
        ? (chaotic ? 0.32 : 0.22) + Math.random() * (chaotic ? 0.32 : 0.14)
        : 0.52 + Math.random() * 0.28 * messiness);
    pathPerpX = perpX;
    pathPerpY = perpY;
  } else {
    const emitRadius = orb.radius * (0.28 + Math.random() * 0.92);
    emitX = orb.x + Math.cos(angle) * emitRadius;
    emitY = orb.y + Math.sin(angle) * emitRadius;
  }

  if (flowDown && !fromCenter) {
    const deltaX = targetX - emitX;
    const deltaY = Math.max(8, targetY - emitY);
    const swayX = Math.abs(deltaX) * (0.08 + Math.random() * 0.16) + 10 + Math.random() * 18;
    const t1 = 0.24 + Math.random() * 0.16;
    const t2 = 0.58 + Math.random() * 0.2;
    cp1x = emitX + deltaX * t1 + (Math.random() - 0.5) * swayX;
    cp1y = emitY + deltaY * t1;
    cp2x = emitX + deltaX * t2 + (Math.random() - 0.5) * swayX * 0.75;
    cp2y = emitY + deltaY * t2;
  } else if (!fromCenter) {
    const pathSpan = Math.hypot(targetX - emitX, targetY - emitY) || 1;
    const pathAngle = Math.atan2(targetY - emitY, targetX - emitX);
    const perpX = -Math.sin(pathAngle);
    const perpY = Math.cos(pathAngle);
    const sway = pathSpan * (0.12 + Math.random() * 0.38);
    const midX = emitX + (targetX - emitX) * (0.32 + Math.random() * 0.22);
    const midY = emitY + (targetY - emitY) * (0.28 + Math.random() * 0.2);
    cp1x = midX + perpX * sway * (Math.random() < 0.5 ? -1 : 1);
    cp1y = midY + perpY * sway * 0.85 + (Math.random() - 0.5) * sway * 0.35;
    cp2x =
      targetX +
      (Math.random() - 0.5) * targetWidth * 0.18 +
      perpX * sway * (0.15 + Math.random() * 0.25);
    cp2y = targetY + (Math.random() - 0.5) * targetWidth * 0.06;
  }

  return {
    emitX,
    emitY,
    targetX,
    targetY,
    cp1x,
    cp1y,
    cp2x,
    cp2y,
    flowDown,
    fromCenter,
    pathSway,
    pathPerpX,
    pathPerpY,
    originX: orb.x,
    originY: orb.y,
    emitAngle: angle,
    x: orb.x,
    y: orb.y,
    prevX: orb.x,
    prevY: orb.y,
    emitDelay:
      timing.emitDelay ??
      Math.random() *
        (flowDown ? materializeConfig.timing.emitDelayMax : materializeConfig.timing.emitDelayMax * 0.5),
    mergeStagger: timing.mergeStagger ?? Math.random() * 0.14,
    mergeWaveStart: timing.mergeWaveStart ?? null,
    mergeWaveEnd: timing.mergeWaveEnd ?? null,
    sequenceIndex: timing.sequenceIndex ?? -1,
    holdDriftX: 4 + Math.random() * 14,
    holdDriftY: 3 + Math.random() * 11,
    wanderAmp:
      (flowDown ? 9 + Math.random() * 20 : 6 + Math.random() * 22) *
      (materializeConfig.motion?.wanderScale ?? 1),
    wanderFreq: flowDown ? 0.85 + Math.random() * 1.65 : 1.4 + Math.random() * 2.6,
    unifiedStream,
    streamChaos: unifiedStream ? materializeConfig.motion?.streamChaos ?? 0 : 0,
    phase: Math.random() * Math.PI * 2,
    size: flowDown ? 0.5 + Math.random() * 1.15 : 0.75 + Math.random() * 2.4,
    strand: flowDown ? 28 + Math.random() * 44 : 8 + Math.random() * 22,
    tone: Math.random(),
    twinkle: flowDown ? 0.76 + Math.random() * 0.24 : 0.55 + Math.random() * 0.45,
  };
}

function createBottomBandParticle(orb, targetRect, timing = {}, materializeConfig = NANO_MATERIALIZE_DEFAULTS) {
  const margin = Math.min(16, Math.max(6, targetRect.width * 0.08));
  const targetWidth = Math.max(24, targetRect.width - margin * 2);
  const bottomBand = Math.min(14, Math.max(6, targetRect.height * 0.14));
  const targetLineY = targetRect.top + targetRect.height - 4;
  const targetX = targetRect.left + margin + Math.random() * targetWidth;
  const targetY = targetLineY - Math.random() * bottomBand;
  return createDownFlowMaterializeParticle(
    orb,
    targetRect,
    targetX,
    targetY,
    timing,
    materializeConfig,
  );
}

function createRingBandParticle(orb, targetRect, timing = {}, materializeConfig = NANO_MATERIALIZE_DEFAULTS) {
  const { x: targetX, y: targetY } = sampleHubOrbTargetPoint(targetRect);
  return createDownFlowMaterializeParticle(
    orb,
    targetRect,
    targetX,
    targetY,
    timing,
    materializeConfig,
  );
}

function createOrbFormParticle(orb, targetRect, timing = {}, materializeConfig = NANO_MATERIALIZE_DEFAULTS) {
  return createRingBandParticle(orb, targetRect, timing, materializeConfig);
}

function sampleConvergeOrigin(orb, targetRect, materializeConfig = NANO_MATERIALIZE_DEFAULTS) {
  const originMode = materializeConfig.target?.convergeOrigin;
  if (originMode === "screen-bottom" || originMode === "bottom-center") {
    const padX = 14;
    const insetBottom = Math.max(8, window.innerHeight * 0.008);
    const bottomY = window.innerHeight - insetBottom - Math.random() * 20;
    const { cx } = hubOrbMetrics(targetRect);
    const towardCore = materializeConfig.target?.convergeTarget === "core";
    if (towardCore) {
      const spread = Math.min(window.innerWidth * 0.5, targetRect.width * 1.08);
      const bandRoll = Math.random();
      const x =
        bandRoll < 0.24
          ? padX + Math.random() * Math.max(36, window.innerWidth - padX * 2)
          : cx + (Math.random() - 0.5) * spread * (bandRoll < 0.72 ? 0.82 : 1);
      return { x, y: bottomY };
    }
    const roll = Math.random();
    if (roll < 0.62) {
      const pad = padX + Math.random() * Math.max(40, window.innerWidth - padX * 2);
      return { x: pad, y: bottomY };
    }
    const spread = Math.min(window.innerWidth * 0.48, targetRect.width * 1.35);
    return {
      x: cx + (Math.random() - 0.5) * spread,
      y: bottomY,
    };
  }

  const cx = orb.x;
  const cy = orb.y;
  const angle = Math.random() * Math.PI * 2;
  const dist = orb.radius * (2.1 + Math.random() * 2.6);
  return {
    x: cx + Math.cos(angle) * dist,
    y: cy + Math.sin(angle) * dist,
  };
}

function createConvergeOrbFormParticle(orb, targetRect, timing = {}, materializeConfig = NANO_MATERIALIZE_DEFAULTS) {
  const targetPoint =
    materializeConfig.target?.convergeTarget === "core"
      ? sampleEssenceCoreTargetPoint(targetRect)
      : sampleHubOrbTargetPoint(targetRect);
  const { x: targetX, y: targetY } = targetPoint;
  const origin = sampleConvergeOrigin(orb, targetRect, materializeConfig);
  const particle = createDownFlowMaterializeParticle(
    orb,
    targetRect,
    targetX,
    targetY,
    timing,
    {
      ...materializeConfig,
      target: { ...materializeConfig.target, flow: "free" },
      emit: { ...materializeConfig.emit, fromCenter: false },
    },
  );

  particle.converge = true;
  particle.originX = origin.x;
  particle.originY = origin.y;
  particle.emitX = origin.x;
  particle.emitY = origin.y;
  particle.x = origin.x;
  particle.y = origin.y;
  particle.prevX = origin.x;
  particle.prevY = origin.y;
  particle.fromCenter = true;
  particle.flowDown = false;

  const deltaX = targetX - origin.x;
  const deltaY = targetY - origin.y;
  const pathLen = Math.hypot(deltaX, deltaY) || 1;
  const dirX = deltaX / pathLen;
  const dirY = deltaY / pathLen;
  const perpX = -dirY;
  const perpY = dirX;
  const messiness = materializeConfig.motion?.pathMessiness ?? 1;
  const curvature = materializeConfig.motion?.pathCurvature ?? 1;
  const lateral = pathLen * (0.07 + Math.random() * 0.14) * curvature * messiness;
  const side = Math.random() < 0.5 ? -1 : 1;

  particle.cp1x =
    origin.x + dirX * pathLen * (0.2 + Math.random() * 0.14) + perpX * lateral * side;
  particle.cp1y =
    origin.y + dirY * pathLen * (0.2 + Math.random() * 0.14) + perpY * lateral * side * 0.82;
  particle.cp2x =
    targetX - dirX * pathLen * (0.16 + Math.random() * 0.12) + perpX * lateral * side * 0.42;
  particle.cp2y =
    targetY - dirY * pathLen * (0.16 + Math.random() * 0.12) + perpY * lateral * side * 0.36;
  particle.pathSway = lateral * (0.38 + Math.random() * 0.32);
  particle.pathPerpX = perpX;
  particle.pathPerpY = perpY;
  particle.wanderAmp = (8 + Math.random() * 22) * (materializeConfig.motion?.wanderScale ?? 1);
  particle.formTargetX = targetX;
  particle.formTargetY = targetY;

  if (materializeConfig.target?.convergeTarget === "core") {
    tuneConvergeCoreParticlePath(particle, origin, targetRect, materializeConfig);
  }

  if (
    materializeConfig.target?.convergeOrigin === "screen-bottom" ||
    materializeConfig.target?.convergeOrigin === "bottom-center"
  ) {
    const band = (targetY - targetRect.top) / Math.max(1, targetRect.height);
    const bottomFirst = (1 - band) * 0.44;
    particle.emitDelay =
      (timing.emitDelay ?? 0) + bottomFirst + Math.random() * (materializeConfig.timing?.emitDelayMax ?? 0.2);
  }

  return particle;
}

function createFillRectParticle(orb, targetRect, timing = {}, materializeConfig = NANO_MATERIALIZE_DEFAULTS) {
  const margin = 16;
  const targetWidth = Math.max(40, targetRect.width - margin * 2);
  const targetHeight = Math.max(40, targetRect.height - margin * 2);
  const targetLineY = targetRect.top + targetRect.height - 4;
  const angle = Math.random() * Math.PI * 2;
  let emitX = orb.x;
  let emitY = orb.y;
  if (!materializeConfig.emit?.fromCenter) {
    const emitRadius = orb.radius * (0.28 + Math.random() * 0.92);
    emitX = orb.x + Math.cos(angle) * emitRadius;
    emitY = orb.y + Math.sin(angle) * emitRadius;
  }
  const targetX = targetRect.left + margin + Math.random() * targetWidth;
  const targetY = targetRect.top + margin + Math.random() * targetHeight;

  const pathSpan = Math.hypot(targetX - emitX, targetY - emitY) || 1;
  const pathAngle = Math.atan2(targetY - emitY, targetX - emitX);
  const perpX = -Math.sin(pathAngle);
  const perpY = Math.cos(pathAngle);
  const sway = pathSpan * (0.12 + Math.random() * 0.38);
  const midX = emitX + (targetX - emitX) * (0.32 + Math.random() * 0.22);
  const midY = emitY + (targetY - emitY) * (0.28 + Math.random() * 0.2);
  const cp1x = midX + perpX * sway * (Math.random() < 0.5 ? -1 : 1);
  const cp1y = midY + perpY * sway * 0.85 + (Math.random() - 0.5) * sway * 0.35;
  const cp2x =
    targetX +
    (Math.random() - 0.5) * targetWidth * 0.18 +
    perpX * sway * (0.15 + Math.random() * 0.25);
  const cp2y = targetRect.top + margin + targetHeight * (0.5 + Math.random() * 0.45);

  return {
    emitX,
    emitY,
    targetX,
    targetY,
    cp1x,
    cp1y,
    cp2x,
    cp2y,
    emitAngle: angle,
    x: orb.x,
    y: orb.y,
    prevX: orb.x,
    prevY: orb.y,
    emitDelay: timing.emitDelay ?? Math.random() * 0.08,
    mergeStagger: timing.mergeStagger ?? Math.random() * 0.14,
    mergeWaveStart: timing.mergeWaveStart ?? null,
    mergeWaveEnd: timing.mergeWaveEnd ?? null,
    sequenceIndex: timing.sequenceIndex ?? -1,
    holdDriftX: 4 + Math.random() * 14,
    holdDriftY: 3 + Math.random() * 11,
    wanderAmp: 6 + Math.random() * 22,
    wanderFreq: 1.4 + Math.random() * 2.6,
    phase: Math.random() * Math.PI * 2,
    size: 0.75 + Math.random() * 2.4,
    strand: 8 + Math.random() * 22,
    tone: Math.random(),
    twinkle: 0.55 + Math.random() * 0.45,
  };
}

function resolveMaterializeParticleFactory(distribution) {
  if (distribution === "fill") {
    return createFillRectParticle;
  }
  if (distribution === "converge-orb-form") {
    return createConvergeOrbFormParticle;
  }
  if (distribution === "ring" || distribution === "orb-form") {
    return createOrbFormParticle;
  }
  return createBottomBandParticle;
}

const HUB_ORBIT_LEFT_ANGLE = Math.PI;
/** Orbit attach on the icon top so essence streams can ease into the ring tangent. */
const HUB_ORBIT_ATTACH_ANGLE = -Math.PI / 2;
const HUB_ORBIT_SWEEP = Math.PI * 1.94;

function anchorHubEmitToNanoCore(particle, orb) {
  particle.emitX = orb.x;
  particle.emitY = orb.y;
  particle.originX = orb.x;
  particle.originY = orb.y;
  particle.x = orb.x;
  particle.y = orb.y;
  particle.prevX = orb.x;
  particle.prevY = orb.y;
  particle.fromCenter = true;
}

function hubEssenceOccludeFactor(x, y, orb) {
  const dist = Math.hypot(x - orb.x, y - orb.y);
  const maskR = orb.radius * 0.94;
  if (dist >= maskR) {
    return 1;
  }
  return smoothstep(dist / Math.max(1, maskR));
}

function patchHubStreamTravelPath(particle, orb, targetRect, config) {
  const rebuilt = createDownFlowMaterializeParticle(
    orb,
    targetRect,
    particle.targetX,
    particle.targetY,
    { emitDelay: particle.emitDelay },
    config,
  );
  particle.emitX = rebuilt.emitX;
  particle.emitY = rebuilt.emitY;
  particle.cp1x = rebuilt.cp1x;
  particle.cp1y = rebuilt.cp1y;
  particle.cp2x = rebuilt.cp2x;
  particle.cp2y = rebuilt.cp2y;
  particle.pathSway = rebuilt.pathSway;
  particle.pathPerpX = rebuilt.pathPerpX;
  particle.pathPerpY = rebuilt.pathPerpY;
  particle.emitAngle = rebuilt.emitAngle;
}

function resolveHubAttachAngle(particle, outer) {
  if (particle.hubAttachAngle != null) {
    return particle.hubAttachAngle;
  }
  const sweep = particle.hubOrbitSweep ?? HUB_ORBIT_SWEEP;
  return HUB_ORBIT_ATTACH_ANGLE + Math.random() * sweep * 0.98;
}

function tuneHubTravelApproach(particle, outer) {
  const lane = particle.hubOrbitLane ?? 1;
  const arriveR = outer * lane * 1.04;
  const cx = particle.hubCx;
  const cy = particle.hubCy;
  const attachAngle = resolveHubAttachAngle(particle, outer);
  const sweep = particle.hubOrbitSweep ?? HUB_ORBIT_SWEEP;
  const tanX = -Math.sin(attachAngle);
  const tanY = Math.cos(attachAngle);
  const tx = cx + Math.cos(attachAngle) * arriveR;
  const ty = cy + Math.sin(attachAngle) * arriveR;
  const lead = outer * (0.24 + Math.random() * 0.12);
  const arcLead = sweep * (0.06 + Math.random() * 0.1);
  const approachR = arriveR * (1.22 + Math.random() * 0.28);
  const approachAngle = attachAngle - arcLead * (0.35 + Math.random() * 0.55);

  particle.hubArriveR = arriveR;
  particle.hubAttachAngle = attachAngle;
  particle.targetX = tx;
  particle.targetY = ty;
  particle.cp2x = tx + tanX * lead;
  particle.cp2y = ty + tanY * lead;

  const emitX = particle.emitX ?? cx;
  const emitY = particle.emitY ?? cy + outer * 2.2;
  particle.cp1x = cx + Math.cos(approachAngle) * approachR;
  particle.cp1y = cy + Math.sin(approachAngle) * approachR;
  particle.pathSway *= 0.58;
}

function attachHubOrbitMetadata(particles, targetRect, orb, config) {
  const { cx, cy, outer } = hubOrbMetrics(targetRect);
  const count = particles.length;
  for (let index = 0; index < count; index += 1) {
    const particle = particles[index];
    particle.formTargetX = particle.targetX;
    particle.formTargetY = particle.targetY;
    particle.hubOrbit = true;
    particle.hubCx = cx;
    particle.hubCy = cy;
    particle.hubOuter = outer;
    particle.hubStreamBand = (Math.random() - 0.5) * outer * 0.1;
    particle.hubOrbitLane = 1.0 + (Math.random() - 0.5) * 0.12;
    particle.hubOrbitWobble = 0.2 + Math.random() * 0.32;
    const sweepSpan = HUB_ORBIT_SWEEP * (0.9 + Math.random() * 0.18);
    particle.hubOrbitSweep = sweepSpan;
    particle.hubOrbitAngleLag = (Math.random() - 0.5) * 0.35;
    particle.hubOrbitTangle = 0.55 + Math.random() * 1.85;
    particle.hubOrbitRadialGain = 0.7 + Math.random() * 0.85;
    const along = count > 1 ? index / (count - 1) : 0;
    const band = sweepSpan / Math.max(12, Math.sqrt(count));
    particle.hubAttachAngle =
      HUB_ORBIT_ATTACH_ANGLE + along * sweepSpan * 0.94 + (Math.random() - 0.5) * band;
    const baseDelay = particle.emitDelay ?? 0;
    particle.emitDelay = baseDelay + along * 0.11 + Math.random() * 0.05;
    particle.streamChaos = 0.72 + Math.random() * 0.55;
    tuneHubTravelApproach(particle, outer);
    patchHubStreamTravelPath(particle, orb, targetRect, config);
    if (config.motion?.hubEmitFromCore !== false) {
      anchorHubEmitToNanoCore(particle, orb);
    }
  }
}

function resolveHubMotionProgress(progress, particle, config) {
  if (progress < particle.emitDelay) {
    return null;
  }
  const lagScale = config.timing.hubPathLagScale ?? 0.38;
  const lag = (particle.emitDelay ?? 0) * lagScale;
  const motionProgress = Math.max(0, progress - lag);
  if (config.motion?.hubStreamSustain) {
    return motionProgress;
  }
  return Math.min(1, motionProgress);
}

function createMaterializeParticles(orb, targetRect, config) {
  const particles = [];
  const factory = resolveMaterializeParticleFactory(config.target.distribution);

  for (let index = 0; index < config.particleCount; index += 1) {
    particles.push(factory(orb, targetRect, {}, config));
  }

  if (config.motion?.hubOrbitForm) {
    attachHubOrbitMetadata(particles, targetRect, orb, config);
  }
  if (config.motion?.essenceCoreSpin) {
    attachEssenceCoreSpinMetadata(particles, targetRect);
  }

  return particles;
}

function resolveSequenceSlotTravelRaw(progress, particle, config) {
  const slotSpan = particle.mergeWaveEnd - particle.mergeWaveStart;
  if (slotSpan <= 0.0001 || progress < particle.mergeWaveStart) {
    return null;
  }

  const staggerRatio =
    (particle.emitDelay ?? 0) * (config.timing.slotEmitStagger ?? config.timing.emitDelayMax ?? 0.2);
  const stagger = staggerRatio * slotSpan;
  const windowStart = particle.mergeWaveStart + stagger;
  if (progress < windowStart) {
    return null;
  }

  const windowSpan = Math.max(0.001, slotSpan - stagger);
  return Math.min(1, (progress - windowStart) / windowSpan);
}

function createSequenceMaterializeParticles(orb, targetRects, config) {
  const particles = [];
  const count = Math.max(1, targetRects.length);
  const introRatio = config.timing.introRatio;
  const outroRatio = config.timing.outroRatio;
  const slotWidth = (1 - introRatio - outroRatio) / count;
  const perTarget = Math.max(
    config.target.particlesPerTargetMin,
    Math.min(
      config.target.particlesPerTargetMax,
      Math.floor(config.particleCount / count),
    ),
  );

  for (let sequenceIndex = 0; sequenceIndex < count; sequenceIndex += 1) {
    const targetRect = targetRects[sequenceIndex];
    const mergeWaveStart = introRatio + slotWidth * sequenceIndex;
    const mergeWaveEnd = mergeWaveStart + slotWidth * config.timing.slotFill;

    for (let index = 0; index < perTarget; index += 1) {
      particles.push(
        createBottomBandParticle(
          orb,
          targetRect,
          {
            sequenceIndex,
            mergeWaveStart,
            mergeWaveEnd,
            emitDelay: Math.random() * (config.timing.emitDelayMax ?? 0.2),
          },
          config,
        ),
      );
    }
  }

  return particles;
}

function particleProgressForSequence(progress, particle, config) {
  const introEmitEnd = config.timing.introRatio * config.timing.introEmitFactor;

  if (progress < introEmitEnd) {
    const emitSpan = introEmitEnd - particle.emitDelay;
    if (progress <= particle.emitDelay || emitSpan <= 0) {
      return { phase: "emit", t: 0 };
    }
    return { phase: "emit", t: Math.min(1, (progress - particle.emitDelay) / emitSpan) };
  }

  if (progress < particle.mergeWaveStart) {
    return { phase: "hold", t: 1 };
  }

  if (progress < particle.mergeWaveEnd) {
    const span = particle.mergeWaveEnd - particle.mergeWaveStart;
    return {
      phase: "merge",
      t: Math.min(1, (progress - particle.mergeWaveStart) / Math.max(0.001, span)),
    };
  }

  return { phase: "done", t: 1 };
}

function particleProgressForPhase(progress, particle, config) {
  const emitTravelRatio = config.timing.emitTravelRatio;
  const windowStart = particle.emitDelay;
  if (progress <= windowStart) {
    return { phase: "emit", t: 0 };
  }

  const windowSpan = 1 - windowStart;
  const raw = Math.min(1, (progress - windowStart) / Math.max(0.001, windowSpan));
  const eased = config.pathEaseFn(raw);

  if (eased < emitTravelRatio) {
    return { phase: "emit", t: eased / emitTravelRatio };
  }

  return {
    phase: "merge",
    t: (eased - emitTravelRatio) / (1 - emitTravelRatio),
  };
}

function lerpMaterializeKin(a, b, t) {
  const mix = Math.max(0, Math.min(1, t));
  return {
    x: a.x + (b.x - a.x) * mix,
    y: a.y + (b.y - a.y) * mix,
    alpha: a.alpha + (b.alpha - a.alpha) * mix,
    travelU: 1,
  };
}

function computeHubOrbitSpinAt(particle, formT, config = {}, angleOffset = 0) {
  const cx = particle.hubCx;
  const cy = particle.hubCy;
  const formX = particle.formTargetX ?? particle.targetX;
  const formY = particle.formTargetY ?? particle.targetY;
  const outer = particle.hubOuter ?? particle.hubArriveR ?? 1;
  const lane = particle.hubOrbitLane ?? 1;
  const orbitR0 = outer * lane * 1.03;
  const orbitR1 = Math.hypot(formX - cx, formY - cy);
  const band = particle.hubStreamBand ?? 0;
  const t = Math.max(0, Math.min(1, formT));
  const sweep = particle.hubOrbitSweep ?? HUB_ORBIT_SWEEP;
  const chaos = config.motion?.hubOrbitChaos ?? 0;
  const chaosHold = chaos > 0 ? 1 - smoothstep(Math.max(0, t - 0.72) / 0.28) : 0;

  let tAngle = t;
  if (chaos > 0) {
    const tangle = particle.hubOrbitTangle ?? 1;
    const angleWobble =
      Math.sin(particle.phase + t * tangle * Math.PI * 2.2) * 0.09 +
      Math.sin(particle.phase * 1.63 + t * 7.4) * 0.04;
    tAngle = clamp01(t + angleWobble * chaos * chaosHold);
  }

  const angleLag = (particle.hubOrbitAngleLag ?? 0) * (1 - t * 0.42) * (0.35 + chaos * 0.65);
  const attachAngle = particle.hubAttachAngle ?? HUB_ORBIT_ATTACH_ANGLE;
  const angle = attachAngle + tAngle * sweep + angleLag + angleOffset;
  const radialT = easeInOutCubic(Math.min(1, t / 0.9));
  let ringR = orbitR0 + (orbitR1 - orbitR0) * radialT;

  if (chaos > 0) {
    const radialGain = particle.hubOrbitRadialGain ?? 1;
    const radialRipple =
      Math.sin(particle.phase * 1.35 + t * 6.6 * radialGain) * outer * 0.056 * chaos * chaosHold +
      Math.sin(particle.phase * 0.81 + t * 12.5) * outer * 0.03 * chaos * chaosHold;
    ringR += radialRipple;
  }

  let x = cx + Math.cos(angle) * ringR;
  let y = cy + Math.sin(angle) * ringR + band * (1 - t * 0.4);

  const wobbleAmp = outer * (particle.hubOrbitWobble ?? 0.1) * (0.016 + chaos * 0.014) * (1 - t * 0.42);
  const soft =
    Math.sin(particle.phase + t * 3.6) * wobbleAmp +
    Math.sin(particle.phase * 1.47 + t * 9.1) * wobbleAmp * 0.45;
  x += soft;
  y += soft * 0.72;

  if (chaos > 0) {
    const tangentX = -Math.sin(angle);
    const tangentY = Math.cos(angle);
    const normalX = Math.cos(angle);
    const normalY = Math.sin(angle);
    const scatter =
      (Math.sin(particle.phase + t * 8.8) + Math.sin(particle.phase * 2.1 + t * 4.6) * 0.52) *
      outer *
      0.042 *
      chaos *
      chaosHold;
    const radialKick = Math.cos(particle.phase * 1.15 + t * 5.8) * outer * 0.034 * chaos * chaosHold;
    x += tangentX * scatter + normalX * radialKick;
    y += tangentY * scatter + normalY * radialKick;
  }

  const settleStart = chaos > 0 ? 0.9 : 0.84;
  let settleT = 0;
  if (t > settleStart) {
    settleT = easeInOutCubic((t - settleStart) / (1 - settleStart));
    const settleMix = settleT * (chaos > 0 ? 0.58 : 0.85);
    x = x + (formX - x) * settleMix;
    y = y + (formY - y) * settleMix;
  }
  const alpha = particle.twinkle * (0.78 + 0.22 * (1 - settleT * 0.24));
  return { x, y, alpha };
}

function resolveHubReturnOrbitWhirl(config) {
  return config.motion?.hubReturnOrbitWhirl ?? 1.15;
}

/** Continuous ring rotation while the icon slot is in the return-start phase. */
function resolveHubReturnRingSpinAngle(particle, config) {
  if (!config.hubDecomposeOrbitSpin) {
    return 0;
  }
  const localMs = config.hubDecomposeLocalMs ?? 0;
  const whirl = resolveHubReturnOrbitWhirl(config);
  const ringTurns = (localMs / 460) * whirl;
  return ringTurns * HUB_ORBIT_SWEEP + particle.phase * 0.24;
}

function resolveHubReturnOrbitSpin(particle, progress, config) {
  if (!config.hubDecomposeOrbitSpin) {
    return { formT: 0, angleOffset: 0 };
  }
  const sustain = config.timing.hubStreamSustainRatio ?? 0.62;
  const travelEnd = config.timing.hubTravelPhaseRatio ?? 0.4;
  const ringSpin = resolveHubReturnRingSpinAngle(particle, config);
  let formT = 0.9;
  if (progress >= 1) {
    const over = Math.min(sustain * 1.08, Math.max(0, progress - 1));
    const spinU = over / Math.max(0.06, sustain);
    formT = Math.max(0.76, Math.min(0.97, 0.86 + spinU * 0.1));
  } else if (progress > travelEnd) {
    const orbitSpan = Math.max(0.001, 1 - travelEnd);
    const orbitProgress = (progress - travelEnd) / orbitSpan;
    formT = Math.max(0.74, Math.min(0.96, 0.82 + orbitProgress * 0.14));
  }
  return { formT, angleOffset: ringSpin };
}

function computeHubOrbitFormKinematics(particle, progress, orb, config) {
  const travelEnd = config.timing.hubTravelPhaseRatio ?? 0.4;
  const handoffSpan = Math.max(0, config.timing.hubOrbitHandoff ?? 0);
  const hubReturn = config.motion?.hubReturnToNanoCore && particle.hubOrbit;

  if (progress >= 1) {
    if (hubReturn && config.hubDecomposeOrbitSpin) {
      const spin = resolveHubReturnOrbitSpin(particle, progress, config);
      const kin = computeHubOrbitSpinAt(particle, spin.formT, config, spin.angleOffset);
      return { ...kin, travelU: 1, hubMotionPhase: "orbit" };
    }
    const kin = computeHubOrbitSpinAt(particle, 1, config);
    if (config.motion?.hubStreamSustain) {
      return { ...kin, travelU: 1, hubMotionPhase: "orbit" };
    }
    const over = progress - 1;
    const fade = over > 0.02 ? 1 - smoothstep(over / 0.28) : 1;
    return { ...kin, alpha: kin.alpha * fade, travelU: 1, hubMotionPhase: "orbit" };
  }

  if (progress < travelEnd) {
    const travelRaw = progress / Math.max(0.001, travelEnd);
    const travelU = resolvePathTravelU(travelRaw, config);
    let kin = computeContinuousFlowKinematics(particle, orb, travelU, config, progress);
    if (
      config.motion?.hubEmitFromCore &&
      particle.fromCenter &&
      travelU < 0.22 &&
      !config.motion?.hubReturnToNanoCore
    ) {
      const launch = smoothstep(travelU / 0.22);
      kin.x = orb.x + (kin.x - orb.x) * launch;
      kin.y = orb.y + (kin.y - orb.y) * launch;
      kin.alpha *= 0.35 + launch * 0.65;
    }
    if (config.motion?.hubReturnToNanoCore && particle.fromCenter) {
      kin = applyHubReturnToNanoCoreKin(kin, particle, orb, travelU, config);
    }
    const hubChaos = particle.streamChaos ?? 0;
    let chaosGain = config.motion?.hubGentleStreams ? 0.42 : 1;
    if (config.motion?.hubReturnToNanoCore && !config.hubDecomposeOrbitSpin) {
      chaosGain = 0.34;
    }
    if (hubChaos > 0) {
      const tm = travelU;
      const tangle = particle.phase + tm * 5.2 + progress * 2.6;
      const turb = (1 - tm * 0.28) * hubChaos * 0.9 * chaosGain;
      kin.x +=
        Math.sin(tangle * 1.25) * particle.wanderAmp * 0.42 * turb +
        particle.pathPerpX * Math.sin(tangle * 0.78) * (particle.pathSway || 0) * 0.14 * turb;
      kin.y +=
        Math.cos(tangle * 1.02) * particle.wanderAmp * 0.36 * turb +
        particle.pathPerpY * Math.cos(tangle * 0.72) * (particle.pathSway || 0) * 0.12 * turb;
    }
    if (travelU > 0.5 && !config.motion?.hubReturnToNanoCore) {
      const fillet = smoothstep((travelU - 0.5) / 0.5);
      const orbitLead = computeHubOrbitSpinAt(particle, fillet * 0.42, config);
      kin.x = kin.x + (orbitLead.x - kin.x) * fillet * 0.86;
      kin.y = kin.y + (orbitLead.y - kin.y) * fillet * 0.86;
      const chaos = particle.streamChaos ?? 0;
      const damp = chaos > 0 ? 1 - fillet * 0.82 : 1 - fillet * 0.58;
      kin.x += particle.hubStreamBand * damp * 0.12;
      kin.y += particle.hubStreamBand * damp * 0.07;
    }
    return kin;
  }

  let formT = Math.min(1, (progress - travelEnd) / Math.max(0.001, 1 - travelEnd));
  let angleOffset = 0;
  if (formT < 0.14) {
    formT = easeInOutCubic(formT / 0.14) * 0.14;
  }
  if (hubReturn && config.hubDecomposeOrbitSpin) {
    const spin = resolveHubReturnOrbitSpin(particle, progress, config);
    formT = spin.formT;
    angleOffset = spin.angleOffset;
  }
  const orbitKin = computeHubOrbitSpinAt(particle, formT, config, angleOffset);

  if (handoffSpan <= 0.0001 || progress >= travelEnd + handoffSpan) {
    return { ...orbitKin, travelU: 1, hubMotionPhase: "orbit" };
  }

  const travelKin = computeContinuousFlowKinematics(
    particle,
    orb,
    1,
    config,
    progress,
  );
  const blend = smoothstep((progress - travelEnd) / Math.max(0.001, handoffSpan));
  return { ...lerpMaterializeKin(travelKin, orbitKin, blend), hubMotionPhase: "handoff", travelU: 1 };
}

function computeContinuousFlowKinematics(particle, orb, travelU, config, globalProgress) {
  const uniformPath = Boolean(config.motion?.uniformPath);
  const fadeTailStart = config.timing?.travelFadeOutStart ?? 0.9;
  const fadeTailSpan = Math.max(0.06, 1 - fadeTailStart);
  const fadeTail =
    travelU > fadeTailStart ? 1 - (travelU - fadeTailStart) / fadeTailSpan : 1;
  const fadeInSpan = Math.max(0.08, config.timing?.travelFadeIn ?? 0.16);
  const alphaReveal = smoothstep(Math.min(1, (travelU - 0.004) / fadeInSpan));

  if (particle.fromCenter) {
    const tm = uniformPath ? travelU : smoothstep(travelU);
    const point = cubicBezierPoint(
      tm,
      particle.originX,
      particle.originY,
      particle.cp1x,
      particle.cp1y,
      particle.cp2x,
      particle.cp2y,
      particle.targetX,
      particle.targetY,
    );
    const decay = (1 - tm) ** 1.55;
    const curl = (particle.pathSway || 0) * decay;
    const chaos = particle.streamChaos ?? 0;
    const streamDamp = particle.unifiedStream
      ? chaos > 0
        ? 0.58
        : 0.32
      : chaos > 0
        ? 0.62
        : 1;
    const chaosBoost = chaos > 0 ? (0.55 + tm * 0.85) * (particle.hubOrbit ? 1.28 : 1) : 0;
    const wave = particle.phase + tm * Math.PI * 2.1 + globalProgress * 1.4;
    const coreChaos = particle.coreChaos ?? 0;
    const travelChurn = coreChaos > 0 ? 1 - smoothstep(Math.max(0, (tm - 0.62) / 0.38)) : 0;
    const approachChurn = coreChaos > 0 ? smoothstep(Math.max(0, (tm - 0.28) / 0.6)) : 0;
    let wobbleDecay =
      decay * (1 - approachChurn * 0.45) + approachChurn * (0.42 + coreChaos * 0.24);
    const wobbleGain = 1 + coreChaos * (travelChurn * 0.95 + approachChurn * 0.55);
    let wobbleX =
      (Math.sin(wave) + Math.sin(wave * 1.65 + particle.wanderFreq) * 0.35) *
      particle.wanderAmp *
      0.28 *
      wobbleDecay *
      streamDamp *
      wobbleGain;
    let wobbleY =
      (Math.cos(wave * 0.88) + Math.sin(wave * 1.35) * 0.28) *
      particle.wanderAmp *
      0.16 *
      wobbleDecay *
      streamDamp *
      wobbleGain;
    if (chaos > 0) {
      const tangle = particle.phase + tm * 5.4 + globalProgress * 2.4;
      const approachDamp =
        travelU > 0.86 ? 1 - smoothstep((travelU - 0.86) / Math.max(0.001, 1 - 0.86)) : 1;
      const travelBoost =
        coreChaos > 0 ? 0.72 + (1 - tm) * 0.48 : particle.hubOrbit ? 0.86 + (1 - tm) * 0.42 : 1;
      const turbulence = (1 - decay * 0.28) * chaos * chaosBoost * approachDamp * travelBoost;
      wobbleX +=
        Math.sin(tangle * 1.25) * particle.wanderAmp * 0.34 * turbulence +
        particle.pathPerpX * Math.sin(tangle * 0.82) * particle.pathSway * 0.07 * turbulence;
      wobbleY +=
        Math.cos(tangle * 0.92) * particle.wanderAmp * 0.28 * turbulence +
        particle.pathPerpY * Math.cos(tangle * 0.72) * particle.pathSway * 0.05 * turbulence;
    }
    const curlGain = coreChaos > 0 ? 0.14 + coreChaos * 0.12 : 0.05;
    let x = point.x + wobbleX + particle.pathPerpX * Math.sin(wave * 0.65) * curl * curlGain;
    let y = point.y + wobbleY + particle.pathPerpY * Math.sin(wave * 0.65) * curl * (curlGain * 0.82);
    if (particle.convergeToCenter && particle.hubCx != null && !config.motion?.hubReturnToNanoCore) {
      if (particle.coreChaos) {
        const travel = applyEssenceCoreTravelChaos(particle, tm, globalProgress, x, y);
        x = travel.x;
        y = travel.y;
        const chaotic = applyEssenceCoreApproachChaos(particle, tm, globalProgress, x, y);
        x = chaotic.x;
        y = chaotic.y;
      }
      const pull = smoothstep(Math.max(0, (tm - 0.58) / 0.42)) ** 1.38;
      const pullStrength = 0.72 + smoothstep(Math.max(0, (tm - 0.86) / 0.14)) * 0.22;
      x = x + (particle.hubCx - x) * pull * pullStrength;
      y = y + (particle.hubCy - y) * pull * pullStrength;
    }
    let alpha = alphaReveal * fadeTail * particle.twinkle;
    if (config.motion?.hubReturnToNanoCore) {
      const homeReveal = smoothstep(Math.min(1, (1 - tm) / 0.24));
      alpha = Math.max(alpha, homeReveal * particle.twinkle);
    }
    let kin = { x, y, alpha, travelU };
    kin = applyHubReturnToNanoCoreKin(kin, particle, orb, travelU, config);
    return kin;
  }

  const split = config.timing.emitTravelRatio;
  let x;
  let y;

  if (travelU < split) {
    const te = pathSegmentU(travelU, 0, split, uniformPath);
    const spiral =
      Math.sin(te * Math.PI * 1.65 + particle.phase) *
      orb.radius *
      config.emit.spiralScaleDown *
      (1 - te) ** 1.5;
    const perpX = -Math.sin(particle.emitAngle);
    const perpY = Math.cos(particle.emitAngle);
    x = orb.x + (particle.emitX - orb.x) * te + perpX * spiral * 0.55;
    y = orb.y + (particle.emitY - orb.y) * te + perpY * spiral * 0.3;
    y = Math.min(Math.max(y, orb.y - orb.radius * 0.12), particle.targetY + 12);
  } else {
    const tm = pathSegmentU(travelU, split, 1, uniformPath);
    const point = cubicBezierPoint(
      tm,
      particle.emitX,
      particle.emitY,
      particle.cp1x,
      particle.cp1y,
      particle.cp2x,
      particle.cp2y,
      particle.targetX,
      particle.targetY,
    );
    const decay = (1 - tm) ** 1.85;
    const wobbleX =
      Math.sin(particle.phase + tm * particle.wanderFreq * Math.PI * 1.2 + globalProgress * 1.8) *
      particle.wanderAmp *
      0.42 *
      decay;
    y =
      point.y +
      Math.abs(Math.sin(particle.phase * 0.91 + tm * Math.PI)) * particle.wanderAmp * 0.06 * decay;
    x = point.x + wobbleX;
  }

  const alpha = alphaReveal * fadeTail * particle.twinkle;
  return { x, y, alpha, travelU };
}

function applyMotionFollow(
  particle,
  targetX,
  targetY,
  follow,
  fallbackX,
  fallbackY,
  { travelU, followSettleFrom } = {},
) {
  let effectiveFollow = follow;
  if (
    travelU !== undefined &&
    followSettleFrom !== undefined &&
    followSettleFrom < 1 &&
    travelU >= followSettleFrom
  ) {
    const settle = smoothstep((travelU - followSettleFrom) / Math.max(0.001, 1 - followSettleFrom));
    effectiveFollow = follow + (1 - follow) * settle;
  }
  if (effectiveFollow <= 0) {
    particle.x = targetX;
    particle.y = targetY;
    return;
  }
  if (effectiveFollow >= 0.999) {
    particle.lerpX = targetX;
    particle.lerpY = targetY;
    particle.x = targetX;
    particle.y = targetY;
    return;
  }
  if (particle.lerpX === undefined) {
    particle.lerpX = fallbackX;
    particle.lerpY = fallbackY;
  }
  particle.lerpX += (targetX - particle.lerpX) * effectiveFollow;
  particle.lerpY += (targetY - particle.lerpY) * effectiveFollow;
  particle.x = particle.lerpX;
  particle.y = particle.lerpY;
}

function computeSingleParticleKinematics(particle, progress, orb, config) {
  const originX = particle.originX ?? orb.x;
  const originY = particle.originY ?? orb.y;
  if (config.motion?.hubOrbitForm && particle.hubOrbit) {
    const hubProgress = resolveHubMotionProgress(progress, particle, config);
    if (hubProgress === null) {
      return { x: originX, y: originY, alpha: 0, travelU: 0 };
    }
    return computeHubOrbitFormKinematics(particle, hubProgress, orb, config);
  }

  if (progress <= particle.emitDelay) {
    return { x: originX, y: originY, alpha: 0, travelU: 0 };
  }

  const raw = Math.min(1, (progress - particle.emitDelay) / Math.max(0.001, 1 - particle.emitDelay));
  const travelU = resolvePathTravelU(raw, config);

  if (config.motion.continuousFlow && (particle.flowDown || particle.converge)) {
    return computeContinuousFlowKinematics(particle, orb, travelU, config, progress);
  }

  const emitTravelRatio = config.timing.emitTravelRatio;
  if (travelU < emitTravelRatio) {
    const te = smoothstep(travelU / emitTravelRatio);
    const spiralScale = particle.flowDown ? config.emit.spiralScaleDown : config.emit.spiralScale;
    const spiral =
      Math.sin(te * Math.PI * 2.4 + particle.phase) * orb.radius * spiralScale * (1 - te) ** 1.35;
    const perpX = -Math.sin(particle.emitAngle);
    const perpY = Math.cos(particle.emitAngle);
    let x = orb.x + (particle.emitX - orb.x) * te + perpX * spiral;
    let y = orb.y + (particle.emitY - orb.y) * te + perpY * spiral;
    if (particle.flowDown) {
      y = Math.max(y, orb.y - orb.radius * 0.05);
    }
    return { x, y, alpha: smoothstep(te) * particle.twinkle, travelU };
  }

  const mergeT = smoothstep((travelU - emitTravelRatio) / (1 - emitTravelRatio));
  const merged = mergeParticlePosition(particle, mergeT, progress, config);
  const fadeIn = smoothstep(Math.min(1, mergeT / 0.12));
  const fadeOut = mergeT > 0.88 ? 1 - (mergeT - 0.88) / 0.12 : 1;
  return {
    x: merged.x,
    y: merged.y,
    alpha: fadeIn * fadeOut * particle.twinkle,
    travelU,
  };
}

function mergeParticlePosition(particle, mergeT, globalProgress, config) {
  const pathT = smoothstep(mergeT);
  const point = cubicBezierPoint(
    pathT,
    particle.emitX,
    particle.emitY,
    particle.cp1x,
    particle.cp1y,
    particle.cp2x,
    particle.cp2y,
    particle.targetX,
    particle.targetY,
  );

  const decay = (1 - pathT) ** 1.65;
  const wobble =
    Math.sin(particle.phase + pathT * particle.wanderFreq * Math.PI * 2 + globalProgress * 3.2) *
    particle.wanderAmp *
    decay;

  const driftY = particle.flowDown
    ? Math.abs(Math.sin(particle.phase + pathT * particle.wanderFreq * Math.PI)) *
      particle.wanderAmp *
      0.18 *
      decay
    : Math.cos(particle.phase * 1.17 + pathT * particle.wanderFreq * Math.PI) *
      particle.wanderAmp *
      0.55 *
      decay;

  return {
    x: point.x + wobble * (particle.flowDown ? 0.55 : 0.72),
    y: point.y + driftY,
  };
}

function drawMaterializeGhost(ctx, targetRect, mergeProgress, ghostStyle, options = {}) {
  if (!ghostStyle || ghostStyle === "none") {
    return;
  }
  const ghostProgress = Math.max(0, (mergeProgress - 0.5) / 0.5);
  const ghostFade = mergeProgress > 0.72 ? 1 - easeInOutCubic((mergeProgress - 0.72) / 0.28) : 1;
  if (mergeProgress <= 0.5 || ghostFade <= 0.02) {
    return;
  }

  const frameStrength = easeInOutCubic(ghostProgress) * ghostFade;

  if (ghostStyle === "orb" || ghostStyle === "ring") {
    drawOrbFormGhostRings(ctx, hubOrbMetrics(targetRect), frameStrength, options);
    return;
  }

  if (ghostStyle === "panel") {
    const ghostRadius = Math.min(22, targetRect.width * 0.022, targetRect.height * 0.04);
    ctx.save();
    ctx.shadowColor = "rgba(94, 234, 212, 0.32)";
    ctx.shadowBlur = 22 * frameStrength;
    ctx.strokeStyle = `rgba(168, 240, 232, ${0.38 * frameStrength})`;
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, targetRect.left, targetRect.top, targetRect.width, targetRect.height, ghostRadius);
    ctx.stroke();
    ctx.fillStyle = `rgba(8, 18, 30, ${0.12 * frameStrength})`;
    roundRectPath(ctx, targetRect.left, targetRect.top, targetRect.width, targetRect.height, ghostRadius);
    ctx.fill();
    ctx.strokeStyle = `rgba(94, 234, 212, ${0.14 * frameStrength})`;
    ctx.lineWidth = 0.8;
    roundRectPath(
      ctx,
      targetRect.left + 1,
      targetRect.top + 1,
      targetRect.width - 2,
      targetRect.height - 2,
      Math.max(4, ghostRadius - 1),
    );
    ctx.stroke();
    ctx.restore();
    return;
  }

  const insetX = targetRect.width * 0.12;
  const lineY = targetRect.top + targetRect.height - 2;
  const grad = ctx.createLinearGradient(
    targetRect.left + insetX,
    lineY,
    targetRect.left + targetRect.width - insetX,
    lineY,
  );
  grad.addColorStop(0, "rgba(168, 240, 232, 0)");
  grad.addColorStop(0.5, `rgba(168, 240, 232, ${0.5 * frameStrength})`);
  grad.addColorStop(1, "rgba(168, 240, 232, 0)");
  ctx.save();
  ctx.shadowColor = "rgba(94, 234, 212, 0.28)";
  ctx.shadowBlur = 12 * frameStrength;
  ctx.strokeStyle = grad;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(targetRect.left + insetX, lineY);
  ctx.lineTo(targetRect.left + targetRect.width - insetX, lineY);
  ctx.stroke();
  ctx.restore();
}

function drawMaterializeFrame(
  ctx,
  width,
  height,
  particles,
  progress,
  orb,
  targetRect,
  config,
  layer = {},
) {
  const clearCanvas = layer.clearCanvas !== false;
  const drawOrbEffects = layer.drawOrbEffects !== false;

  if (clearCanvas) {
    ctx.clearRect(0, 0, width, height);
  }

  if (!drawOrbEffects) {
    // Particle / ghost layer only (batch compose).
  } else if (!config.suppressOrbBurst) {
    drawOrbBurst(ctx, width, height, progress, orb, config.timing.orbBurstRatio);
  } else if (
    config.motion?.viewPanelTether &&
    !config.motion?.hubOrbitForm &&
    config.motion?.hubEssenceTether !== false
  ) {
    const burstRatio = config.timing.orbBurstRatio ?? 0.24;
    const introProgress = Math.min(1, progress / Math.max(0.001, burstRatio * 1.35));
    let tetherStrength = easeOutCubic(introProgress) * 0.52;
    if (progress > 0.2) {
      tetherStrength = Math.max(0.38, tetherStrength - smoothstep((progress - 0.2) / 0.65) * 0.08);
    }
    drawOrbBurst(ctx, width, height, 1, orb, 1, { sustainStrength: tetherStrength });
  } else if (config.motion?.hubOrbitForm && config.motion?.hubEssenceTether !== false) {
    if (config.motion?.hubComposeSustain) {
      drawHubComposeOrbTether(ctx, width, height, orb);
    } else {
      const burstRatio = config.timing.orbBurstRatio ?? 0.24;
      const introProgress = Math.min(1, progress / Math.max(0.001, burstRatio * 1.35));
      let burstScale = 1;
      if (progress > 0.86) {
        burstScale = 1 - smoothstep((progress - 0.86) / 0.14) * 0.9;
      }
      if (burstScale > 0.035) {
        ctx.save();
        ctx.globalAlpha = burstScale;
        drawOrbBurst(ctx, width, height, introProgress, orb, 1);
        ctx.restore();
      }
    }
  }

  const streamAlphaScale = config.frameAlphaScale ?? 1;

  const travelEnd = config.timing.hubTravelPhaseRatio ?? 0.48;

  const skipGhost = layer.skipGhost === true;

  for (const particle of particles) {
    if (progress < (particle.emitDelay ?? 0) - 0.015) {
      continue;
    }
    const kin = computeSingleParticleKinematics(particle, progress, orb, config);
    const originX = particle.originX ?? orb.x;
    const originY = particle.originY ?? orb.y;
    let follow = config.motion.follow;
    if (config.motion?.hubOrbitForm && particle.hubOrbit) {
      const hubProgress = resolveHubMotionProgress(progress, particle, config);
      if (hubProgress !== null && hubProgress >= travelEnd) {
        const orbitFollow = config.motion.hubOrbitFollow ?? 0.38;
        follow = orbitFollow;
      } else if (
        hubProgress !== null &&
        hubProgress >= travelEnd * 0.82
      ) {
        const handoffT = (hubProgress - travelEnd * 0.82) / Math.max(0.001, travelEnd * 0.18);
        follow = follow + (1 - follow) * smoothstep(handoffT);
      }
      const phase = kin.hubMotionPhase;
      if (phase && phase !== particle.hubMotionPhase) {
        particle.hubMotionPhase = phase;
        if (
          phase === "orbit" &&
          !config.visual?.hubContinuousStream &&
          particle.trail?.length > 6
        ) {
          particle.trail = particle.trail.slice(-6);
        }
      }
    }
    applyMotionFollow(particle, kin.x, kin.y, follow, originX, originY, {
      travelU: kin.travelU,
      followSettleFrom: config.motion.followSettleFrom,
    });
    if (kin.alpha <= 0.02) {
      if (
        !config.visual?.hubContinuousStream &&
        !(config.motion.holdTrailOnFade && (kin.travelU ?? 0) > 0.72)
      ) {
        particle.trail = [];
      }
    } else {
      const visBoost =
        config.visual?.hubStreamVisibility ?? (config.motion?.hubGentleStreams ? HUB_STREAM_VISIBILITY_BOOST : 1);
      let drawAlpha = kin.alpha * streamAlphaScale * visBoost;
      if (config.motion?.hubOrbitForm && particle.hubOrbit) {
        drawAlpha *= hubEssenceOccludeFactor(particle.x, particle.y, orb);
        const trail = particle.trail;
        if (trail?.length) {
          const tail = trail[0];
          drawAlpha *= hubEssenceOccludeFactor(tail.x, tail.y, orb);
        }
      }
      if (drawAlpha > 0.02) {
        drawParticleStrand(ctx, particle, drawAlpha, config.visual);
      }
    }
  }

  const ghostStyle = config.ghost.style;
  const emitTravelRatio = config.timing.emitTravelRatio;
  const ghostMergeProgress =
    ghostStyle === "panel"
      ? progress
      : ghostStyle === "ring" || ghostStyle === "orb"
        ? Math.max(
            0,
            (progress - emitTravelRatio * (config.timing.ghostLineStart ?? 0.4) * 0.85) /
              (1 - emitTravelRatio * (config.timing.ghostLineStart ?? 0.4) * 0.85),
          )
        : Math.max(
            0,
            (progress - emitTravelRatio * config.timing.ghostLineStart) /
              (1 - emitTravelRatio * config.timing.ghostLineStart),
          );
  const ghostOptions =
    config.motion?.hubOrbitForm && (ghostStyle === "ring" || ghostStyle === "orb")
      ? { spin: progress }
      : {};
  if (!skipGhost) {
    const ghostStrength =
      ghostOptions.spin != null ? Math.min(1, 0.42 + ghostMergeProgress * 0.58) : ghostMergeProgress;
    drawMaterializeGhost(ctx, targetRect, ghostStrength, ghostStyle, ghostOptions);
  }

  const launchIcon = config.launchIconRect;
  if (launchIcon && launchIcon.width > 2 && launchIcon.height > 2) {
    const iconLead = Math.min(1, progress / 0.5);
    const iconFade =
      progress < 0.42 ? 1 : 1 - easeInOutCubic(Math.min(1, (progress - 0.42) / 0.2));
    if (iconLead > 0.02 && iconFade > 0.03) {
      drawOrbFormGhostRings(ctx, hubOrbMetrics(launchIcon), easeOutCubic(iconLead) * iconFade, {
        spin: progress * 2.4,
      });
    }
  }
}

function drawOrbBurst(
  ctx,
  width,
  height,
  progress,
  orb,
  introRatio = MATERIALIZE_EMIT_END,
  options = {},
) {
  let burstStrength;
  if (typeof options.sustainStrength === "number") {
    burstStrength = options.sustainStrength;
  } else if (progress < introRatio) {
    burstStrength = easeOutCubic(progress / introRatio);
  } else {
    burstStrength = 1 - (progress - introRatio) * 0.6;
  }
  const orbPulse = 0.38 + burstStrength * 0.28;

  const coreGlow = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.radius * 0.35);
  coreGlow.addColorStop(0, `rgba(184, 245, 240, ${0.45 * orbPulse})`);
  coreGlow.addColorStop(0.55, `rgba(94, 234, 212, ${0.2 * orbPulse})`);
  coreGlow.addColorStop(1, "rgba(94, 234, 212, 0)");
  ctx.fillStyle = coreGlow;
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, orb.radius * 0.4, 0, Math.PI * 2);
  ctx.fill();

  const orbGlow = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.radius * 1.45);
  orbGlow.addColorStop(0, `rgba(94, 234, 212, ${0.24 * orbPulse})`);
  orbGlow.addColorStop(0.45, `rgba(56, 189, 184, ${0.11 * orbPulse})`);
  orbGlow.addColorStop(1, "rgba(56, 189, 184, 0)");
  ctx.fillStyle = orbGlow;
  ctx.fillRect(0, 0, width, height);
}

function drawSequenceMaterializeFrame(ctx, width, height, particles, progress, orb, targetRects, config) {
  ctx.clearRect(0, 0, width, height);
  drawOrbBurst(ctx, width, height, progress, orb, config.timing.introRatio);

  if (config.motion.continuousFlow) {
    const follow = config.motion.follow;
    const introRatio = config.timing.introRatio;

    for (const particle of particles) {
      if (progress < introRatio) {
        continue;
      }
      const raw = resolveSequenceSlotTravelRaw(progress, particle, config);
      if (raw === null) {
        continue;
      }
      const travelU = resolvePathTravelU(raw, config);
      const kin = computeContinuousFlowKinematics(particle, orb, travelU, config, progress);
      const originX = particle.originX ?? orb.x;
      const originY = particle.originY ?? orb.y;
      applyMotionFollow(particle, kin.x, kin.y, follow, originX, originY);
      if (kin.alpha <= 0.02) {
        particle.trail = [];
      } else {
        drawParticleStrand(ctx, particle, kin.alpha, config.visual);
      }
    }

    for (let index = 0; index < targetRects.length; index += 1) {
      const targetRect = targetRects[index];
      const outroRatio = config.timing.outroRatio;
      const slotWidth = (1 - introRatio - outroRatio) / targetRects.length;
      const mergeWaveStart = introRatio + slotWidth * index;
      const mergeWaveEnd = mergeWaveStart + slotWidth * config.timing.slotFill;
      if (progress < mergeWaveStart || progress > mergeWaveEnd + slotWidth * 0.08) {
        continue;
      }
      const localMerge = Math.min(
        1,
        Math.max(0, (progress - mergeWaveStart) / Math.max(0.001, mergeWaveEnd - mergeWaveStart)),
      );
      drawMaterializeGhost(ctx, targetRect, localMerge, config.ghost.style);
      if (!config.ghost.showTileOutline) {
        continue;
      }
      const tileRadius = Math.min(targetRect.width, targetRect.height) * 0.42;
      const outlineStrength =
        easeInOutCubic(localMerge) * (localMerge < 0.92 ? 1 : 1 - (localMerge - 0.92) / 0.08);
      if (outlineStrength > 0.04) {
        ctx.save();
        ctx.strokeStyle = `rgba(168, 240, 232, ${0.24 * outlineStrength})`;
        ctx.lineWidth = 1;
        roundRectPath(
          ctx,
          targetRect.left,
          targetRect.top,
          targetRect.width,
          targetRect.height,
          tileRadius,
        );
        ctx.stroke();
        ctx.restore();
      }
    }
    return;
  }

  for (const particle of particles) {
    const state = particleProgressForSequence(progress, particle, config);

    if (state.phase === "emit") {
      const travel = easeOutCubic(state.t);
      const spiral =
        Math.sin(travel * Math.PI * 2.4 + particle.phase) * orb.radius * 0.26 * (1 - travel) ** 1.1;
      const perpX = -Math.sin(particle.emitAngle);
      const perpY = Math.cos(particle.emitAngle);
      particle.x = orb.x + (particle.emitX - orb.x) * travel + perpX * spiral;
      particle.y = orb.y + (particle.emitY - orb.y) * travel + perpY * spiral;
      const alpha = easeOutQuart(state.t) * particle.twinkle;
      if (alpha > 0.02) {
        drawParticleStrand(ctx, particle, alpha, config.visual);
      }
      continue;
    }

    if (state.phase === "hold") {
      const holdWave = progress / Math.max(0.001, config.timing.introRatio);
      particle.x =
        particle.emitX +
        Math.sin(particle.phase + holdWave * 9.5) * particle.holdDriftX +
        Math.cos(particle.phase * 0.83 + holdWave * 6.2) * particle.holdDriftX * 0.35;
      particle.y =
        particle.emitY +
        Math.cos(particle.phase * 1.21 + holdWave * 7.8) * particle.holdDriftY +
        Math.sin(particle.phase * 0.67 + holdWave * 5.4) * particle.holdDriftY * 0.4;
      const alpha = 0.82 * particle.twinkle;
      drawParticleStrand(ctx, particle, alpha, config.visual);
      continue;
    }

    if (state.phase === "done") {
      continue;
    }

    const merged = mergeParticlePosition(particle, state.t, progress, config);
    particle.x = merged.x;
    particle.y = merged.y;

    const fadeIn = Math.min(1, state.t / 0.1);
    const fadeOut = state.t > 0.84 ? 1 - (state.t - 0.84) / 0.16 : 1;
    const alpha = fadeIn * fadeOut * particle.twinkle;
    if (alpha > 0.02) {
      drawParticleStrand(ctx, particle, alpha, config.visual);
    }
  }

  for (let index = 0; index < targetRects.length; index += 1) {
    const targetRect = targetRects[index];
    const introRatio = config.timing.introRatio;
    const outroRatio = config.timing.outroRatio;
    const slotWidth = (1 - introRatio - outroRatio) / targetRects.length;
    const mergeWaveStart = introRatio + slotWidth * index;
    const mergeWaveEnd = mergeWaveStart + slotWidth * config.timing.slotFill;
    if (progress < mergeWaveStart || progress > mergeWaveEnd + slotWidth * 0.08) {
      continue;
    }
    const localMerge = Math.min(
      1,
      Math.max(0, (progress - mergeWaveStart) / Math.max(0.001, mergeWaveEnd - mergeWaveStart)),
    );
    drawMaterializeGhost(ctx, targetRect, localMerge, config.ghost.style);
    if (!config.ghost.showTileOutline) {
      continue;
    }
    const tileRadius = Math.min(16, targetRect.width * 0.14, targetRect.height * 0.12);
    const outlineStrength = easeInOutCubic(localMerge) * (localMerge < 0.92 ? 1 : 1 - (localMerge - 0.92) / 0.08);
    if (outlineStrength > 0.04) {
      ctx.save();
      ctx.strokeStyle = `rgba(168, 240, 232, ${0.22 * outlineStrength})`;
      ctx.lineWidth = 1;
      roundRectPath(ctx, targetRect.left, targetRect.top, targetRect.width, targetRect.height, tileRadius);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function resizeMaterializeCanvas(canvas, { resetBuffer = true } = {}) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const bufferWidth = Math.floor(width * dpr);
  const bufferHeight = Math.floor(height * dpr);
  const canReuseBuffer =
    !resetBuffer && canvas.width === bufferWidth && canvas.height === bufferHeight;
  if (!canReuseBuffer) {
    canvas.width = bufferWidth;
    canvas.height = bufferHeight;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  return { ctx, width, height };
}

function fadeOutMaterializeCanvas(canvas, { mode = "default" } = {}) {
  return new Promise((resolve) => {
    canvas.classList.remove("nano-materialize-canvas--essence-settle");
    if (mode === "essence-settle") {
      canvas.classList.add("nano-materialize-canvas--essence-settle");
    }
    canvas.classList.add("nano-materialize-canvas--fade-out");
    const onEnd = (event) => {
      if (event.propertyName !== "opacity") {
        return;
      }
      canvas.removeEventListener("transitionend", onEnd);
      resolve();
    };
    canvas.addEventListener("transitionend", onEnd);
    const fallbackMs = mode === "essence-settle" ? 760 : 420;
    window.setTimeout(resolve, fallbackMs);
  });
}

function extractMaterializeCallbacks(options = {}) {
  return {
    onHandoff: typeof options.onHandoff === "function" ? options.onHandoff : null,
    onIntroComplete: typeof options.onIntroComplete === "function" ? options.onIntroComplete : null,
    onSectionHandoff: typeof options.onSectionHandoff === "function" ? options.onSectionHandoff : null,
    onSectionUnveil:
      typeof options.onSectionUnveil === "function" ? options.onSectionUnveil : null,
    onSectionDissolve:
      typeof options.onSectionDissolve === "function" ? options.onSectionDissolve : null,
    onSectionCollapse:
      typeof options.onSectionCollapse === "function" ? options.onSectionCollapse : null,
    onReverseHandoff:
      typeof options.onReverseHandoff === "function" ? options.onReverseHandoff : null,
  };
}

async function runMaterializeAnimation({
  durationMs,
  drawFrame,
  handoffProgress = 0.7,
  onHandoff,
  onIntroComplete,
  introProgress = null,
  onSectionHandoff,
  sectionCount = 0,
  sequenceTiming = null,
  retainCanvas = false,
  chainCompose = false,
  manageEssencePresent = true,
  collapseAmbientParticles = true,
  releaseAmbientParticles = true,
}) {
  const canvas = document.getElementById("nano-materialize-canvas");
  if (manageEssencePresent) {
    setEssenceNanoPresent(true);
  }
  if (!canvas || prefersReducedNanoMotion()) {
    if (sectionCount > 0 && onSectionHandoff) {
      for (let index = 0; index < sectionCount; index += 1) {
        onSectionHandoff(index);
      }
    }
    onIntroComplete?.();
    onHandoff?.();
    return;
  }

  if (
    collapseAmbientParticles &&
    !chainCompose &&
    typeof collapseEssenceAmbientParticles === "function"
  ) {
    await collapseEssenceAmbientParticles();
  }

  const { ctx, width, height } = resizeMaterializeCanvas(canvas, { resetBuffer: !chainCompose });
  if (!ctx) {
    onIntroComplete?.();
    onHandoff?.();
    return;
  }

  canvas.hidden = false;
  canvas.classList.remove("nano-materialize-canvas--fade-out");
  document.body.classList.add("nano-materialize-active");
  if (typeof updateEssenceState === "function") {
    updateEssenceState();
  }

  const start = performance.now();
  let handoffFired = false;
  let introFired = introProgress === null;
  const sectionHandoffs = new Set();

  return new Promise((resolve) => {
    const finish = async () => {
      if (retainCanvas) {
        resolve();
        return;
      }
      await fadeOutMaterializeCanvas(canvas);
      canvas.hidden = true;
      canvas.classList.remove("nano-materialize-canvas--fade-out");
      document.body.classList.remove("nano-materialize-active");
      if (typeof updateEssenceState === "function") {
        updateEssenceState({
          essenceAmbientRelease: releaseAmbientParticles,
          essenceAmbientReleaseDelay: releaseAmbientParticles ? 120 : 0,
        });
      }
      ctx.clearRect(0, 0, width, height);
      resolve();
    };

    const step = (now) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      drawFrame(ctx, width, height, progress);

      if (!introFired && introProgress !== null && progress >= introProgress) {
        introFired = true;
        onIntroComplete?.();
      }

      if (onSectionHandoff && sectionCount > 0 && sequenceTiming) {
        const slotWidth =
          (1 - sequenceTiming.introRatio - sequenceTiming.outroRatio) / sectionCount;
        for (let index = 0; index < sectionCount; index += 1) {
          if (sectionHandoffs.has(index)) {
            continue;
          }
          const mergeWaveStart = sequenceTiming.introRatio + slotWidth * index;
          const mergeWaveEnd = mergeWaveStart + slotWidth * sequenceTiming.slotFill;
          const localMerge =
            (progress - mergeWaveStart) / Math.max(0.001, mergeWaveEnd - mergeWaveStart);
          if (localMerge >= sequenceTiming.sectionHandoff) {
            sectionHandoffs.add(index);
            onSectionHandoff(index);
          }
        }
      }

      if (!handoffFired && progress >= handoffProgress) {
        handoffFired = true;
        onHandoff?.();
      }

      if (progress < 1) {
        requestAnimationFrame(step);
        return;
      }

      void finish();
    };

    requestAnimationFrame(step);
  });
}

function playNanoMaterialize(orb, targets, options = {}) {
  const config = resolveNanoMaterializeConfig(options);
  const callbacks = extractMaterializeCallbacks(options);
  const rects = normalizeMaterializeTargets(targets);

  if (rects.length === 0) {
    callbacks.onIntroComplete?.();
    callbacks.onHandoff?.();
    return Promise.resolve();
  }

  const isSequence = config.mode === "sequence" || rects.length > 1;

  if (isSequence) {
    const particles = createSequenceMaterializeParticles(orb, rects, config);
    const durationMs = resolveMaterializeSequenceDuration(config, rects.length);

    return runMaterializeAnimation({
      durationMs,
      handoffProgress: config.handoffProgress,
      onHandoff: callbacks.onHandoff,
      onIntroComplete: callbacks.onIntroComplete,
      introProgress: config.timing.introRatio,
      onSectionHandoff: callbacks.onSectionHandoff,
      sectionCount: rects.length,
      sequenceTiming: config.timing,
      drawFrame: (ctx, width, height, progress) => {
        drawSequenceMaterializeFrame(ctx, width, height, particles, progress, orb, rects, config);
      },
    });
  }

  const targetRect = rects[0];
  const particles = createMaterializeParticles(orb, targetRect, config);

  return runMaterializeAnimation({
    durationMs: config.durationMs,
    handoffProgress: config.handoffProgress,
    onHandoff: callbacks.onHandoff,
    drawFrame: (ctx, width, height, progress) => {
      drawMaterializeFrame(ctx, width, height, particles, progress, orb, targetRect, config);
    },
  });
}

function playNanoMaterializeSequence(orb, targetRects, options = {}) {
  return playNanoMaterialize(orb, targetRects, { ...options, mode: "sequence" });
}

function playNanoMaterializeEffect(orb, targetRect, options = {}) {
  const mapped = { ...options };
  if (options.ghostStyle === "panel") {
    mapped.ghost = { ...options.ghost, style: "panel" };
    mapped.target = { ...options.target, distribution: "fill" };
  } else if (options.ghostStyle === "line") {
    mapped.ghost = { ...options.ghost, style: "line" };
  }
  if (options.targetMode === "fill" || options.targetMode === "bottom-band") {
    mapped.target = { ...options.target, distribution: options.targetMode };
  }
  delete mapped.ghostStyle;
  delete mapped.targetMode;
  return playNanoMaterialize(orb, targetRect, mapped);
}

function playKeyboardComposeEffect(orb, panelRect, options = {}) {
  return playNanoMaterialize(orb, panelRect, { preset: "keyboard-compose", ...options });
}

async function finishMaterializeCanvas(options = {}) {
  if (
    document.body.classList.contains("view-hub-closing") &&
    typeof window.hideHubAppsGridForCloseOutro === "function"
  ) {
    window.hideHubAppsGridForCloseOutro();
  }
  const canvas = document.getElementById("nano-materialize-canvas");
  if (!canvas || canvas.hidden) {
    document.body.classList.remove("nano-materialize-active");
    if (typeof updateEssenceState === "function") {
      const releaseAmbient =
        options.mode !== "essence-settle" && options.essenceAmbientRelease !== false;
      updateEssenceState({
        essenceAmbientRelease: releaseAmbient,
        essenceAmbientReleaseDelay: releaseAmbient ? 120 : 0,
      });
    }
    return;
  }
  const { ctx, width, height } = resizeMaterializeCanvas(canvas, { resetBuffer: false });
  const hubClosing = document.body.classList.contains("view-hub-closing");
  if (hubClosing && typeof window.beginHubCloseShellFade === "function") {
    window.beginHubCloseShellFade();
  }
  if (options.preserveLastFrame !== true) {
    ctx?.clearRect(0, 0, width, height);
  }
  const fadeMode = options.mode ?? (hubClosing ? "essence-settle" : "default");
  await fadeOutMaterializeCanvas(canvas, { mode: fadeMode });
  canvas.hidden = true;
  canvas.classList.remove(
    "nano-materialize-canvas--fade-out",
    "nano-materialize-canvas--essence-settle",
  );
  if (!hubClosing) {
    document.body.classList.remove("nano-materialize-active");
    if (typeof updateEssenceState === "function") {
      const releaseAmbient =
        options.mode !== "essence-settle" && options.essenceAmbientRelease !== false;
      updateEssenceState({
        essenceAmbientRelease: releaseAmbient,
        essenceAmbientReleaseDelay: releaseAmbient ? 120 : 0,
      });
    }
    return;
  }

  document.body.classList.remove("nano-materialize-active");
}

const HUB_TILE_COMPOSE_SPEED = 1.5 * 1.3;
const HUB_TILE_BLOOM_MS = Math.max(520, Math.round(820 * (1.5 / HUB_TILE_COMPOSE_SPEED)));
/** Bloom: orbit-form hold before the slot flash ramps (see hubTileBloomFlashProgress). */
const HUB_TILE_BLOOM_LOADING_FADE_END = 0.32;
/** Flash sub-timeline progress where strength peaks (see drawOrbMaterializeBloom). */
const HUB_TILE_FLASH_REVEAL_PROGRESS = 0.44;
const HUB_TILE_DECOMPOSE_JITTER_LANES = 3;
const HUB_TILE_DECOMPOSE_STAGGER_STEP = 0.14;
const HUB_STREAM_VISIBILITY_BOOST = 1.08;
const HUB_TILE_COMPOSE_MAX_ACTIVE = 3;
/** Minimum spacing between new hub compose streams (steady cadence caps concurrent jobs at MAX_ACTIVE). */
const HUB_TILE_COMPOSE_MIN_CADENCE_MS = 520;
const HUB_TILE_COMPOSE_MAIN_PAD_MS = 220;

function resolveHubComposeLocalProgress(progress, config) {
  const skew = config.hubComposeTimeSkew ?? 0;
  const scale = Math.max(0.72, config.hubComposeTimeScale ?? 1);
  return Math.max(0, Math.min(1.4, (progress - skew) / scale));
}

/** Compose open: same skew/scale variety as decompose, but guaranteed to hit progress 1 at composeT 1. */
function resolveHubComposeForwardProgress(composeT, config) {
  const t = Math.max(0, Math.min(1, composeT));
  if (!(config.hubComposeTimeSkew || config.hubComposeTimeScale)) {
    return t;
  }
  const atEnd = resolveHubComposeLocalProgress(1, config);
  if (atEnd <= 0.001) {
    return t;
  }
  return Math.min(1, resolveHubComposeLocalProgress(t, config) / atEnd);
}

function applyHubDecomposeTimingJitter(config, order) {
  const lane = order % HUB_TILE_DECOMPOSE_JITTER_LANES;
  return {
    ...config,
    hubComposeTimeSkew: lane * HUB_TILE_DECOMPOSE_STAGGER_STEP + 0.008,
    hubComposeTimeScale: 0.97 + lane * 0.018,
  };
}

function hubTileBloomFlashProgress(progress) {
  if (progress < HUB_TILE_BLOOM_LOADING_FADE_END) {
    return 0;
  }
  const span = 1 - HUB_TILE_BLOOM_LOADING_FADE_END;
  return Math.min(1, (progress - HUB_TILE_BLOOM_LOADING_FADE_END) / span);
}

function resolveHubBloomStreamProgress(bloomProgress, config) {
  const sustain = config.timing.hubStreamSustainRatio ?? 0.55;
  return 1 + bloomProgress * sustain;
}

function resolveHubBloomStreamFade(flashProgress) {
  if (flashProgress < HUB_TILE_FLASH_REVEAL_PROGRESS) {
    return 1;
  }
  const span = Math.max(0.12, 1 - HUB_TILE_FLASH_REVEAL_PROGRESS);
  return 1 - easeInOutCubic(Math.min(1, (flashProgress - HUB_TILE_FLASH_REVEAL_PROGRESS) / span));
}

function shuffleHubComposeTiles(rects) {
  const entries = rects.map((targetRect, index) => ({ index, targetRect }));
  for (let i = entries.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const swap = entries[i];
    entries[i] = entries[j];
    entries[j] = swap;
  }
  return entries;
}

function resolveHubComposeCadenceMs(jobDuration, maxActive = HUB_TILE_COMPOSE_MAX_ACTIVE) {
  const slots = Math.max(1, maxActive);
  return Math.max(HUB_TILE_COMPOSE_MIN_CADENCE_MS, Math.ceil(jobDuration / slots));
}

function assignHubComposeStartMs(
  entryCount,
  composeMs,
  bloomMs,
  maxActive = HUB_TILE_COMPOSE_MAX_ACTIVE,
) {
  if (entryCount <= 0) {
    return { startMsList: [], mainMs: 0, cadenceMs: 0 };
  }
  const jobDuration = composeMs + bloomMs;
  const cadenceMs = resolveHubComposeCadenceMs(jobDuration, maxActive);
  const startMsList = Array.from({ length: entryCount }, (_, order) => order * cadenceMs);
  const lastStart = startMsList[startMsList.length - 1];
  const mainMs = lastStart + jobDuration + HUB_TILE_COMPOSE_MAIN_PAD_MS;
  return { startMsList, mainMs, cadenceMs };
}

function hubTileComposeShouldUnveil(localMs, job) {
  if (localMs < job.composeMs) {
    return false;
  }
  const bloomLocalMs = localMs - job.composeMs;
  if (bloomLocalMs >= job.bloomMs) {
    return true;
  }
  const bloomProgress = bloomLocalMs / job.bloomMs;
  const flashProgress = hubTileBloomFlashProgress(bloomProgress);
  return flashProgress >= HUB_TILE_FLASH_REVEAL_PROGRESS;
}

function drawHubTileComposeFrame(ctx, width, height, localMs, orb, job) {
  if (localMs < 0) {
    return false;
  }

  const { composeMs, bloomMs, tileConfig, particles, targetRect } = job;

  if (localMs <= composeMs) {
    const composeT = Math.min(1, localMs / composeMs);
    const materializeProgress = resolveHubComposeForwardProgress(composeT, tileConfig);
    if (materializeProgress > 0.003) {
      drawMaterializeFrame(
        ctx,
        width,
        height,
        particles,
        materializeProgress,
        orb,
        targetRect,
        tileConfig,
        {
          clearCanvas: false,
          drawOrbEffects: false,
        },
      );
      return true;
    }
    return false;
  }

  const bloomLocalMs = localMs - composeMs;
  if (bloomLocalMs <= bloomMs) {
    const bloomProgress = bloomLocalMs / bloomMs;
    const flashProgress = hubTileBloomFlashProgress(bloomProgress);
    const particleFade = resolveHubBloomStreamFade(flashProgress);
    if (particles && tileConfig && orb && particleFade > 0.02) {
      const streamConfig = {
        ...tileConfig,
        frameAlphaScale: particleFade,
        motion: { ...tileConfig.motion, hubEssenceTether: true },
      };
      const streamProgress = resolveHubBloomStreamProgress(bloomProgress, tileConfig);
      drawMaterializeFrame(
        ctx,
        width,
        height,
        particles,
        streamProgress,
        orb,
        targetRect,
        streamConfig,
        {
          clearCanvas: false,
          drawOrbEffects: false,
        },
      );
    }
    if (flashProgress > 0) {
      drawOrbMaterializeBloom(ctx, targetRect, flashProgress);
    }
    return true;
  }

  return false;
}

function createHubComposeJobs(orb, rects, hubTileDurationMs) {
  const shuffled = shuffleHubComposeTiles(rects);
  const composeMs = hubTileDurationMs;
  const bloomMs = HUB_TILE_BLOOM_MS;
  const { startMsList, mainMs } = assignHubComposeStartMs(shuffled.length, composeMs, bloomMs);
  const baseConfig = resolveNanoMaterializeConfig({
    preset: "hub-tile-compose",
    durationMs: hubTileDurationMs,
  });

  const jobs = shuffled.map((entry, order) => {
    const tileConfig = applyHubDecomposeTimingJitter(baseConfig, order);
    return {
      index: entry.index,
      targetRect: entry.targetRect,
      startMs: startMsList[order],
      composeMs,
      bloomMs,
      tileConfig,
      particles: createMaterializeParticles(orb, entry.targetRect, tileConfig),
      unveiled: false,
    };
  });

  return { jobs, mainMs };
}

async function runHubTileMaterializeBloom(
  targetRect,
  callbacks,
  index,
  { retainCanvas = false, particles = null, tileConfig = null, orb = null } = {},
) {
  let flashComposed = false;
  await runMaterializeAnimation({
    durationMs: HUB_TILE_BLOOM_MS,
    handoffProgress: 2,
    retainCanvas,
    chainCompose: true,
    collapseAmbientParticles: false,
    releaseAmbientParticles: false,
    drawFrame: (ctx, width, height, progress) => {
      const flashProgress = hubTileBloomFlashProgress(progress);
      const particleFade = resolveHubBloomStreamFade(flashProgress);
      if (particles && tileConfig && orb && particleFade > 0.02) {
        const streamConfig = {
          ...tileConfig,
          frameAlphaScale: particleFade,
          motion: { ...tileConfig.motion, hubEssenceTether: true },
        };
        const streamProgress = resolveHubBloomStreamProgress(progress, tileConfig);
        drawMaterializeFrame(
          ctx,
          width,
          height,
          particles,
          streamProgress,
          orb,
          targetRect,
          streamConfig,
        );
      } else {
        ctx.clearRect(0, 0, width, height);
      }
      if (flashProgress > 0) {
        drawOrbMaterializeBloom(ctx, targetRect, flashProgress);
      }
      if (!flashComposed && flashProgress >= HUB_TILE_FLASH_REVEAL_PROGRESS) {
        flashComposed = true;
        callbacks.onSectionUnveil?.(index);
      }
    },
  });
  if (!flashComposed) {
    callbacks.onSectionUnveil?.(index);
  }
}

async function playHubTileComposeSequence(orb, targetRects, options = {}) {
  const callbacks = extractMaterializeCallbacks(options);
  const rects = normalizeMaterializeTargets(targetRects);
  const keyboardPreset = resolveNanoMaterializeConfig({ preset: "keyboard-compose" });
  const hubTileDurationMs = Math.max(
    1680,
    Math.round((keyboardPreset.durationMs / HUB_TILE_COMPOSE_SPEED) * 1.2),
  );
  const introMs = Math.round(hubTileDurationMs * keyboardPreset.timing.orbBurstRatio);

  setEssenceNanoPresent(true);
  resetHubComposeOrbTether();

  if (rects.length === 0) {
    callbacks.onIntroComplete?.();
    callbacks.onHandoff?.();
    return;
  }

  if (prefersReducedNanoMotion()) {
    callbacks.onIntroComplete?.();
    for (let index = 0; index < rects.length; index += 1) {
      callbacks.onSectionUnveil?.(index);
    }
    callbacks.onHandoff?.();
    return;
  }

  await runMaterializeAnimation({
    durationMs: Math.max(720, introMs),
    handoffProgress: 2,
    retainCanvas: true,
    drawFrame: (ctx, width, height, progress) => {
      ctx.clearRect(0, 0, width, height);
      const introTarget = easeOutCubic(progress) * HUB_COMPOSE_ORB_TETHER_TARGET;
      drawOrbBurst(ctx, width, height, 1, orb, 1, {
        sustainStrength: tickHubComposeOrbTether(introTarget, 0.22),
      });
    },
  });
  callbacks.onIntroComplete?.();

  const { jobs, mainMs } = createHubComposeJobs(orb, rects, hubTileDurationMs);

  await runMaterializeAnimation({
    durationMs: mainMs,
    handoffProgress: 2,
    retainCanvas: true,
    chainCompose: true,
    collapseAmbientParticles: true,
    releaseAmbientParticles: false,
    drawFrame: (ctx, width, height, progress) => {
      const globalMs = progress * mainMs;
      ctx.clearRect(0, 0, width, height);
      drawHubComposeOrbTether(ctx, width, height, orb);

      for (const job of jobs) {
        const localMs = globalMs - job.startMs;
        if (!job.unveiled && hubTileComposeShouldUnveil(localMs, job)) {
          job.unveiled = true;
          callbacks.onSectionUnveil?.(job.index);
        }
        drawHubTileComposeFrame(ctx, width, height, localMs, orb, job);
      }
    },
  });

  for (const job of jobs) {
    if (!job.unveiled) {
      job.unveiled = true;
      callbacks.onSectionUnveil?.(job.index);
    }
  }

  callbacks.onHandoff?.();
  await finishMaterializeCanvas();
}

const APP_SECTION_OPEN_TOTAL_MS = 2160;
const APP_SECTION_CLOSE_TOTAL_MS = 1840;
const APP_SECTION_HANDOFF_PROGRESS = 0.74;
const APP_SECTION_PANEL_MORPH_END = 0.62;

function validMaterializeRect(rect) {
  return Boolean(rect && rect.width > 2 && rect.height > 2);
}

function lerpMaterializeRect(a, b, t) {
  const u = Math.max(0, Math.min(1, t));
  return {
    left: a.left + (b.left - a.left) * u,
    top: a.top + (b.top - a.top) * u,
    width: a.width + (b.width - a.width) * u,
    height: a.height + (b.height - a.height) * u,
  };
}

function resolvePanelHeaderAnchorRect(panelRect, view) {
  const header =
    document.getElementById("view-modal-header") ||
    document.querySelector("#view-modal-panel .view-modal-header");
  if (header) {
    const bounds = header.getBoundingClientRect();
    if (validMaterializeRect(bounds)) {
      return {
        left: bounds.left,
        top: bounds.top,
        width: bounds.width,
        height: bounds.height,
      };
    }
  }
  const immersive = view === "calendar" || view === "drive";
  const height = immersive
    ? Math.min(96, Math.max(56, panelRect.height * 0.13))
    : Math.min(72, Math.max(48, panelRect.height * 0.1));
  const width = Math.min(panelRect.width * 0.74, 520);
  return {
    left: panelRect.left + (panelRect.width - width) / 2,
    top: panelRect.top + (immersive ? 10 : 14),
    width,
    height,
  };
}

function resolveHubTileRectForView(view) {
  if (!view || view === "hub") {
    return null;
  }
  let target = view;
  if (target === "calendar") {
    target = "calendar";
  }
  if (target === "category-calendar") {
    target = "calendar";
  }
  const tile = document.querySelector(`.hub-app-tile[data-hub-target="${target}"]`);
  const icon = tile?.querySelector(".hub-app-icon") || tile;
  if (!icon) {
    return null;
  }
  const bounds = icon.getBoundingClientRect();
  return validMaterializeRect(bounds) ? bounds : null;
}

function squareRectAround(bounds, scale = 1) {
  const size = Math.max(bounds.width, bounds.height) * scale;
  const cx = bounds.left + bounds.width / 2;
  const cy = bounds.top + bounds.height / 2;
  return {
    left: cx - size / 2,
    top: cy - size / 2,
    width: size,
    height: size,
  };
}

function resolveSectionPanelSeedRect(launchIconRect, panelRect, view) {
  if (validMaterializeRect(launchIconRect)) {
    return squareRectAround(launchIconRect, 1.04);
  }
  const header = resolvePanelHeaderAnchorRect(panelRect, view);
  const width = Math.min(panelRect.width * 0.48, Math.max(header.width, 180));
  const height = Math.min(panelRect.height * 0.12, Math.max(header.height * 0.85, 52));
  return {
    left: panelRect.left + (panelRect.width - width) / 2,
    top: panelRect.top + Math.max(10, header.top - panelRect.top),
    width,
    height,
  };
}

function resolveSectionPanelEndRect(target, view, panelRect, launchIconRect) {
  if (target === "hub") {
    const tileRect = resolveHubTileRectForView(view);
    if (validMaterializeRect(tileRect)) {
      return squareRectAround(tileRect, 1.04);
    }
  }
  return resolveSectionPanelSeedRect(launchIconRect, panelRect, view);
}

function drawSectionPanelOrbTether(ctx, width, height, progress, orb, config) {
  const burstRatio = config.timing.orbBurstRatio ?? 0.22;
  const introProgress = Math.min(1, progress / Math.max(0.001, burstRatio * 1.35));
  let tetherStrength = easeOutCubic(introProgress) * 0.46;
  if (progress > 0.22) {
    tetherStrength = Math.max(0.3, tetherStrength - smoothstep((progress - 0.22) / 0.58) * 0.14);
  }
  drawOrbBurst(ctx, width, height, 1, orb, 1, { sustainStrength: tetherStrength });
}

function drawSectionPanelMaterializeLayers(
  ctx,
  width,
  height,
  progress,
  orb,
  panelRect,
  frameRect,
  config,
  particles,
  { particleScale = 1, ghostStrength = 1 } = {},
) {
  const particleProgress = Math.max(0, Math.min(1, progress));
  if (particleProgress > 0.02 && particleScale > 0.03) {
    drawMaterializeFrame(
      ctx,
      width,
      height,
      particles,
      particleProgress,
      orb,
      panelRect,
      {
        ...config,
        frameAlphaScale: particleScale * 0.68,
        motion: {
          ...config.motion,
          viewPanelTether: true,
          hubOrbitForm: false,
          hubEssenceTether: true,
        },
        ghost: { style: "none" },
      },
      { clearCanvas: false, drawOrbEffects: false, skipGhost: true },
    );
  }
  if (ghostStrength > 0.04 && validMaterializeRect(frameRect)) {
    drawMaterializeGhost(ctx, frameRect, ghostStrength, "panel");
  }
}

async function playAppSectionOpenSequence(orb, panelRect, options = {}) {
  const callbacks = extractMaterializeCallbacks(options);
  const launchIconRect = options.launchIconRect ?? null;
  const view = options.view ?? null;
  const seedRect = resolveSectionPanelSeedRect(launchIconRect, panelRect, view);

  if (!validMaterializeRect(seedRect) || !validMaterializeRect(panelRect)) {
    callbacks.onHandoff?.();
    return;
  }

  if (prefersReducedNanoMotion()) {
    callbacks.onHandoff?.();
    return;
  }

  setEssenceNanoPresent(true);
  const config = resolveNanoMaterializeConfig({ preset: "app-section-open" });
  const particles = createMaterializeParticles(orb, panelRect, config);

  await runMaterializeAnimation({
    durationMs: APP_SECTION_OPEN_TOTAL_MS,
    handoffProgress: 2,
    retainCanvas: true,
    collapseAmbientParticles: true,
    releaseAmbientParticles: false,
    drawFrame: (ctx, width, height, progress) => {
      ctx.clearRect(0, 0, width, height);
      drawSectionPanelOrbTether(ctx, width, height, progress, orb, config);

      const morphU = easeInOutCubic(Math.min(1, progress / APP_SECTION_PANEL_MORPH_END));
      const frameRect = lerpMaterializeRect(seedRect, panelRect, morphU);
      const particleProgress = Math.min(1, progress * 1.06);
      const particleFade =
        progress > 0.58 ? 1 - easeInOutCubic((progress - 0.58) / 0.38) : 1;
      const ghostStrength = Math.min(1, 0.56 + morphU * 0.44) * particleFade;

      drawSectionPanelMaterializeLayers(
        ctx,
        width,
        height,
        particleProgress,
        orb,
        panelRect,
        frameRect,
        config,
        particles,
        { particleScale: particleFade, ghostStrength },
      );
    },
  });

  callbacks.onHandoff?.();
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await finishMaterializeCanvas({ preserveLastFrame: true });
}

async function playAppSectionCloseSequence(orb, panelRect, options = {}) {
  const callbacks = extractMaterializeCallbacks(options);
  const target = options.target === "hub" ? "hub" : "wake";
  const view = options.view ?? null;
  const endRect = resolveSectionPanelEndRect(
    target,
    view,
    panelRect,
    options.launchIconRect ?? null,
  );

  if (!validMaterializeRect(endRect) || !validMaterializeRect(panelRect)) {
    callbacks.onReverseHandoff?.();
    callbacks.onHandoff?.();
    return;
  }

  if (prefersReducedNanoMotion()) {
    callbacks.onReverseHandoff?.();
    callbacks.onHandoff?.();
    return;
  }

  callbacks.onReverseHandoff?.();
  setEssenceNanoPresent(true);

  const config = resolveNanoMaterializeConfig({ preset: "app-section-close" });
  const particles = createMaterializeParticles(orb, panelRect, config);

  await runMaterializeAnimation({
    durationMs: APP_SECTION_CLOSE_TOTAL_MS,
    handoffProgress: 2,
    retainCanvas: true,
    chainCompose: true,
    collapseAmbientParticles: false,
    releaseAmbientParticles: false,
    drawFrame: (ctx, width, height, progress) => {
      ctx.clearRect(0, 0, width, height);
      const retreat = easeInOutCubic(progress);
      drawSectionPanelOrbTether(ctx, width, height, Math.max(0.15, 1 - retreat * 0.78), orb, config);

      const frameRect = lerpMaterializeRect(panelRect, endRect, retreat);
      const particleProgress = Math.max(0, 1 - retreat * 1.08);
      const particleRamp = progress < 0.18 ? progress / 0.18 : 1;
      const ghostStrength = 1 - retreat * 0.88;

      drawSectionPanelMaterializeLayers(
        ctx,
        width,
        height,
        particleProgress,
        orb,
        panelRect,
        frameRect,
        config,
        particles,
        { particleScale: particleRamp, ghostStrength },
      );
    },
  });

  callbacks.onHandoff?.();
  await finishMaterializeCanvas({
    preserveLastFrame: target === "hub",
    mode: target === "wake" ? "essence-settle" : "default",
  });
}

/** Randomized start offsets for parallel hub close (creation played in reverse). */
const HUB_TILE_DECOMPOSE_STAGGER_SPAN_MS = 2000;
/** How far return streams pull into the essence orb center on the final travel segment. */
const HUB_DECOMPOSE_NANO_CORE_PULL = 0.96;
/** Travel-u window (0→center) where the nano-core sink easing applies. */
const HUB_DECOMPOSE_NANO_SINK_TRAVEL = 0.5;
const HUB_TILE_DECOMPOSE_BLOOM_SCALE = 1.1;
const HUB_TILE_DECOMPOSE_COMPOSE_SCALE = 1.06;

function hubDecomposeTimelineEase(t) {
  return easeInOutCubic(Math.max(0, Math.min(1, t)));
}

function applyHubReturnToNanoCoreKin(kin, particle, orb, travelU, config) {
  if (!config.motion?.hubReturnToNanoCore || !particle.fromCenter) {
    return kin;
  }
  const tm = travelU;
  const homeU = 1 - tm;
  const sinkBand = Math.max(0, (HUB_DECOMPOSE_NANO_SINK_TRAVEL - tm) / HUB_DECOMPOSE_NANO_SINK_TRAVEL);
  const sink = smoothstep(sinkBand) ** 1.12;
  const pull = HUB_DECOMPOSE_NANO_CORE_PULL * sink;
  const coreX = orb.x;
  const coreY = orb.y;
  const x = kin.x + (coreX - kin.x) * pull;
  const y = kin.y + (coreY - kin.y) * pull;
  const homeReveal = smoothstep(Math.min(1, homeU / 0.26));
  const alpha = Math.max(kin.alpha ?? 1, homeReveal * particle.twinkle);
  return { ...kin, x, y, alpha };
}

function hubTileDecomposeFlashProgress(bloomProgress) {
  return 1 - hubTileBloomFlashProgress(bloomProgress);
}

function resolveHubDecomposeBloomStreamProgress(bloomProgress, config) {
  const sustain = config.timing.hubStreamSustainRatio ?? 0.55;
  return 1 + (1 - bloomProgress) * sustain;
}

function assignHubDecomposeDelays(tileCount) {
  if (tileCount <= 1) {
    return [0];
  }
  return Array.from({ length: tileCount }, () => Math.random() * HUB_TILE_DECOMPOSE_STAGGER_SPAN_MS);
}

function hubTileDecomposeShouldDissolve(localMs, job) {
  if (localMs < 0) {
    return false;
  }
  const bloomProgress = hubDecomposeTimelineEase(Math.min(1, localMs / job.bloomMs));
  const flashProgress = hubTileDecomposeFlashProgress(bloomProgress);
  if (localMs >= job.bloomMs) {
    return true;
  }
  return flashProgress < HUB_TILE_FLASH_REVEAL_PROGRESS;
}

function createHubDecomposeJobs(orb, rects, hubTileDurationMs) {
  const shuffled = shuffleHubComposeTiles(rects);
  const delays = assignHubDecomposeDelays(shuffled.length);
  const baseConfig = resolveNanoMaterializeConfig({
    preset: "hub-tile-compose",
    durationMs: hubTileDurationMs,
  });

  return shuffled.map((entry, order) => {
    const tileConfig = applyHubDecomposeTimingJitter(
      {
        ...baseConfig,
        motion: {
          ...baseConfig.motion,
          hubReturnToNanoCore: true,
          hubReturnOrbitWhirl: 1.18,
          hubGentleStreams: true,
          hubOrbitFollow: Math.max(baseConfig.motion?.hubOrbitFollow ?? 0.34, 0.36),
        },
        visual: {
          ...baseConfig.visual,
          branchCount: Math.min(baseConfig.visual?.branchCount ?? 3, 2),
        },
      },
      order,
    );
    return {
      index: entry.index,
      targetRect: entry.targetRect,
      delayMs: delays[order],
      bloomMs: Math.round(HUB_TILE_BLOOM_MS * HUB_TILE_DECOMPOSE_BLOOM_SCALE),
      composeMs: Math.round(hubTileDurationMs * HUB_TILE_DECOMPOSE_COMPOSE_SCALE),
      tileConfig,
      particles: createMaterializeParticles(orb, entry.targetRect, tileConfig),
      dissolved: false,
    };
  });
}

function drawHubTileDecomposeFrame(ctx, width, height, localMs, orb, job) {
  if (localMs < 0) {
    return false;
  }

  const { bloomMs, composeMs, tileConfig, particles, targetRect } = job;

  if (localMs <= bloomMs) {
    const bloomProgress = hubDecomposeTimelineEase(localMs / bloomMs);
    const flashProgress = hubTileDecomposeFlashProgress(bloomProgress);
    const particleFade = resolveHubBloomStreamFade(flashProgress);
    if (particles && tileConfig && orb && particleFade > 0.02) {
      const streamConfig = {
        ...tileConfig,
        hubDecomposeLocalMs: localMs,
        hubDecomposeOrbitSpin: true,
        frameAlphaScale: particleFade,
        motion: { ...tileConfig.motion, hubEssenceTether: true },
      };
      const streamProgress = resolveHubDecomposeBloomStreamProgress(bloomProgress, tileConfig);
      drawMaterializeFrame(
        ctx,
        width,
        height,
        particles,
        streamProgress,
        orb,
        targetRect,
        streamConfig,
        {
          clearCanvas: false,
          drawOrbEffects: false,
        },
      );
    }
    if (flashProgress > 0) {
      drawOrbMaterializeBloom(ctx, targetRect, flashProgress);
    }
    return true;
  }

  const composeLocalMs = localMs - bloomMs;
  if (composeLocalMs <= composeMs) {
    const composeProgress = hubDecomposeTimelineEase(composeLocalMs / composeMs);
    const unwound = resolveHubComposeLocalProgress(composeProgress, tileConfig);
    const materializeProgress = Math.max(0, 1 - easeOutCubic(unwound));
    const travelEnd = tileConfig.timing.hubTravelPhaseRatio ?? 0.3;
    if (materializeProgress > 0.003) {
      drawMaterializeFrame(
        ctx,
        width,
        height,
        particles,
        materializeProgress,
        orb,
        targetRect,
        {
          ...tileConfig,
          hubDecomposeLocalMs: localMs,
          hubDecomposeOrbitSpin: materializeProgress > travelEnd,
        },
        {
          clearCanvas: false,
          drawOrbEffects: false,
        },
      );
      return true;
    }
  }

  return false;
}

async function playHubTileDecomposeSequence(orb, targetRects, options = {}) {
  const callbacks = extractMaterializeCallbacks(options);
  const rects = normalizeMaterializeTargets(targetRects);
  if (rects.length === 0) {
    callbacks.onHandoff?.();
    return;
  }

  if (prefersReducedNanoMotion()) {
    for (let index = 0; index < rects.length; index += 1) {
      callbacks.onSectionDissolve?.(index);
    }
    callbacks.onHandoff?.();
    return;
  }

  const keyboardPreset = resolveNanoMaterializeConfig({ preset: "keyboard-compose" });
  const hubTileDurationMs = Math.max(
    1680,
    Math.round((keyboardPreset.durationMs / HUB_TILE_COMPOSE_SPEED) * 1.2),
  );
  const mainMs =
    HUB_TILE_DECOMPOSE_STAGGER_SPAN_MS + HUB_TILE_BLOOM_MS + hubTileDurationMs + 160;

  setEssenceNanoPresent(true);
  resetHubComposeOrbTether();

  const jobs = createHubDecomposeJobs(orb, rects, hubTileDurationMs);

  await runMaterializeAnimation({
    durationMs: mainMs,
    handoffProgress: 2,
    retainCanvas: true,
    chainCompose: true,
    collapseAmbientParticles: false,
    releaseAmbientParticles: false,
    drawFrame: (ctx, width, height, progress) => {
      const globalMs = progress * mainMs;
      ctx.clearRect(0, 0, width, height);
      drawHubComposeOrbTether(ctx, width, height, orb);

      for (const job of jobs) {
        const localMs = globalMs - job.delayMs;
        if (!job.dissolved && hubTileDecomposeShouldDissolve(localMs, job)) {
          job.dissolved = true;
          callbacks.onSectionDissolve?.(job.index);
        }
        drawHubTileDecomposeFrame(ctx, width, height, localMs, orb, job);
      }
    },
  });

  for (const job of jobs) {
    if (!job.dissolved) {
      callbacks.onSectionDissolve?.(job.index);
    }
  }

  if (typeof hideHubAppsGridForCloseOutro === "function") {
    hideHubAppsGridForCloseOutro();
  }

  const hubPanel = document.getElementById("view-panel-hub");
  hubPanel?.setAttribute("hidden", "");
  hubPanel?.classList.remove("active");

  if (typeof window.beginHubCloseShellFade === "function") {
    window.beginHubCloseShellFade();
  }

  callbacks.onHandoff?.();
  await finishMaterializeCanvas({ preserveLastFrame: true });
}

const NANO_ESSENCE_ARRIVAL_TOTAL_MS = 6200;
const NANO_ESSENCE_ARRIVAL_WELCOME = "Here I am.";

function measureEssenceArrivalTargetRect() {
  const wrap = document.querySelector(".essence-canvas-wrap");
  if (wrap) {
    return wrap.getBoundingClientRect();
  }
  const orb = measureEssenceOrb();
  const size = orb.radius * 2.15;
  return {
    left: orb.x - size / 2,
    top: orb.y - size / 2,
    width: size,
    height: size,
  };
}

async function playNanoEssenceArrivalIntro(options = {}) {
  const callbacks = extractMaterializeCallbacks(options);
  const config = resolveNanoMaterializeConfig({ preset: "essence-arrival", ...options });
  const orb = options.orb ?? measureEssenceOrb();
  const targetRect = options.targetRect ?? measureEssenceArrivalTargetRect();

  if (prefersReducedNanoMotion()) {
    callbacks.onHandoff?.();
    return { welcome: options.welcome ?? NANO_ESSENCE_ARRIVAL_WELCOME };
  }

  const particles = createMaterializeParticles(orb, targetRect, config);
  const animOpts = { manageEssencePresent: false };
  let essenceRevealed = false;
  const maybeRevealEssence = () => {
    if (essenceRevealed) {
      return;
    }
    essenceRevealed = true;
    callbacks.onHandoff?.();
  };

  await runMaterializeAnimation({
    ...animOpts,
    collapseAmbientParticles: false,
    releaseAmbientParticles: false,
    durationMs: NANO_ESSENCE_ARRIVAL_TOTAL_MS,
    handoffProgress: 2,
    drawFrame: (ctx, width, height, progress) => {
      if (progress >= ESSENCE_ARRIVAL_REVEAL_AT) {
        maybeRevealEssence();
      }
      drawEssenceArrivalFrame(ctx, width, height, progress, particles, orb, targetRect, config);
    },
  });

  await finishMaterializeCanvas({ mode: "essence-settle" });
  if (typeof clearEssenceNanoPresent === "function") {
    clearEssenceNanoPresent();
  }
  maybeRevealEssence();
  return { welcome: options.welcome ?? NANO_ESSENCE_ARRIVAL_WELCOME };
}

function dismissNanoMaterializeCanvas() {
  const canvas = document.getElementById("nano-materialize-canvas");
  if (canvas) {
    canvas.hidden = true;
    canvas.classList.remove(
      "nano-materialize-canvas--fade-out",
      "nano-materialize-canvas--essence-settle",
    );
    try {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
      }
    } catch (_error) {
      /* ignore */
    }
  }
  document.body.classList.remove("nano-materialize-active");
  if (typeof updateEssenceState === "function") {
    updateEssenceState({
      essenceAmbientRelease: true,
      essenceAmbientReleaseDelay: 0,
    });
  }
}

window.dismissNanoMaterializeCanvas = dismissNanoMaterializeCanvas;
window.NANO_MATERIALIZE_DEFAULTS = NANO_MATERIALIZE_DEFAULTS;
window.NANO_MATERIALIZE_PRESETS = NANO_MATERIALIZE_PRESETS;
window.resolveNanoMaterializeConfig = resolveNanoMaterializeConfig;
window.registerNanoMaterializePreset = registerNanoMaterializePreset;
window.measureEssenceOrb = measureEssenceOrb;
window.bloomEssenceOrb = bloomEssenceOrb;
window.clearEssenceNanoPresent = clearEssenceNanoPresent;
window.playNanoMaterialize = playNanoMaterialize;
window.playNanoMaterializeEffect = playNanoMaterializeEffect;
window.playNanoMaterializeSequence = playNanoMaterializeSequence;
window.playHubTileComposeSequence = playHubTileComposeSequence;
window.playHubTileDecomposeSequence = playHubTileDecomposeSequence;
window.playAppSectionOpenSequence = playAppSectionOpenSequence;
window.playAppSectionCloseSequence = playAppSectionCloseSequence;
window.resolvePanelHeaderAnchorRect = resolvePanelHeaderAnchorRect;
window.resolveHubTileRectForView = resolveHubTileRectForView;
window.prefersReducedNanoMotion = prefersReducedNanoMotion;
window.playKeyboardComposeEffect = playKeyboardComposeEffect;
window.playNanoEssenceArrivalIntro = playNanoEssenceArrivalIntro;
window.NANO_ESSENCE_ARRIVAL_WELCOME = NANO_ESSENCE_ARRIVAL_WELCOME;