let weatherInitAttempted = false;

function hideWeatherChip() {
  if (!weatherChip) {
    return;
  }
  weatherChip.textContent = "";
  weatherChip.setAttribute("hidden", "");
  if (typeof syncStatusMetaStrip === "function") {
    syncStatusMetaStrip();
  }
}

function applyWeather(data) {
  if (!weatherChip) {
    return;
  }
  if (data?.display) {
    weatherChip.textContent = data.display;
    weatherChip.removeAttribute("hidden");
    if (typeof syncStatusMetaStrip === "function") {
      syncStatusMetaStrip();
    }
    return;
  }
  const temperature = data?.temperature_c;
  const condition = data?.condition;
  if (temperature == null || !condition) {
    hideWeatherChip();
    return;
  }
  weatherChip.textContent = `${Math.round(temperature)}°C · ${condition}`;
  weatherChip.removeAttribute("hidden");
  if (typeof syncStatusMetaStrip === "function") {
    syncStatusMetaStrip();
  }
}

function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      maximumAge: 60000,
      timeout: 10000,
    });
  });
}

async function reportBrowserLocationIfPossible() {
  if (!window.isSecureContext || !navigator.geolocation) {
    return;
  }

  let position;
  try {
    position = await getCurrentPosition();
  } catch (_error) {
    return;
  }

  const body = {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
  };
  if (position.coords.accuracy != null) {
    body.accuracy_m = position.coords.accuracy;
  }

  try {
    await nanoFetch("/api/location", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (_error) {
    /* keep last server location */
  }
}

async function fetchAndApplyCurrentWeather() {
  let weatherRes;
  try {
    weatherRes = await nanoFetch("/api/weather/current");
  } catch (_error) {
    return;
  }
  if (!weatherRes.ok) {
    return;
  }

  try {
    applyWeather(await weatherRes.json());
  } catch (_error) {
    return;
  }
}

async function initWeatherOnce() {
  if (weatherInitAttempted || !weatherChip) {
    return;
  }
  weatherInitAttempted = true;

  await reportBrowserLocationIfPossible();
  await fetchAndApplyCurrentWeather();
}