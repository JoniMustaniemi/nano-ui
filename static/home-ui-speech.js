function clearUserSpeechTimers() {
  if (userSpeechFadeTimer !== null) {
    window.clearTimeout(userSpeechFadeTimer);
    userSpeechFadeTimer = null;
  }
  if (userSpeechHideTimer !== null) {
    window.clearTimeout(userSpeechHideTimer);
    userSpeechHideTimer = null;
  }
}

function hideUserSpeechImmediate() {
  clearUserSpeechTimers();
  if (!userSpeech) {
    return;
  }
  userSpeech.classList.remove("visible", "fade-out");
  userSpeech.hidden = true;
  if (userSpeechText) {
    userSpeechText.textContent = "";
    userSpeechText.innerHTML = "";
  }
}

function scheduleUserSpeechFadeOut() {
  clearUserSpeechTimers();
  userSpeechFadeTimer = window.setTimeout(() => {
    userSpeechFadeTimer = null;
    if (!userSpeech) {
      return;
    }
    userSpeech.classList.remove("visible");
    userSpeech.classList.add("fade-out");
    userSpeechHideTimer = window.setTimeout(() => {
      userSpeechHideTimer = null;
      if (!userSpeech) {
        return;
      }
      userSpeech.classList.remove("fade-out");
      userSpeech.hidden = true;
      if (userSpeechText) {
        userSpeechText.textContent = "";
        userSpeechText.innerHTML = "";
      }
    }, USER_SPEECH_FADE_MS);
  }, USER_SPEECH_DISPLAY_MS);
}

function showUserSpeech(text, options = {}) {
  const content = (text || "").trim();
  if (!content || !userSpeech || !userSpeechText) {
    hideUserSpeechImmediate();
    return;
  }

  const wasVisible = userSpeech.classList.contains("visible") && !userSpeech.hidden;
  const html = String(options.html || "").trim();
  if (html) {
    userSpeechText.innerHTML = html;
  } else {
    userSpeechText.textContent = content;
  }
  userSpeech.hidden = false;
  userSpeech.classList.remove("fade-out");

  if (!wasVisible) {
    userSpeech.classList.remove("visible");
    requestAnimationFrame(() => {
      userSpeech.classList.add("visible");
    });
  }

  scheduleUserSpeechFadeOut();
}
