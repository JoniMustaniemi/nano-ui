const shouldReduceHeavyMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

window.shouldReduceHeavyMotion = shouldReduceHeavyMotion;