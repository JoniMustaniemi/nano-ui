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
      }
    }, USER_SPEECH_FADE_MS);
  }, USER_SPEECH_DISPLAY_MS);
}

function showUserSpeech(text) {
  const content = (text || "").trim();
  if (!content || !userSpeech || !userSpeechText) {
    hideUserSpeechImmediate();
    return;
  }

  const wasVisible = userSpeech.classList.contains("visible") && !userSpeech.hidden;
  userSpeechText.textContent = content;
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
