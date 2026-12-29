import json
from pathlib import Path
import re

ROOT_DIR = Path(__file__).resolve().parents[1]
STATIC_DIR = ROOT_DIR / "static"
INDEX_PATH = ROOT_DIR / "index.html"

HOME_JS_MODULES = tuple(
    json.loads((STATIC_DIR / "home-modules.json").read_text(encoding="utf-8"))
)


def _load_home_js() -> str:
    return "\n".join(
        (STATIC_DIR / module).read_text(encoding="utf-8") for module in HOME_JS_MODULES
    )


def _load_home_css() -> str:
    layout = (STATIC_DIR / "home-layout.css").read_text(encoding="utf-8")
    components = (STATIC_DIR / "home-components.css").read_text(encoding="utf-8")
    return layout + components


def _load_index_html() -> str:
    return INDEX_PATH.read_text(encoding="utf-8")


VOICE_JS_MODULES = (
    "home-voice-controls.js",
    "home-voice-kws.js",
    "home-voice-android-stt.js",
    "home-voice-wake.js",
    "home-voice-pending.js",
    "home-voice-recognition.js",
    "home-voice-tts.js",
    "home-voice-playback.js",
    "home-voice-waveform.js",
)

UI_JS_MODULES = (
    "home-ui-essence.js",
    "home-ui-chrome.js",
    "home-ui-speech.js",
    "home-ui-intent.js",
    "home-ui-status.js",
    "home-ui-answer.js",
    "home-ui.js",
)

TOOL_COMMANDS_JS_MODULES = (
    "home-tool-commands-data.js",
    "home-tool-commands-render.js",
    "home-tool-commands.js",
)


def _load_voice_js() -> str:
    return "\n".join((STATIC_DIR / part).read_text(encoding="utf-8") for part in VOICE_JS_MODULES)


def _load_ui_js() -> str:
    return "\n".join((STATIC_DIR / module).read_text(encoding="utf-8") for module in UI_JS_MODULES)


def _load_calendar_js() -> str:
    return (
        (STATIC_DIR / "home-calendar-core.js").read_text(encoding="utf-8")
        + (STATIC_DIR / "home-calendar-ui.js").read_text(encoding="utf-8")
    )


def _load_tool_commands_js() -> str:
    return "\n".join(
        (STATIC_DIR / module).read_text(encoding="utf-8") for module in TOOL_COMMANDS_JS_MODULES
    )


def _load_ui_commands_js() -> str:
    return (STATIC_DIR / "home-ui-commands.js").read_text(encoding="utf-8")


def test_home_modules_manifest_matches_entry_loader() -> None:
    entry_js = (STATIC_DIR / "home-entry.js").read_text(encoding="utf-8")
    manifest_modules = list(HOME_JS_MODULES)

    assert 'import homeModules from "./home-modules.json"' not in entry_js
    assert "home-modules.json" in entry_js
    assert manifest_modules[0] == "home-dom.js"
    assert manifest_modules[-1] == "home-bootstrap.js"


def test_homepage_shows_standby_ui() -> None:
    response_text = _load_index_html()

    assert 'id="activity-status"' in response_text
    assert 'activity-status" aria-live="polite" hidden' in response_text
    assert "activity-listening-indicator" in response_text
    assert "home-listening-questions.js" in (
        STATIC_DIR / "home-modules.json"
    ).read_text(encoding="utf-8")
    assert 'id="user-speech"' in response_text
    assert 'class="user-speech-text"' in response_text
    assert 'class="user-speech-label"' in response_text
    answer_index = response_text.index('id="answer-output"')
    user_speech_index = response_text.index('id="user-speech"')
    essence_index = response_text.index('class="essence-zone"')
    active_timers_index = response_text.index('id="active-timers"')
    active_stopwatches_index = response_text.index('id="active-stopwatches"')
    assert answer_index < user_speech_index < active_timers_index < active_stopwatches_index < essence_index
    assert 'id="commands-toggle"' in response_text
    assert 'id="debug-toggle-top"' in response_text
    assert 'class="footer-cluster"' not in response_text
    assert 'id="input-actions"' in response_text
    assert 'class="input-action-btn"' not in response_text
    assert 'id="status-meta-strip"' in response_text
    assert 'class="status-meta-stack"' in response_text
    assert 'class="nano-version status-meta-line' in response_text
    assert 'id="cpu-temp-chip"' in response_text
    assert 'id="cpu-temp-chip" class="cpu-temp-chip status-meta-line" hidden' in response_text
    assert 'id="weather-chip"' in response_text
    assert 'id="weather-chip" class="weather-chip status-meta-line" hidden' in response_text
    assert 'id="clock-chip"' in response_text
    assert 'class="clock-chip status-meta-line"' in response_text
    assert 'id="view-panel-hub"' in response_text
    assert 'data-hub-target="calendar"' in response_text


def test_clock_chip_integration() -> None:
    html_text = _load_index_html()
    bootstrap_js = (STATIC_DIR / "home-bootstrap.js").read_text(encoding="utf-8")
    dom_js = (STATIC_DIR / "home-dom.js").read_text(encoding="utf-8")
    css_text = _load_home_css()

    assert 'id="clock-chip"' in html_text
    assert "clockChip" in dom_js
    assert "startClockChip" in bootstrap_js
    assert "formatClockTime" in bootstrap_js
    assert ".clock-chip" in css_text


def test_weather_chip_integration() -> None:
    html_text = _load_index_html()
    weather_js = (STATIC_DIR / "home-weather.js").read_text(encoding="utf-8")
    activity_js = (STATIC_DIR / "home-activity.js").read_text(encoding="utf-8")
    dom_js = (STATIC_DIR / "home-dom.js").read_text(encoding="utf-8")
    css_text = _load_home_css()

    assert 'id="weather-chip"' in html_text
    assert "weatherChip" in dom_js
    assert "initWeatherOnce" in weather_js
    assert "applyWeather" in weather_js
    assert "reportBrowserLocationIfPossible" in weather_js
    assert "fetchAndApplyCurrentWeather" in weather_js
    assert 'nanoFetch("/api/location"' in weather_js
    assert 'nanoFetch("/api/weather/current")' in weather_js
    init_weather_fn = weather_js.split("async function initWeatherOnce", 1)[1].split("async function", 1)[0]
    assert "fetchAndApplyCurrentWeather" in init_weather_fn
    assert init_weather_fn.index("reportBrowserLocationIfPossible") < init_weather_fn.index(
        "fetchAndApplyCurrentWeather"
    )
    report_loc_fn = weather_js.split("async function reportBrowserLocationIfPossible", 1)[1].split(
        "async function fetchAndApplyCurrentWeather",
        1,
    )[0]
    assert "isSecureContext" in report_loc_fn
    assert "return;" not in init_weather_fn.split("weatherInitAttempted = true;", 1)[1].split(
        "reportBrowserLocationIfPossible",
        1,
    )[0]
    assert "data?.display" in weather_js
    assert "data.display" in weather_js
    assert "initWeatherOnce" in activity_js
    assert ".weather-chip" in css_text


def test_cpu_temperature_footer_integration() -> None:
    html_text = _load_index_html()
    metrics_js = (STATIC_DIR / "home-metrics.js").read_text(encoding="utf-8")
    activity_js = (STATIC_DIR / "home-activity.js").read_text(encoding="utf-8")
    dom_js = (STATIC_DIR / "home-dom.js").read_text(encoding="utf-8")
    css_text = _load_home_css()

    assert 'id="cpu-temp-chip"' in html_text
    assert "cpuTempChip" in dom_js
    assert "applySystemMetrics" in metrics_js
    assert "cpu_temperature_celsius" in metrics_js
    assert "SYSTEM_METRICS_POLL_MS" in metrics_js
    assert "syncSystemMetrics" in metrics_js
    assert "startSystemMetricsPolling" in metrics_js
    assert 'nanoFetch("/api/system/metrics")' in metrics_js
    assert "startSystemMetricsPolling" in activity_js
    assert ".cpu-temp-chip" in css_text
    assert ".cpu-temp-chip--warm" in css_text
    assert ".cpu-temp-chip--hot" in css_text


def test_favicon_asset_exists() -> None:
    favicon = STATIC_DIR / "favicon.svg"
    assert favicon.exists()
    assert favicon.read_text(encoding="utf-8").startswith("<svg")


def test_homepage_uses_remote_api_client() -> None:
    activity_js = _load_home_js()
    css_text = _load_home_css()
    html_text = _load_index_html()

    assert "./static/nano-api.js" in html_text
    assert "./static/nano-connection-health.js" in html_text
    assert "./static/nano-connection-thoughts.js" in html_text
    assert "./static/nano-connection-overlay.js" in html_text
    assert "./static/nano-connection-particles.js" in html_text
    assert html_text.index("nano-connection-particles.js") < html_text.index("nano-connection-overlay.js")
    assert "./static/nano-settings.js" in html_text
    assert "./static/nano-connection-overlay.css" in html_text
    assert 'type="importmap"' in html_text
    assert "three.module.min.js" in html_text
    assert "./static/nano-low-spec.js" in html_text
    assert html_text.index("nano-low-spec.js") < html_text.index("essence_visualizer.js")
    assert 'type="module" src="./static/essence_visualizer.js' in html_text
    assert "three.min.js" not in html_text
    assert "./static/home-entry.js" in html_text
    assert "./config.js" in html_text
    assert "nanoFetch" in activity_js
    assert "nanoEventSource" in activity_js
    assert "ensureApiConnection" in activity_js
    assert "handleVoiceTranscript" in activity_js
    assert 'id="commands-toggle"' in html_text
    assert "nano-debug-chrome" in html_text
    assert "debug-toggle-chip" in html_text
    assert ".user-speech" in css_text


def test_ui_does_not_run_legacy_wake_loop() -> None:
    activity_js = _load_home_js()

    assert "extractWakeCommand" not in activity_js
    assert "pauseRecognitionForSpeech" not in activity_js
    assert "listeningEnabled" not in activity_js
    assert "wakeAcknowledging" not in activity_js


def test_browser_voice_sends_text_to_pi() -> None:
    """Android manual check: tap to enable, hey nano + command; Pi STT via /api/voice/transcribe."""
    voice_js = _load_voice_js()
    activity_only_js = (STATIC_DIR / "home-activity.js").read_text(encoding="utf-8")
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    state_js = (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    dom_js = (STATIC_DIR / "home-dom.js").read_text(encoding="utf-8")
    debug_js = (STATIC_DIR / "home-debug.js").read_text(encoding="utf-8")
    activity_js = _load_home_js()

    assert "startWakeWordRecognition" in voice_js
    assert "extractVoiceCommandForSubmit" in voice_js
    assert "resolvePendingVoiceMessage" in voice_js
    assert "WAKE_WORD_PATTERN" in voice_js
    assert "WAKE_NAME_ONLY_PATTERN" in voice_js
    assert "WAKE_NAME_PREFIX_PATTERN" in voice_js
    assert "matchWakeWordPrefix" in voice_js
    assert "WAKE_NAME_ALIAS_PATTERNS" in voice_js
    assert "nanna" in voice_js
    assert "handleVoiceTranscript" in voice_js
    assert "connectBrowserMicrophone" in voice_js
    assert 'nanoFetch("/api/voice/transcribe"' in voice_js
    assert "usesAndroidPiStt" in voice_js
    assert 'nanoFetch("/api/voice/mode"' not in voice_js
    android_stt_only = (STATIC_DIR / "home-voice-android-stt.js").read_text(encoding="utf-8")
    assert 'nanoFetch("/api/voice/command"' not in android_stt_only
    assert "fetchSpokenWavBlob" in (STATIC_DIR / "home-voice-tts.js").read_text(encoding="utf-8")
    assert 'nanoFetch("/api/voice/command"' not in activity_only_js
    assert 'submitMessage(message, "voice")' in voice_js
    assert "SpeechRecognition" in voice_js
    assert "shouldUseRecognitionContinuous" in voice_js
    assert "beginRecognitionSession" in voice_js
    assert "speechRecognitionPrimedUntil" in voice_js
    assert "isSpeechRecognitionPrimed" in voice_js
    assert "shouldAcquireVoiceInputStream" in voice_js
    assert "connectBrowserMicrophoneIfEnabled" in activity_js
    assert "waitingForVoiceAnswer" in voice_js
    assert 'source === "voice"' in chat_js
    assert "acceptsVoiceWithoutWakeWord" in voice_js
    assert "armWakeCommandWindow" in voice_js
    assert "normalizeArmedVoiceCommand" in voice_js
    assert "isWakeWordOnlyMessage" in voice_js
    assert "waitingForWakeCommand" in state_js
    assert "isVoiceRecognitionSupported" in voice_js
    assert "handleVoiceInterim" in voice_js
    assert "schedulePendingVoiceSubmit" in voice_js
    assert "flushPendingVoiceSubmit" in voice_js
    assert "PENDING_VOICE_DEBOUNCE_MS" in voice_js
    assert "PENDING_VOICE_DEBOUNCE_ARMED_MS" in voice_js
    assert "resolvePendingVoiceDebounceMs" in voice_js
    assert "isAndroidKwsPrimaryWake" in voice_js
    assert "startAndroidKwsMonitor" in voice_js
    assert "normalizeWakeOnlyUtterance" in voice_js
    assert "normalizeWakeTranscriptForDetection" in voice_js
    android_stt_js = (STATIC_DIR / "home-voice-android-stt.js").read_text(encoding="utf-8")
    assert "ANDROID_IDLE_UTTERANCE_END_SILENCE_MS" in android_stt_js
    # Android command capture starts after wake ack (command phase), not at arm time.
    command_capture_fn = android_stt_js.split("function startAndroidCommandCapture", 1)[1].split(
        "function startAndroidArmedCommandListening",
        1,
    )[0]
    assert "commandPhaseCapture: true" in command_capture_fn
    schedule_armed_fn = android_stt_js.split("function scheduleAndroidArmedCommandCapture", 1)[
        1
    ].split("function startAndroidMediaRecorder", 1)[0]
    assert "usesAndroidPiStt()" in schedule_armed_fn
    media_recorder_fn = android_stt_js.split("function startAndroidMediaRecorder", 1)[1].split(
        "function shouldRunAndroidPiSttListening",
        1,
    )[0]
    assert "commandPhaseCapture" in media_recorder_fn
    assert "androidRecordingHeardSpeech = commandPhaseCapture" in media_recorder_fn
    assert "enterAndroidCommandPhase" in android_stt_js
    assert "androidAcceptsBareCommand" in android_stt_js
    assert "submitAndroidVoiceText" in android_stt_js
    recorder_stop_fn = android_stt_js.split("function onAndroidRecorderStop", 1)[1].split(
        "function resumeAndroidVadAfterCapture",
        1,
    )[0]
    assert "hasTranscribableAudio" in recorder_stop_fn
    assert "androidCaptureWakeArmed" in android_stt_js
    deliver_fn = android_stt_js.split("async function deliverAndroidTranscript", 1)[1].split(
        "async function finishAndroidRecording",
        1,
    )[0]
    assert "androidShouldUsePendingCommandPipeline" in deliver_fn
    assert "handleVoiceTranscript(raw)" in deliver_fn
    assert "submitAndroidVoiceText" not in deliver_fn
    assert "ANDROID_USE_VOICE_COMMAND_API" not in android_stt_js
    assert "resumeAndroidCommandPhaseAfterTranscribe" in android_stt_js
    assert "scheduleEnterAndroidCommandPhaseAfterWakeAck" in android_stt_js
    recorder_stop_fn = android_stt_js.split("function onAndroidRecorderStop", 1)[1].split(
        "function resumeAndroidVadAfterCapture",
        1,
    )[0]
    assert "captureWakeArmed" in recorder_stop_fn
    assert "resumeAndroidCommandPhaseAfterTranscribe" in recorder_stop_fn
    assert "isPostWakeVoiceSubmitEligible" in voice_js
    assert "refreshPostWakeVoiceSubmitEligibility" in voice_js
    arm_wake_fn = voice_js.split("function armWakeCommandWindow", 1)[1].split(
        "function shouldPlayWakeAckForTranscript",
        1,
    )[0]
    assert "refreshPostWakeVoiceSubmitEligibility" in arm_wake_fn
    resolve_msg_fn = voice_js.split("function resolvePendingVoiceMessage", 1)[1].split(
        "function isWakeWordOnlyUtterance",
        1,
    )[0]
    assert "androidAcceptsBareCommand" in resolve_msg_fn
    playback_js = (STATIC_DIR / "home-voice-playback.js").read_text(encoding="utf-8")
    finish_wake_fn = playback_js.split("function finishWakeAckPlayback", 1)[1].split(
        "async function playCachedWakeEarcon",
        1,
    )[0]
    assert "scheduleEnterAndroidCommandPhaseAfterWakeAck" in finish_wake_fn
    html_text = _load_index_html()
    assert "voice-wake-submit-sec" in html_text
    assert "voice-android-phase" in html_text
    assert "voice-last-submit" in html_text
    kws_js = (STATIC_DIR / "home-voice-kws.js").read_text(encoding="utf-8")
    kws_detect_fn = kws_js.split("function handleAndroidKwsDetection", 1)[1].split(
        "async function ensureAndroidKwsBridge",
        1,
    )[0]
    assert kws_detect_fn.index("armWakeCommandWindow") < kws_detect_fn.index("syncDebugNanoState")
    assert "VOICE_ANDROID_WEB_SPEECH_WAKE" not in voice_js
    assert "voice-stt-raw" in _load_index_html()
    assert "mergeVoiceTranscript" in voice_js
    assert "pendingVoiceBuffer" in voice_js
    assert "updatePendingVoiceBuffer" in voice_js
    try_interim_fn = voice_js.split("function handleVoiceInterim", 1)[1].split(
        "function releaseMicrophone",
        1,
    )[0]
    assert "handleVoiceTranscript" not in try_interim_fn
    handle_transcript_fn = voice_js.split("async function handleVoiceTranscript", 1)[1].split(
        "async function setVoiceModeEnabled",
        1,
    )[0]
    assert "updatePendingVoiceBuffer" in handle_transcript_fn
    assert "schedulePendingVoiceSubmit" in handle_transcript_fn
    assert "submitMessage" not in handle_transcript_fn
    flush_fn = voice_js.split("async function flushPendingVoiceSubmit", 1)[1].split(
        "function armWakeCommandWindow",
        1,
    )[0]
    assert 'submitMessage(message, "voice")' in flush_fn
    assert 'suspendWakeListening("request")' in flush_fn
    assert "syncWakeListening()" in flush_fn
    assert "resetAndroidVoiceSessionPhase" in flush_fn
    assert "shouldKeepRecognitionAliveDuringSubmit" not in voice_js
    assert "function syncWakeListening" in voice_js
    assert "function suspendWakeListening" in voice_js
    assert "function resumeWakeListening" in voice_js
    attempt_resume_fn = voice_js.split("function attemptResumeWakeWordListening", 1)[1].split(
        "function scheduleWakeWordRestart",
        1,
    )[0]
    assert "syncWakeListening()" in attempt_resume_fn
    assert "scheduleWakeWordRestart" not in attempt_resume_fn
    ensure_listen_fn = voice_js.split("function ensureDirectAnswerListening", 1)[1].split(
        "async function enterPresenceListenMode",
        1,
    )[0]
    assert "clearPendingVoiceBuffer" in ensure_listen_fn
    assert "attemptResumeWakeWordListening" in voice_js
    assert "restartWakeWordListening" in voice_js
    assert "clearDebugVoiceCapture" in debug_js
    assert "ensureWakeWordListeningActive" in voice_js
    assert "MOBILE_RECOGNITION_RESTART_MIN_MS" in voice_js
    assert "isAndroidVoiceDevice" in voice_js
    assert "isMobileVoiceDevice" in voice_js
    assert "usesAndroidVadListening" in voice_js
    assert "startVoiceVadMonitor" in voice_js
    assert "stopVoiceVadMonitor" in voice_js
    assert "stopAndroidVoiceCaptureIfNeeded" in voice_js
    assert "releaseAndroidMicForRecognition" not in voice_js
    assert "resumeAndroidVadListeningAfterRecognition" in voice_js
    begin_session_fn = voice_js.split("function beginRecognitionSession", 1)[1].split(
        "function startWakeWordRecognition",
        1,
    )[0]
    assert "usesAndroidPiStt" in begin_session_fn
    assert "startAndroidListeningFromSource" in begin_session_fn
    create_session_fn = voice_js.split("function createAndStartRecognitionSession", 1)[1].split(
        "function pauseWakeWordListening",
        1,
    )[0]
    assert "releaseAndroidMicForRecognition" not in create_session_fn
    assert "shouldUseRecognitionContinuous" in create_session_fn
    assert "new SpeechRecognition()" in create_session_fn
    onend_fn = create_session_fn.split("recognition.onend", 1)[1].split("const tryStartRecognition", 1)[0]
    assert "wakeWordRecognition = null" in onend_fn
    assert "usesAndroidVadListening" not in onend_fn
    assert "scheduleWakeWordRestart" not in onend_fn
    resume_vad_fn = voice_js.split("function resumeAndroidVadListeningAfterRecognition", 1)[1].split(
        "async function resumeAndroidMicAfterWakeAck",
        1,
    )[0]
    assert "ensureVoiceInputStream" in resume_vad_fn
    assert "syncWakeListening()" in resume_vad_fn
    sync_wake_fn = voice_js.split("function syncWakeListening", 1)[1].split(
        "function attemptResumeWakeWordListening",
        1,
    )[0]
    assert "isVoiceInputStreamActive" in sync_wake_fn
    assert "resumeAndroidVadListeningAfterRecognition" in sync_wake_fn
    assert "resumeAndroidMicAfterWakeAck" in voice_js
    assert "vadMonitorTick" not in voice_js
    assert "startWakeWordRecognitionFromVad" not in voice_js
    assert "startAndroidPiSttMonitor" in voice_js
    assert "isAndroidVoiceTranscribing" in voice_js
    assert "syncAndroidVoiceTranscribeUi" in voice_js
    tool_commands_js = _load_tool_commands_js()
    get_display_fn = tool_commands_js.split("function getDisplayState()", 1)[1].split(
        "function shouldSuppressControlsChrome",
        1,
    )[0]
    assert "isAndroidVoiceTranscribing" in get_display_fn
    try_interim_wake_fn = voice_js.split("function tryWakeWordOnInterim", 1)[1].split(
        "function shouldCaptureInterimVoice",
        1,
    )[0]
    assert "shouldPlayWakeAckForTranscript" in try_interim_wake_fn
    assert "expireWakeCommandWindowIfNeeded" in try_interim_wake_fn
    assert "acknowledgeWakeWordOnly" in try_interim_wake_fn
    assert "clearPendingVoiceBuffer" not in try_interim_wake_fn
    kws_js = (STATIC_DIR / "home-voice-kws.js").read_text(encoding="utf-8")
    kws_detect_fn = kws_js.split("function handleAndroidKwsDetection", 1)[1].split(
        "async function ensureAndroidKwsBridge",
        1,
    )[0]
    assert "expireWakeCommandWindowIfNeeded" in kws_detect_fn
    assert "isWakeCommandListenActive" in kws_detect_fn
    playback_js = (STATIC_DIR / "home-voice-playback.js").read_text(encoding="utf-8")
    immediate_wake_fn = playback_js.split("async function playImmediateWakeAckAudio", 1)[1].split(
        "async function playWakeAcknowledgment",
        1,
    )[0]
    assert "playWakeAckSpokenFallback" in immediate_wake_fn
    assert "shouldPreferPiWakeAckAudio" in playback_js
    assert "voiceAudio.play" in playback_js.split("async function playCachedWakeEarcon", 1)[1].split(
        "async function prefetchWakeAckAudioFromStatic",
        1,
    )[0]
    prefetch_wake_fn = playback_js.split("async function prefetchWakeAckAudio", 1)[1].split(
        "async function playWakeAckSpokenFallback",
        1,
    )[0]
    assert "shouldPreferPiWakeAckAudio" in prefetch_wake_fn
    assert "pushRecentVoiceSegment" in try_interim_fn
    bootstrap_js = (STATIC_DIR / "home-bootstrap.js").read_text(encoding="utf-8")
    startup_gesture_fn = bootstrap_js.split("async function handleStartupGesture", 1)[1].split(
        "window.addEventListener",
        1,
    )[0]
    assert startup_gesture_fn.index("maybeStartListeningAfterGesture") < startup_gesture_fn.index(
        "retryPendingEssenceArrivalSpeech"
    )
    assert startup_gesture_fn.index("retryPendingEssenceArrivalSpeech") < startup_gesture_fn.index(
        "retryPendingBootGreetingSpeech"
    )
    assert "any-pointer: coarse" in voice_js
    assert "connectBrowserMicrophoneIfEnabled" in voice_js
    assert "fromGesture" in voice_js
    should_acquire_fn = voice_js.split("function shouldAcquireVoiceInputStream", 1)[1].split(
        "async function ensureVoiceInputStream",
        1,
    )[0]
    android_acquire_fn = should_acquire_fn.split("isAndroidVoiceDevice", 1)[1].split(
        "isCoarsePointerDevice",
        1,
    )[0]
    assert "usesAndroidVadListening" in android_acquire_fn
    uses_vad_fn = voice_js.split("function usesAndroidVadListening", 1)[1].split(
        "function stopAndroidVoiceCaptureIfNeeded",
        1,
    )[0]
    assert "isAndroidVoiceDevice" in uses_vad_fn
    connect_mic_fn = voice_js.split("async function connectBrowserMicrophone", 1)[1].split(
        "async function connectBrowserMicrophoneIfEnabled",
        1,
    )[0]
    assert "deferGestureUiRefresh" in connect_mic_fn
    assert "syncWakeListening()" in connect_mic_fn
    assert "maybeStartListeningAfterGesturePromise" in playback_js
    tts_js = (STATIC_DIR / "home-voice-tts.js").read_text(encoding="utf-8")
    play_voice_fn = tts_js.split("async function playVoiceNow", 1)[1].rsplit("}", 1)[0]
    assert 'suspendWakeListening("speaking")' in play_voice_fn
    assert "fetchSpokenWavBlob" in play_voice_fn
    assert "return true" in play_voice_fn
    assert "return false" in play_voice_fn
    assert "restartWakeWordListening()" not in play_voice_fn
    gesture_fn = playback_js.split("function maybeStartListeningAfterGesture", 1)[1].split(
        "function pushVoiceLevelToEssence",
        1,
    )[0]
    assert "microphoneReady" in gesture_fn
    assert "isVoiceInputStreamActive" in gesture_fn
    assert "await primeAndroidVoiceCaptureFromGesture" in gesture_fn
    assert "beginRecognitionSession" in gesture_fn
    assert "primeVoiceRecognitionFromUserGesture" in voice_js
    assert "getDebugMobileRecognitionBackoff" in voice_js
    set_voice_mode_fn = (
        (STATIC_DIR / "home-voice-recognition.js").read_text(encoding="utf-8")
        .split("async function setVoiceModeEnabled", 1)[1]
        .split("function applyUnsupportedVoiceModeState", 1)[0]
    )
    assert "primeVoiceRecognitionFromUserGesture" in set_voice_mode_fn
    assert set_voice_mode_fn.index("primeVoiceRecognitionFromUserGesture") < set_voice_mode_fn.index(
        "await connectBrowserMicrophone"
    )
    return_wake_fn = playback_js.split("function returnToWakeDetection", 1)[1].split(
        "function answerNeedsYesNoConfirmation",
        1,
    )[0]
    assert "ensureWakeWordListeningActive" in return_wake_fn
    assert "restartWakeWordListening()" not in return_wake_fn
    assert "ensureMicrophonePermission" not in voice_js
    assert "getUserMedia" in voice_js
    assert "voiceInputStream" in voice_js
    assert "stopVoiceInputStream" in voice_js
    assert 'source !== "voice"' in chat_js.split("async function submitMessage", 1)[1].split("if (isSystemCommandId", 1)[0]


def test_voice_volume_loads_from_server() -> None:
    voice_js = _load_voice_js()

    assert "loadVoiceVolumeFromServer" in voice_js
    assert 'method: "PUT"' in voice_js.split("syncVoiceVolumeToServer", 1)[1].split("function setVoiceVolumeFromInput", 1)[0]
    load_volume_fn = voice_js.split("async function loadVoiceVolumeFromServer", 1)[1].split(
        "async function syncVoiceVolumeToServer",
        1,
    )[0]
    assert 'nanoFetch("/api/voice/volume"' in load_volume_fn
    assert "method:" not in load_volume_fn or "GET" not in load_volume_fn


def test_bootstrap_waits_for_api_connection() -> None:
    bootstrap_js = (STATIC_DIR / "home-bootstrap.js").read_text(encoding="utf-8")

    assert "ensureApiConnection" in bootstrap_js
    assert "completeStartupAfterConnection" in bootstrap_js
    assert "submitInputAnswer" in (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    assert "syncInputActions" in _load_tool_commands_js()
    assert "loadNanoVersionFromBackend" in bootstrap_js
    assert 'nanoFetch("/api/health")' in bootstrap_js


def test_connection_settings_in_commands_panel() -> None:
    html_text = _load_index_html()
    api_js = (STATIC_DIR / "nano-api.js").read_text(encoding="utf-8")
    settings_js = (STATIC_DIR / "nano-settings.js").read_text(encoding="utf-8")
    overlay_js = (STATIC_DIR / "nano-connection-overlay.js").read_text(encoding="utf-8")
    overlay_css = (STATIC_DIR / "nano-connection-overlay.css").read_text(encoding="utf-8")
    view_session_js = (STATIC_DIR / "home-view-session.js").read_text(encoding="utf-8")

    assert 'id="nano-connection-url"' in html_text
    assert 'id="nano-connection-key"' in html_text
    assert 'id="commands-panel-connection"' in html_text
    assert 'id="view-panel-connection"' in html_text
    assert "console-app__layout--connection" in html_text
    assert "view-modal-panel--connection-app" in view_session_js
    assert 'id="view-panel-voice"' in html_text
    assert 'id="view-panel-category-system"' in html_text
    assert 'id="commands-system-pinned-grid"' in html_text
    assert "SYSTEM_PINNED_UI_ACTIONS" in (
        STATIC_DIR / "home-tool-commands-data.js"
    ).read_text(encoding="utf-8")
    assert "renderSystemPinnedActions" in (STATIC_DIR / "home-tool-commands-render.js").read_text(
        encoding="utf-8"
    )
    assert "System diagnosis" in (STATIC_DIR / "home-tool-commands-data.js").read_text(encoding="utf-8")
    assert 'data-hub-target="connection"' in html_text
    assert 'data-hub-target="voice"' in html_text
    assert 'data-hub-target="category-system"' in html_text
    assert 'data-hub-target="category-interface"' not in html_text
    assert 'id="view-panel-category-interface"' not in html_text
    assert "HIDDEN_TOOL_CATEGORY_VIEW_NAMES" in (
        STATIC_DIR / "home-tool-commands-data.js"
    ).read_text(encoding="utf-8")
    assert "isHiddenToolCategoryView" in (STATIC_DIR / "home-tool-commands-render.js").read_text(
        encoding="utf-8"
    )
    assert 'id="connection-thought-stage"' in html_text
    assert 'id="connection-status-badge"' in html_text
    assert 'id="view-modal-subtitle"' in html_text
    assert "tool-category-panel-host" in html_text
    assert "ensureToolCommandsRendered" in _load_tool_commands_js()
    assert "refreshConnectionStatusBadge" in settings_js
    assert "connection-help" not in html_text
    assert "http://&lt;PI-IP&gt;:8080" in html_text
    assert "hailo-ollama" in settings_js
    assert "CORS_ALLOWED_ORIGINS" not in html_text
    assert "initConnectionSettings" in settings_js
    assert "validateConnectionUrl" in settings_js
    assert "Wrong API key" in api_js
    assert "NANO_WRONG_API_KEY_MESSAGE" in settings_js
    assert "openConnectionSettings" in settings_js
    assert "showConnectionOverlay" in settings_js
    assert "nano-connection-overlay" in overlay_js
    assert "showConnectionOverlay" in overlay_js
    assert "CONNECTION_PERSONALITY_MESSAGES" in overlay_js
    assert "startConnectionOverlayMessages" in overlay_js
    assert "REBOOT_OVERLAY_STEPS" not in overlay_js
    assert "nano-connection-retry" not in overlay_js
    assert "WAITING_MESSAGES" not in settings_js
    assert "initConnectionSettings" in view_session_js
    assert "body.nano-connection-active .view-modal" in overlay_css
    particles_js = (STATIC_DIR / "nano-connection-particles.js").read_text(encoding="utf-8")
    assert "startConnectionParticles" in particles_js
    assert "collapseConnectionParticles" in particles_js
    assert "waitConnectionParticleCycleComplete" in particles_js
    assert "setConnectionParticlesFailed" in particles_js
    assert "syncEssenceAmbientParticles" in particles_js
    assert "collapseEssenceAmbientParticles" in particles_js
    assert "releaseEssenceAmbientParticles" in particles_js
    assert "seedEssenceIdleParticle" in particles_js
    assert "stepConnectionDrift" in particles_js
    assert 'behavior: "idle"' in particles_js
    assert "essence-particles-canvas" in html_text
    assert "essence-particles-canvas" in (STATIC_DIR / "home-layout.css").read_text(encoding="utf-8")
    essence_js = (STATIC_DIR / "home-ui-essence.js").read_text(encoding="utf-8")
    assert "syncEssenceAmbientParticles" in essence_js
    assert "essenceAmbientRelease" in essence_js
    assert "essenceAmbientReleaseDelay" in essence_js
    assert "resolveEssenceBurstExpansion" in particles_js
    assert "burst-settle" in particles_js
    assert "burstDelayMs" in particles_js
    assert "releaseEssenceAmbientParticles" in essence_js
    assert "startConnectionParticles" in overlay_js
    assert "playConnectionOverlaySuccess" in overlay_js
    assert "decodeConnectionText" in overlay_js
    assert "nano-connection-particles" in overlay_js
    assert "nano-connection-loader-svg" not in overlay_js
    assert "nano-connection-arc" not in overlay_css
    assert ".nano-decode-glyph" in overlay_css
    assert "playConnectionOverlaySuccess" in settings_js
    assert "getStoredUrlValidationError" in settings_js
    assert "handleConnectionAuthFailure" in settings_js
    assert "isWrongApiKeyError" in settings_js
    assert "normalizeConnectionInputUrl" in settings_js
    assert "initCommandsRail" in _load_tool_commands_js()
    assert "setCommandsSection" in _load_tool_commands_js()
    assert 'id="view-modal-back"' in html_text
    assert "goBackViewSession" in view_session_js
    assert "viewReturnStack" in view_session_js
    assert "isSameOriginApiUrl" in api_js
    assert "normalizeStoredApiUrl" in api_js
    assert "migrateStoredApiUrl" in api_js


def test_connection_hardening() -> None:
    api_js = (STATIC_DIR / "nano-api.js").read_text(encoding="utf-8")
    settings_js = (STATIC_DIR / "nano-settings.js").read_text(encoding="utf-8")
    health_js = (STATIC_DIR / "nano-connection-health.js").read_text(encoding="utf-8")
    activity_js = (STATIC_DIR / "home-activity.js").read_text(encoding="utf-8")
    events_js = (STATIC_DIR / "home-events.js").read_text(encoding="utf-8")
    proxy_js = (Path(__file__).resolve().parents[1] / "functions" / "api" / "[[path]].js").read_text(
        encoding="utf-8"
    )

    assert "NANO_WRONG_API_KEY_MESSAGE" in api_js
    assert "isUnauthorizedResponse" in api_js
    assert "NANO_WRONG_API_KEY_MESSAGE" in settings_js
    assert "isUnauthorizedResponse(response)" in settings_js
    assert "getStoredUrlValidationError" in settings_js
    thoughts_js = (STATIC_DIR / "nano-connection-thoughts.js").read_text(encoding="utf-8")
    overlay_js = (STATIC_DIR / "nano-connection-overlay.js").read_text(encoding="utf-8")
    assert "showConnectionThoughts" in thoughts_js
    assert "nano-connection-thoughts" in overlay_js
    assert "describeConnectionReachabilityError" in health_js
    assert "compactConnectionMessage" in health_js
    assert "getBlockingHealthFailures" in health_js
    assert "python_packages" in health_js
    assert "classifyConnectionError" in settings_js
    assert "CONNECTION_PROBE_INTERVAL_MS" in settings_js
    assert "CONNECTION_PROBE_FAILS_FOR_DIAGNOSIS" in settings_js
    assert "surfaceOverlayProbeThought" in thoughts_js
    assert "presentConnectionProbeDiagnosis" in settings_js
    assert "isUnauthorizedResponse(response)" in activity_js
    assert "NANO_WRONG_API_KEY_MESSAGE" in activity_js
    assert "closeActivityEventSource();" in events_js.split("source.onerror = () => {", 1)[1]
    assert "86.60.218.175" not in proxy_js
    assert "NANO_API_ORIGIN environment variable is required" in proxy_js


def test_in_flight_task_cancel_phrases_and_abort() -> None:
    state_js = (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    voice_pending_js = (STATIC_DIR / "home-voice-pending.js").read_text(encoding="utf-8")
    voice_recognition_js = (STATIC_DIR / "home-voice-recognition.js").read_text(encoding="utf-8")

    assert "IN_FLIGHT_TASK_CANCEL_PHRASES" in state_js
    assert "isCancelInFlightTaskPhrase" in state_js
    assert "cancelInFlightBackendTask" in state_js
    assert "tryCancelInFlightBackendTaskFromMessage" in state_js
    assert "activeChatAbortController" in state_js
    assert "clearBackendProcessingNoticeTimer" in state_js.split(
        "async function cancelInFlightBackendTask", 1
    )[1].split("async function tryCancelInFlightBackendTaskFromMessage", 1)[0]
    assert "returnToWakeDetection" in state_js.split("async function cancelInFlightBackendTask", 1)[
        1
    ].split("async function tryCancelInFlightBackendTaskFromMessage", 1)[0]

    cancel_set = state_js.split("const IN_FLIGHT_TASK_CANCEL_PHRASES = new Set([", 1)[1].split("]);", 1)[
        0
    ]
    assert '"never mind"' in cancel_set
    assert '"forget it"' in cancel_set
    cancel_fn = state_js.split("function isCancelInFlightTaskPhrase(message)", 1)[1].split(
        "function beginChatAbortController", 1
    )[0]
    assert "IN_FLIGHT_TASK_CANCEL_PHRASES.has(lowered)" in cancel_fn

    post_block = chat_js.split("async function postAgentChatBody", 1)[1].split(
        "async function sendChatRequest", 1
    )[0]
    assert "activeChatAbortController.signal" in post_block

    submit_block = chat_js.split("async function submitMessage", 1)[1].split("async function", 1)[0]
    assert "isCancelInFlightTaskPhrase" in submit_block
    assert "chatAbortRequestedByUser" in submit_block

    assert "tryCancelInFlightBackendTaskFromMessage" in voice_pending_js
    assert "tryCancelInFlightBackendTaskFromMessage" in voice_recognition_js


def test_backend_processing_still_working_notice() -> None:
    state_js = (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")

    assert "BACKEND_PROCESSING_NOTICE_MS = 10000" in state_js
    assert "DEFAULT_PROCESSING_STILL_WORKING_POOL" in state_js
    assert "pickProcessingStillWorkingNotice" in state_js
    assert "beginBackendProcessingNoticeTimer" in state_js
    assert "clearBackendProcessingNoticeTimer" in state_js
    assert "showBackendProcessingStillWorkingNotice" in state_js
    assert "processingStillWorkingPool" in state_js

    pool_section = state_js.split("const DEFAULT_PROCESSING_STILL_WORKING_POOL = [", 1)[1].split(
        "];", 1
    )[0]
    lines = re.findall(r'"([^"]+)"', pool_section)
    assert len(lines) == 25
    assert len(set(lines)) == 25

    pick_fn = state_js.split("function pickProcessingStillWorkingNotice()", 1)[1].split(
        "function clearBackendProcessingNoticeTimer", 1
    )[0]
    assert "lastProcessingStillWorkingNotice" in pick_fn
    assert "while (pick === lastProcessingStillWorkingNotice)" in pick_fn

    send_block = chat_js.split("async function sendChatRequest", 1)[1].split("async function finalizeChatRequest", 1)[0]
    assert "beginBackendProcessingNoticeTimer" in send_block
    assert "clearBackendProcessingNoticeTimer" in send_block
    assert "} finally {" in send_block


def test_task_start_acknowledgment() -> None:
    state_js = (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    voice_js = _load_voice_js()
    ui_js = _load_ui_js()

    assert "TASK_ACK_POOL" in state_js
    assert "pickTaskAck" in state_js
    pool_section = state_js.split("const DEFAULT_TASK_ACK_POOL = [", 1)[1].split("];", 1)[0]
    assert pool_section.count('"') // 2 >= 10
    assert "receivedAckPool" in state_js
    assert "isTaskAck: true" in chat_js
    assert "pickTaskAck()" in chat_js
    assert "forcePlayback" in voice_js
    assert "skipAnswerUpdate" in voice_js
    assert "resumeVoiceAudioContext" in voice_js
    assert "isTaskAck" in ui_js
    assert 'dataset.taskAck = "true"' in ui_js
    assert 'answerOutput.dataset.taskAck === "true"' in ui_js.split("function startWorkingResponse()")[1]


def test_working_state_hides_generic_progress_status() -> None:
    ui_js = _load_ui_js()
    events_js = (STATIC_DIR / "home-events.js").read_text(encoding="utf-8")
    should_show_fn = ui_js.split("function shouldShowActivityStatus()", 1)[1].split(
        "function isBaseAnswerContent", 1
    )[0]
    assert 'getDisplayState() === "working"' in should_show_fn
    assert "return false" in should_show_fn
    assert "isGenericWorkingProgressCopy" in events_js


def test_reboot_restart_reconnect_helpers() -> None:
    activity_js = _load_home_js()
    reconnect_js = (STATIC_DIR / "home-reconnect.js").read_text(encoding="utf-8")
    api_js = (STATIC_DIR / "nano-api.js").read_text(encoding="utf-8")
    voice_js = _load_voice_js()
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    entry_js = (STATIC_DIR / "home-entry.js").read_text(encoding="utf-8")

    assert "waitForNano" in api_js
    assert "beginConnectionRecovery" in reconnect_js
    assert "REBOOT_MIN_RESTORE_MS" in reconnect_js
    assert "20_000" in reconnect_js
    assert "showConnectionOverlay" in reconnect_js
    assert "beginNanoReconnect" in reconnect_js
    assert "reboot_pi" in reconnect_js
    assert "restart_nano" in reconnect_js
    assert "answerNeedsYesNoConfirmation" in voice_js
    assert "handleSystemCommandResponse" in reconnect_js
    assert "home-modules.json" in entry_js
    assert "home-reconnect.js" in (STATIC_DIR / "home-modules.json").read_text(encoding="utf-8")
    assert "reconnectInProgress" in activity_js
    assert "pendingSystemCommandId" in activity_js
    assert "reboot_confirmation" in voice_js
    assert "service_restart_confirmation" in voice_js
    assert "pickSystemCommandConfirmation" not in reconnect_js
    assert "resolveSystemCommandConfirmation" not in reconnect_js
    assert "DEFAULT_REBOOT_CONFIRMATION_POOL" not in reconnect_js
    assert "DEFAULT_RESTART_CONFIRMATION_POOL" not in reconnect_js
    assert "resolveSystemCommandConfirmation(" not in chat_js
    assert "answerText: data.content" in chat_js


def test_boot_state_sync() -> None:
    activity_js = (STATIC_DIR / "home-activity.js").read_text(encoding="utf-8")
    boot_js = (STATIC_DIR / "home-boot.js").read_text(encoding="utf-8")
    greeting_js = (STATIC_DIR / "home-greeting.js").read_text(encoding="utf-8")
    events_js = (STATIC_DIR / "home-events.js").read_text(encoding="utf-8")
    state_js = (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    reconnect_js = (STATIC_DIR / "home-reconnect.js").read_text(encoding="utf-8")
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    modules = json.loads((STATIC_DIR / "home-modules.json").read_text(encoding="utf-8"))

    assert "home-boot.js" in modules
    assert "syncBootState" in boot_js
    assert "applyBootCompleteUI" in boot_js
    assert "nano_boot_id" in state_js
    assert "LEGACY_BOOT_ID_KEY" in state_js
    assert "LAST_BOOT_ID_KEY" in state_js
    assert "pollStatusUntilBootIdChanges" in boot_js
    assert "pollStatusUntilServiceRestart" in boot_js
    assert "captureRestartBaseline" in boot_js
    assert "clearTransientUIState" in boot_js
    assert "realReboot" in boot_js
    assert "reboot_pending" in boot_js
    assert "restart_pending" in boot_js
    assert "rebootPendingFromStatus" in state_js
    assert "restartPendingFromStatus" in state_js
    assert "restartBaselineBootId" in state_js
    assert "rebootBaselineBootId" in state_js
    assert "await syncBootState(snapshot)" in activity_js
    assert "options.bootKey" in greeting_js
    assert "rebootPendingFromStatus" in events_js
    assert "restartPendingFromStatus" in events_js
    assert "beginNanoReconnect" in events_js
    assert "waitForRebootRecovery" in boot_js
    assert "pollStatusUntilBootIdChanges" in boot_js
    assert "waitForRebootRecovery" in reconnect_js
    assert "pollStatusUntilServiceRestart" in reconnect_js
    assert "captureRestartBaseline" in reconnect_js
    assert "playSystemCommandVoiceAck" in reconnect_js
    assert "playSystemCommandVoiceAck" in chat_js
    assert "resolvePendingReconnectKind" in reconnect_js
    assert "isSystemCommandGlitchResponse" in reconnect_js
    assert "pendingReconnectKind" in chat_js
    assert "clearAnswerOutput" in reconnect_js
    assert "restartBaselineBootId" in reconnect_js
    assert "boot.restart_pending === false" in boot_js
    assert "sawHealthGap" not in boot_js
    assert "restartPendingFromStatus" in chat_js
    assert 'beginNanoReconnect("restart_nano")' in chat_js
    assert 'connectionOverlayMode === "restarting"' in events_js
    assert "pickSystemCommandConfirmation" not in reconnect_js


def test_pending_confirmation_kinds() -> None:
    tool_commands_js = _load_tool_commands_js()
    greeting_js = (STATIC_DIR / "home-greeting.js").read_text(encoding="utf-8")
    voice_js = _load_voice_js()

    assert "reboot_confirmation" in tool_commands_js
    assert "service_restart_confirmation" in tool_commands_js
    assert "VOICE_YES_NO_PENDING_KINDS" in tool_commands_js
    assert "BUTTON_YES_NO_PENDING_KINDS" in tool_commands_js
    assert "reboot_confirmation" not in tool_commands_js.split("BUTTON_YES_NO_PENDING_KINDS = new Set([", 1)[1].split("]);", 1)[0]
    assert "service_restart_confirmation" not in tool_commands_js.split("BUTTON_YES_NO_PENDING_KINDS = new Set([", 1)[1].split("]);", 1)[0]
    assert "PENDING_SYSTEM_COMMAND_KINDS" in greeting_js
    assert 'reboot_confirmation: "reboot_pi"' in greeting_js
    assert 'service_restart_confirmation: "restart_nano"' in greeting_js
    assert "VOICE_YES_NO_PENDING_KINDS.has(kind)" in greeting_js
    assert "reboot_confirmation:" in voice_js
    assert "service_restart_confirmation:" in voice_js


def test_confused_reply_styling() -> None:
    ui_js = _load_ui_js()
    css_text = _load_home_css()

    assert "isConfusedReply" in ui_js
    assert "dataset.confused" in ui_js
    assert "data-confused" in css_text


def test_improvement_plans_removed() -> None:
    activity_js = _load_home_js()
    html_text = _load_index_html()
    css_text = _load_home_css()

    assert not (STATIC_DIR / "home-plans.js").exists()
    assert "home-plans.js" not in (STATIC_DIR / "home-entry.js").read_text(encoding="utf-8")
    assert "improvement-plans" not in activity_js
    assert "loadPlans" not in activity_js
    assert "nano-panel-plans" not in html_text
    assert ".plan-card" not in css_text


def test_confirmation_answer_clears_waiting_state() -> None:
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    voice_js = _load_voice_js()
    greeting_js = (STATIC_DIR / "home-greeting.js").read_text(encoding="utf-8")

    assert 'confirmationAnswer: true' in chat_js
    assert "inputAnswer: true" in chat_js
    assert "isConfirmationAnswer" in chat_js
    assert "suppressPendingRearm" in chat_js
    assert "resetStandbySnapshot()" in chat_js
    assert "returnToWakeDetection()" in chat_js
    assert "renderState();" in voice_js.split("function returnToWakeDetection(", 1)[1]
    assert "suppressPendingRearm" in greeting_js


def test_pending_input_actions() -> None:
    ui_js = _load_tool_commands_js()
    bootstrap_js = (STATIC_DIR / "home-bootstrap.js").read_text(encoding="utf-8")
    html_text = _load_index_html()

    assert 'id="input-actions"' in html_text
    assert "TIMER_DURATION_INPUT_ACTIONS" in ui_js
    assert "GENERIC_INPUT_ACTIONS" in ui_js
    tool_data = (STATIC_DIR / "home-tool-commands-data.js").read_text(encoding="utf-8")
    assert "const GENERIC_INPUT_ACTIONS = [];" in tool_data
    assert "Type answer" not in tool_data
    assert 'currentAnswerPendingKind !== "light_level"' in ui_js
    assert "skipRoomLightFollowUpGate" in (STATIC_DIR / "home-room-light.js").read_text(encoding="utf-8")
    assert "getInputActionsForCurrentState" in ui_js
    assert "syncInputActions" in ui_js
    assert "data-input-action" in bootstrap_js
    assert "submitInputAnswer" in bootstrap_js
    assert "open_keyboard" in bootstrap_js
    assert "timer_duration" in ui_js
    assert "note_selection" not in ui_js
    assert "note_name" not in ui_js
    assert "FREE_TEXT_PENDING_KINDS" not in ui_js
    assert "normalizePendingOptions" not in ui_js


def test_keyboard_compose_gesture() -> None:
    modules = json.loads((STATIC_DIR / "home-modules.json").read_text(encoding="utf-8"))
    gesture_js = (STATIC_DIR / "home-keyboard-gesture.js").read_text(encoding="utf-8")
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    layout_css = (STATIC_DIR / "home-layout.css").read_text(encoding="utf-8")
    chrome_js = (STATIC_DIR / "home-ui-chrome.js").read_text(encoding="utf-8")
    answer_js = (STATIC_DIR / "home-ui-answer.js").read_text(encoding="utf-8")

    materialize_js = (STATIC_DIR / "home-nano-materialize.js").read_text(encoding="utf-8")
    view_session_js = (STATIC_DIR / "home-view-session.js").read_text(encoding="utf-8")
    components_css = (STATIC_DIR / "home-components.css").read_text(encoding="utf-8")
    html_text = _load_index_html()

    assert "home-nano-materialize.js" in modules
    assert "home-nano-arrival.js" in modules
    assert modules.index("home-nano-materialize.js") < modules.index("home-nano-arrival.js")
    assert modules.index("home-nano-arrival.js") < modules.index("home-view-session.js")
    assert "home-keyboard-gesture.js" in modules
    assert 'id="nano-materialize-canvas"' in html_text
    assert "NANO_MATERIALIZE_PRESETS" in materialize_js
    assert "resolveNanoMaterializeConfig" in materialize_js
    assert "registerNanoMaterializePreset" in materialize_js
    assert "playNanoMaterialize" in materialize_js
    assert "playNanoMaterializeEffect" in materialize_js
    assert "playKeyboardComposeEffect" in materialize_js
    assert '"keyboard-compose"' in materialize_js
    assert '"hub-sequence"' in materialize_js
    assert '"hub-tile-compose"' in materialize_js
    assert "hubComposeSustain" in materialize_js
    assert "HUB_TILE_DECOMPOSE_JITTER_LANES" in materialize_js
    assert "HUB_TILE_DECOMPOSE_STAGGER_STEP" in materialize_js
    assert "shuffleHubComposeTiles" in materialize_js
    assert "applyHubDecomposeTimingJitter" in materialize_js
    assert "HUB_TILE_COMPOSE_MAX_ACTIVE" in materialize_js
    assert "HUB_TILE_COMPOSE_MIN_CADENCE_MS" in materialize_js
    assert "resolveHubComposeCadenceMs" in materialize_js
    assert "assignHubComposeStartMs" in materialize_js
    assert "createHubComposeJobs" in materialize_js
    assert "drawHubTileComposeFrame" in materialize_js
    assert "resolveHubComposeForwardProgress" in materialize_js
    assert "hubTileComposeShouldUnveil" in materialize_js
    assert "for (const entry of tileOrder)" not in materialize_js
    assert "HUB_TILE_COMPOSE_BATCH_SIZE" not in materialize_js
    assert "hubComposeIconRevealReady" not in materialize_js
    assert '"essence-arrival"' in materialize_js
    assert "converge-orb-form" in materialize_js
    assert "screen-bottom" in materialize_js
    assert "particle.converge" in materialize_js
    assert "manageEssencePresent" in materialize_js
    assert "collapseEssenceAmbientParticles" in materialize_js
    assert "collapseAmbientParticles" in materialize_js
    assert "releaseAmbientParticles" in materialize_js
    assert "essenceAmbientRelease" in materialize_js
    assert "playNanoEssenceArrivalIntro" in materialize_js
    assert "sampleEssenceCoreTargetPoint" in materialize_js
    assert "essenceCoreSpin" in materialize_js
    assert "convergeTarget" in materialize_js
    assert "drawEssenceArrivalFrame" in materialize_js
    assert "drawEssenceArrivalAtmosphere" in materialize_js
    assert "NANO_ESSENCE_ARRIVAL_TOTAL_MS" in materialize_js
    arrival_js = (STATIC_DIR / "home-nano-arrival.js").read_text(encoding="utf-8")
    assert "maybePlayNanoEssenceArrivalIntro" in arrival_js
    assert "Here I am." in arrival_js
    assert "How can I be of assistance?" in arrival_js
    assert "finishEssenceArrivalCopy" in arrival_js
    assert "nano-essence-welcome-visible" in arrival_js
    assert "isEssenceArrivalSuppressingCopy" in arrival_js
    assert "presentEssenceArrivalLine" in arrival_js
    assert "forcePlayback: true" in arrival_js
    assert "replayPendingEssenceArrivalSpeech" in arrival_js
    assert "onRevealComplete" in (STATIC_DIR / "home-ui-answer.js").read_text(encoding="utf-8")
    assert "nano-essence-welcome-visible" in layout_css
    bootstrap_js = (STATIC_DIR / "home-bootstrap.js").read_text(encoding="utf-8")
    assert "initAppWithEssenceArrival" in bootstrap_js
    init_arrival_fn = bootstrap_js.split("async function initAppWithEssenceArrival", 1)[1].split(
        "async function completeStartupAfterConnection",
        1,
    )[0]
    assert "fetchVoiceStatus" in init_arrival_fn
    assert init_arrival_fn.index("fetchVoiceStatus") < init_arrival_fn.index(
        "maybePlayNanoEssenceArrivalIntro"
    )
    assert "beginNanoEssenceArrivalChrome" in bootstrap_js
    assert "nano-essence-arriving" in layout_css
    assert '"slot"' in materialize_js
    assert "unifiedStream" in materialize_js
    assert "hubOrbitForm" in materialize_js
    assert "computeHubOrbitFormKinematics" in materialize_js
    assert "streamChaos" in materialize_js
    assert "hubOrbitHandoff" in materialize_js
    assert "hubContinuousStream" in materialize_js
    assert "HUB_ORBIT_LEFT_ANGLE" in materialize_js
    assert "HUB_ORBIT_ATTACH_ANGLE" in materialize_js
    assert "hubEssenceOccludeFactor" in materialize_js
    assert "anchorHubEmitToNanoCore" in materialize_js
    assert "hubEmitFromCore" in materialize_js
    assert '"bearing"' in materialize_js.split('"hub-tile-compose"', 1)[1]
    assert "MATERIALIZE_PARTICLE_COUNT" in materialize_js
    assert "consumePendingViewLaunchIconRect" in view_session_js
    assert "playAppSectionCloseSequence" in materialize_js
    assert "runAppSectionCloseIfNeeded" in view_session_js
    assert "dismissNanoMaterializeCanvas" in materialize_js
    assert "hideAllViewPanels" in view_session_js
    assert '"app-section-open"' in materialize_js
    assert '"app-section-close"' in materialize_js
    assert "resolveSectionPanelSeedRect" in materialize_js
    assert 'distribution: "fill"' in materialize_js.split('"app-section-open"', 1)[1].split(
        '"essence-arrival"', 1
    )[0]
    assert "launchIconRect" in view_session_js
    assert "viewPanelTether" in materialize_js
    assert "view-modal--particle-compose" in components_css
    assert "view-modal--section-open" in components_css
    assert "view-section-opening" in layout_css
    assert "view-section-closing" in layout_css
    assert "hub-apps-stage--switching" in components_css
    assert "playHubTileComposeSequence" in materialize_js
    assert "playHubTileDecomposeSequence" in materialize_js
    assert "drawHubTileDecomposeFrame" in materialize_js
    assert "HUB_TILE_DECOMPOSE_STAGGER_SPAN_MS" in materialize_js
    assert "assignHubDecomposeDelays" in materialize_js
    assert "createHubDecomposeJobs" in materialize_js
    assert "hubTileDecomposeFlashProgress" in materialize_js
    assert "hubReturnToNanoCore" in materialize_js
    assert "hubReturnOrbitWhirl" in materialize_js
    assert "resolveHubReturnOrbitSpin" in materialize_js
    assert "resolveHubReturnRingSpinAngle" in materialize_js
    assert "hubDecomposeOrbitSpin" in materialize_js
    assert "softenHubDecomposeTileConfig" not in materialize_js
    assert "HUB_DECOMPOSE_NANO_CORE_PULL" in materialize_js
    assert "HUB_OPEN_LINE" in view_session_js
    assert "Regenerating user interface." in view_session_js
    assert "announceHubOpenLine" in view_session_js
    assert "shouldSuppressMenuOpenSpeech" in view_session_js
    assert "shouldSkipHubTileComposeAnimation" in view_session_js
    assert "isLowSpecModeEnabled" in view_session_js
    assert "playHubTileComposeSequence" in view_session_js
    assert "playHubTileDecomposeSequence" in view_session_js
    assert "dissolveHubMaterializeTile" in view_session_js
    assert "collapseHubMaterializeTile" not in view_session_js
    assert "runHubCloseDecomposeIfNeeded" in view_session_js
    assert "view-hub-closing" in components_css
    assert "view-hub-releasing" in components_css
    assert "view-modal--hub-closing" in view_session_js
    assert "hideHubAppsGridForCloseOutro" in view_session_js
    assert "beginHubCloseShellFade" in view_session_js
    assert "endViewSessionForHubRelease" in view_session_js
    assert "view-hub-releasing" in view_session_js
    assert "preserveLastFrame" in materialize_js
    particles_js = (STATIC_DIR / "nano-connection-particles.js").read_text(encoding="utf-8")
    assert "view-hub-releasing" in particles_js
    assert "hub-apps-stage--particles-only" in components_css
    assert "view-modal--instant-dismiss" in components_css
    assert "collectHubTileTargetRects" in view_session_js
    assert "hub-materialize-target--departed" in components_css
    assert "hub-materialize-target--revealed" not in components_css
    assert "essence-zone--nano-present" in materialize_js
    assert "clearEssenceNanoPresent" in materialize_js
    assert "essence-zone--nano-recessed" in materialize_js
    assert "orb-form" in materialize_js
    assert "drawOrbMaterializeBloom" in materialize_js
    assert "hub-app-icon--formed" in view_session_js
    assert "unveilHubMaterializeTile" in view_session_js
    assert "hub-icon-commit" in components_css
    assert "hub-compose-ring-spin" not in components_css
    assert 'ghost: { style: "ring"' in materialize_js.split('"hub-tile-compose"', 1)[1]
    bloom_idx = materialize_js.index("async function runHubTileMaterializeBloom")
    assert "drawOrbMaterializeBloom" in materialize_js[bloom_idx : bloom_idx + 2200]
    decompose_draw_idx = materialize_js.index("function drawHubTileDecomposeFrame")
    assert "drawOrbMaterializeBloom" in materialize_js[decompose_draw_idx : decompose_draw_idx + 1600]
    assert "HUB_STREAM_VISIBILITY_BOOST" in materialize_js
    assert "runHubTileMaterializeBloomBatch" not in materialize_js
    assert "essence-zone--nano-present" in layout_css
    assert "body.view-hub-active .top-zone .response-zone" in layout_css
    assert "view-modal--composing" in components_css
    assert ".essence-zone" in gesture_js
    assert "dismissHubFromEssenceClick" in gesture_js
    assert "dismissHubFromEssenceClick" in view_session_js
    assert "handleViewModalCloseRequest" in view_session_js
    assert "presentHubShellInstantly" in view_session_js
    assert 'showViewPanel("hub")' in view_session_js
    assert "resetViewModalPanelChrome" in view_session_js
    assert "body.view-hub-active .view-modal.open .hub-panel" in components_css
    assert "openKeyboardPanel" in gesture_js
    assert "maybeStartListeningAfterGesture" in gesture_js
    assert "DOUBLE_CLICK_MS" in gesture_js
    assert "DOUBLE_CLICK_MS_TOUCH" in gesture_js
    assert "DOUBLE_CLICK_MAX_DIST_PX" in gesture_js
    assert '"pointerdown"' in gesture_js
    open_keyboard_fn = chrome_js.split("async function openKeyboardPanel", 1)[1].split(
        "function closeKeyboardPanel",
        1,
    )[0]
    assert "messageBox.focus" in open_keyboard_fn
    assert "isCoarsePointerDevice" in open_keyboard_fn
    assert "skipMaterialize" in open_keyboard_fn
    assert "keyboard-composer" in layout_css
    assert "keyboard-panel--handoff" in layout_css
    assert 'class="keyboard-composer-input"' in html_text
    assert "caret-color" in layout_css
    assert "keyboard-composer-input" in layout_css
    assert "var(--font-display)" in layout_css.split("keyboard-composer-input", 1)[1].split(".keyboard-composer-send", 1)[0]
    assert 'placeholder=' not in html_text.split('id="message"')[1].split("></textarea>", 1)[0]
    assert "playKeyboardComposeEffect" in chrome_js
    assert "You can type now." in chrome_js
    assert "announceKeyboardReady" in chrome_js
    assert 'await submitMessage(message, "text")' in chat_js
    assert "closeKeyboardPanel();" in chat_js.split("async function sendMessage", 1)[1].split("async function acknowledgeRequest", 1)[0]
    assert "function openKeyboardPanel" not in answer_js


def test_voice_pending_answer_clears_waiting_state() -> None:
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    greeting_js = (STATIC_DIR / "home-greeting.js").read_text(encoding="utf-8")

    submit_fn = chat_js.split("async function submitMessage", 1)[1].split("async function stopActiveStopwatch", 1)[0]
    context_fn = chat_js.split("function buildSubmitMessageContext", 1)[1].split("function prepareSubmitMessageState", 1)[0]
    assert "isVoicePendingAnswer" in context_fn
    follow_up_fn = chat_js.split("async function handleChatVoiceFollowUp", 1)[1].split("async function submitMessage", 1)[0]
    assert "returnToWakeDetection();" in follow_up_fn.split("if (isWaitingForUserAnswer())", 1)[1]
    assert "ensureDirectAnswerListening();" not in follow_up_fn.split("if (isWaitingForUserAnswer())", 1)[1].split(
        "if (!shouldSpeak)", 1
    )[0]

    pending_fn = greeting_js.split("function applyPendingSnapshot", 1)[1]
    clear_pending_fn = greeting_js.split("function clearPendingState", 1)[1].split("function applyPendingSnapshot", 1)[0]
    assert "waitingForVoiceAnswer = false" in clear_pending_fn
    assert "clearPendingState();" in pending_fn
    assert "currentInputKind = null" in clear_pending_fn


def test_timer_tool_command_helpers() -> None:
    ui_js = _load_tool_commands_js()
    ui_commands_js = _load_ui_commands_js()
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    voice_js = _load_voice_js()
    api_js = (STATIC_DIR / "home-timer-api.js").read_text(encoding="utf-8")
    flow_js = (STATIC_DIR / "home-timer-flow.js").read_text(encoding="utf-8")
    manifest_modules = list(HOME_JS_MODULES)

    assert "home-timer-flow.js" in manifest_modules
    assert manifest_modules.index("home-timer-flow.js") < manifest_modules.index("home-chat.js")

    assert "resolveToolCommandMessage" in ui_js
    assert "isTimerToolCommand" in ui_js
    assert 'return "Start a timer"' in ui_js
    assert "handleTimerToolCommand" in flow_js
    assert "EXCLUDED_TOOL_COMMAND_IDS" in ui_js
    assert 'source !== "command"' in chat_js
    assert "commitDurationSeconds" in chat_js
    assert "handleTimerUserMessage" in chat_js
    assert "tryArmCountdownFromMessage" not in chat_js
    assert "createCountdownTimer" in api_js
    assert '"/api/timers"' in api_js
    assert "duration_seconds" in api_js
    assert "Upgrade nano-core" in api_js
    assert "commitDurationSeconds" in flow_js
    assert "startCountdownFromDuration" in flow_js
    assert "isBareTimerStartMessage" in flow_js
    assert "normalizeTimerStartIntentText" in flow_js
    assert "enrichCountdownTimerFromDuration" in flow_js
    assert "applyCreatedCountdownTimer" in flow_js
    submit_fn = chat_js.split("async function submitMessage", 1)[1].split(
        "async function stopActiveStopwatch", 1
    )[0]
    submit_fast_path = submit_fn.split("prepareSubmitMessageState", 1)[0]
    assert "handleTimerUserMessage" in submit_fast_path
    assert "handleStopwatchUserMessage" in submit_fast_path
    assert "beginLocalTimerDurationPrompt" not in submit_fast_path
    assert "isStopwatchToolCommand" in ui_js
    assert "handleStopwatchToolCommand" in flow_js
    assert "createStopwatch" in api_js
    assert '"/api/stopwatches"' in api_js
    assert "commitStopwatchStart" in flow_js
    assert "stopwatchCreateInFlight" in flow_js
    assert "client_started_at_ms" in flow_js
    commit_stopwatch_fn = flow_js.split("async function commitStopwatchStart", 1)[1].split(
        "async function handleStopwatchUserMessage", 1
    )[0]
    assert "postTimerAgentCommandSilently" not in commit_stopwatch_fn
    assert "requestInFlight" not in commit_stopwatch_fn
    assert "submitMessage" not in commit_stopwatch_fn
    assert "stopwatchCreateInFlight" in voice_js
    shared_js = (STATIC_DIR / "home-timer-shared.js").read_text(encoding="utf-8")
    assert "isPlausibleStopwatchStartMs" in shared_js
    assert "resolveTimerStartedAtMs" in shared_js
    stopwatches_js = (STATIC_DIR / "home-stopwatches.js").read_text(encoding="utf-8")
    is_stopped_fn = stopwatches_js.split("function isStopwatchStopped", 1)[1].split("function stopLocalStopwatch", 1)[0]
    assert "stoppedStopwatchIds.has(id)" in is_stopped_fn
    assert "clearStopwatchStoppedMarkers" in stopwatches_js
    commit_fn = flow_js.split("async function commitDurationSeconds", 1)[1].split(
        "async function startCountdownFromDuration", 1
    )[0]
    assert "requestInFlight" not in commit_fn
    assert "submitMessage" not in commit_fn
    assert "notifyFastPathAction" in flow_js
    assert "buildCountdownStartConfirmation" in flow_js
    assert "buildStopwatchStartConfirmation" in flow_js
    assert "scheduleTimerStatusSync" in flow_js
    assert "void syncRuntimeStatus" in flow_js
    assert "countdownCreateInFlight" in voice_js
    assert "shouldSkipRequestAck" in chat_js
    assert "answerNeedsTimerDuration" in voice_js
    assert "restoreWake: false" in ui_commands_js


def test_clear_all_timers() -> None:
    activity_js = _load_home_js()
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    ui_js = _load_tool_commands_js()

    assert "isClearAllTimersMessage" in activity_js
    assert "isClearAllTimersCommand" in activity_js
    assert "clearAllLocalTimerState" in activity_js
    assert "clearAllLocalTimerState()" in chat_js
    assert "isClearAllTimersCommand(commandHint)" in chat_js
    assert "isClearAllTimersMessage(message)" in chat_js
    assert "followUpClearAllTimersOnServer" in chat_js
    assert "getStopwatchStoppedKeys" in activity_js
    assert "buildStopStopwatchMessage" in activity_js
    assert "serverStopwatches.length === 0" in activity_js
    active_timers_pattern = re.compile(r"\bactive\s+timers?\b", re.IGNORECASE)
    assert not active_timers_pattern.search("Clear all timers.")
    assert "SUPPLEMENTAL_TOOL_COMMANDS" in ui_js
    assert "supplementToolCommands" in ui_js
    assert '"clear_all_timers"' in ui_js
    assert "EXCLUDED_TOOL_COMMAND_IDS" in ui_js


def test_active_timer_ui() -> None:
    html_text = _load_index_html()
    activity_js = _load_home_js()
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    css_text = _load_home_css()

    assert 'id="active-timers"' in html_text
    assert 'id="active-stopwatches"' in html_text
    assert html_text.index('id="active-timers"') < html_text.index('id="active-stopwatches"') < html_text.index('class="essence-zone"')
    assert "activeStopwatchesRoot" in (STATIC_DIR / "home-dom.js").read_text(encoding="utf-8")
    assert "active-timer-item--hero" in activity_js
    assert "active-timer-progress-fill" in activity_js
    assert "getTimerProgress" in activity_js
    remaining_fn = activity_js.split("function getActiveTimerRemainingMs", 1)[1].split(
        "function clearScheduledTimerExpiries", 1
    )[0]
    assert remaining_fn.index("timer.due_at") < remaining_fn.index("remaining_seconds")
    assert "parseTimerDurationSeconds" in activity_js
    assert "applyCreatedCountdownTimer" in activity_js
    assert "mergeCountdownTimersFromServer" in activity_js
    events_js = (STATIC_DIR / "home-events.js").read_text(encoding="utf-8")
    assert "isGenericWorkingProgressCopy" in events_js
    assert "has-active-timers" in activity_js
    assert "position: absolute" not in css_text.split(".active-timers {", 1)[1].split("}", 1)[0]
    assert "cancelActiveTimer" in chat_js
    assert "persistTimerCancel" in chat_js
    assert "deleteTimerById" in activity_js
    assert "waitForServerTimerRemoved" in activity_js
    assert "TIMER_SERVER_SYNC_MAX_ATTEMPTS" in (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    assert "TIMER_SERVER_SYNC_POLL_MS" in activity_js
    cancel_fn = chat_js.split("async function persistTimerCancel", 1)[1].split("async function cancelActiveTimer", 1)[0]
    assert "await deleteTimerById(id)" in cancel_fn
    assert cancel_fn.index("await deleteTimerById(id)") < cancel_fn.index("await persistViaSilentChat()")
    assert "restoreCountdownTimerState" in activity_js
    assert 'method: "DELETE"' in activity_js
    assert "postTimerAgentCommandSilently" in chat_js
    assert "submitMessage(buildCancelTimerMessage" not in chat_js
    assert "announceTimerExpired" in activity_js
    assert "rescheduleTimerExpiries" in activity_js
    assert "getActiveTimerRemainingMs" in activity_js
    assert "getDisplayCountdownTimers" in activity_js
    assert "getDisplayStopwatches" in activity_js
    assert "displayActiveStopwatches" in activity_js
    assert "refreshActiveStopwatchesDisplay" in activity_js
    assert "clearCountdownTimerState" in activity_js
    assert "clearStopwatchState" in activity_js
    assert "pruneOrphanedTimerState" in activity_js
    assert "okExpiredTimer" in activity_js
    assert "acknowledgeExpiredTimer" in activity_js
    assert "displayActiveTimers" in activity_js
    assert "updateActiveTimersInPlace" in activity_js
    assert "isStopwatchTimer" in activity_js
    assert "normalizeRuntimeTimers" in activity_js
    assert "startLocalStopwatch" in activity_js
    assert "localStopwatches" in (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    assert "stoppedStopwatchKeys" in (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    assert "stoppedStopwatchIds" in (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    assert "stopLocalStopwatch" in activity_js
    assert "stopActiveStopwatch" in chat_js
    assert "persistStopwatchStop" in chat_js
    assert "deleteStopwatchById" in activity_js
    assert "waitForServerStopwatchRemoved" in activity_js
    assert "restoreStopwatchState" in activity_js
    assert "currentServerStopwatches" in (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    assert "submitMessage(buildStopStopwatchMessage" not in chat_js
    assert "buildStopStopwatchMessage(id)" in chat_js
    stop_fn = chat_js.split("async function persistStopwatchStop", 1)[1].split("async function cancelActiveTimer", 1)[0]
    assert "await deleteStopwatchById(id)" in stop_fn
    assert stop_fn.index("await deleteStopwatchById(id)") < stop_fn.index("await persistViaSilentChat()")
    assert "isStopwatchNotFoundError" in activity_js
    assert "isStopwatchNotFoundError(error)" in stop_fn
    assert stop_fn.index("isStopwatchNotFoundError(error)") < stop_fn.index("await persistViaSilentChat()")
    assert "restoreStopwatchState(previousStopwatch, timerKey)" in stop_fn
    assert stop_fn.index("isStopwatchNotFoundError(error)") < stop_fn.index(
        "restoreStopwatchState(previousStopwatch, timerKey)"
    )
    assert "createStopwatchApiError" in activity_js
    assert "error.status = status" in activity_js
    assert "response.status === 404" in activity_js
    assert "isStopwatchStopMessage(message)" not in chat_js
    assert "bindActiveStopwatchActions" in activity_js
    assert "bindActiveTimerActions" in activity_js
    assert "findCountdownTimerForAction" in activity_js
    assert "isServerBackedStopwatch" in activity_js
    assert "serverBacked" in activity_js
    assert "isStopwatchStartMessage" in activity_js
    assert "clearAllLocalTimerState" in activity_js
    assert "isClearAllTimersMessage" in activity_js
    assert "extractCountdownTimers" in activity_js
    assert "isStopwatchStartedText" in activity_js
    assert "pruneOptimisticStopwatchesForServerTimer" in activity_js
    assert "startTimerReminders" in activity_js
    assert "active-timer-item--overdue" in activity_js
    assert "TIMER_REMINDER_INTERVAL_MS" in (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    assert "ACTIVE_TIMER_TICK_MS" in (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    assert ".active-timer-action" in css_text
    assert "active-timer-item--stopwatch" in css_text
    assert "active-timer-item--overdue" in css_text
    assert "@media (min-width: 600px)" in css_text
    assert "grid-template-columns: repeat(2, minmax(0, 1fr))" in css_text


def test_timer_rename_ui() -> None:
    activity_js = _load_home_js()
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    css_text = _load_home_css()

    assert "sanitizeTimerLabel" in activity_js
    assert "buildRenameTimerMessage" in activity_js
    assert "buildRenameStopwatchMessage" in activity_js
    assert "buildCancelTimerMessage" in activity_js
    assert 'method: "PATCH"' in activity_js
    assert "/api/timers/" in activity_js
    assert "/api/stopwatches/" in activity_js
    assert "patchTimerLabel" in activity_js
    assert "patchStopwatchLabel" in activity_js
    assert "updateCountdownTimerLabel" in activity_js
    assert "updateLocalStopwatchLabel" in activity_js
    assert "bindActiveTimerNameEdit" in activity_js
    assert "active-timer-name-input" in activity_js
    assert "createActiveTimerNameElement" in activity_js
    assert "renameActiveTimer" in chat_js
    assert "renameActiveStopwatch" in chat_js
    assert "persistTimerRename" in chat_js
    assert "postTimerRenameSilently" in chat_js
    assert "waitForServerTimerLabel" in chat_js
    assert "data.content" in chat_js
    assert "isCrossOriginApi()" not in chat_js
    assert "isCrossOriginApi" not in (STATIC_DIR / "nano-api.js").read_text(encoding="utf-8")
    assert "postTimerCommand" not in chat_js
    assert "submitMessage(buildRenameTimerMessage" not in chat_js
    assert "submitMessage(buildRenameStopwatchMessage" not in chat_js
    assert "buildCancelTimerMessage(timer)" not in chat_js
    assert "buildCancelTimerMessage(id)" in chat_js
    assert ".active-timer-name--default" in css_text
    assert ".active-timer-name-input" in css_text


def test_nano_api_dev_proxy() -> None:
    api_js = (STATIC_DIR / "nano-api.js").read_text(encoding="utf-8")
    dev_server = (Path(__file__).resolve().parents[1] / "scripts" / "dev-server.mjs").read_text(
        encoding="utf-8"
    )

    assert "NANO_DEV_API_PROXY" in api_js
    assert "shouldUseDevApiProxy" in api_js
    assert "resolveApiBase" in api_js
    assert "NANO_DEV_API_PROXY" in dev_server
    assert ":8080" in dev_server
    assert "CORS_ALLOWED_ORIGINS" in api_js
    assert '".mjs": "text/javascript; charset=utf-8"' in dev_server
    assert '".wasm": "application/wasm"' in dev_server


def test_git_pr_ui_removed() -> None:
    ui_js = _load_tool_commands_js()

    assert 'LAST_COMMAND_CATEGORIES = ["System"]' in ui_js
    assert '"Git"' not in ui_js
    assert '"GitHub"' not in ui_js
    assert "filterToolCommands" in ui_js
    assert "isExcludedToolCommand" in ui_js
    assert "ACTIVE_TIMERS_COMMAND_PATTERN" in ui_js
    assert "declined to commit" not in ui_js
    assert "lint check" not in ui_js
    assert "tests failed" not in ui_js


def test_weather_command_ui_removed() -> None:
    ui_js = _load_tool_commands_js()

    assert "WEATHER_COMMAND_PATTERN" in ui_js
    assert '"get_current_weather"' in ui_js
    assert '"weather"' in ui_js
    assert '"Current weather"' not in ui_js
    assert '"Weather"' not in ui_js


def test_hidden_tool_commands_ui_removed() -> None:
    ui_js = _load_tool_commands_js()
    ui_commands_js = _load_ui_commands_js()

    assert "EXCLUDED_TOOL_COMMAND_IDS" in ui_js
    assert "HIDDEN_TOOL_COMMAND_PATTERN" in ui_js
    for command_id in (
        "rename_timer",
        "rename_stopwatch",
        "stop_stopwatches",
        "cancel_timers",
        "clear_all_timers",
        "analyze_system",
        "check_health",
        "wipe_data",
        "capabilities",
        "toggle_controls",
        "list_internal_notes",
    ):
        assert f'"{command_id}"' in ui_js
    assert '"Clear all timers"' not in ui_js
    assert '"Cancel timers"' not in ui_js
    assert '"Rename timer"' not in ui_js
    assert '"Stop stopwatch"' not in ui_js
    assert '"System analysis"' not in ui_js
    assert '"Health check"' not in ui_js
    assert '"Wipe data"' not in ui_js
    assert '"What can you do?"' not in ui_js
    assert '"Hide/show controls"' not in ui_js
    assert '"Internal notes"' not in ui_js
    assert "internal notes" not in ui_commands_js.split("BRAINS_SECTION_PATTERNS")[1].split("STORAGE_SECTION_PATTERNS")[0]


def test_room_light_tool_commands_wiring() -> None:
    tool_commands_js = _load_tool_commands_js()
    data_js = (STATIC_DIR / "home-tool-commands-data.js").read_text(encoding="utf-8")
    render_js = (STATIC_DIR / "home-tool-commands-render.js").read_text(encoding="utf-8")
    view_session_js = (STATIC_DIR / "home-view-session.js").read_text(encoding="utf-8")
    components_css = (STATIC_DIR / "home-components.css").read_text(encoding="utf-8")
    room_light_js = (STATIC_DIR / "home-room-light.js").read_text(encoding="utf-8")
    modules = json.loads((STATIC_DIR / "home-modules.json").read_text(encoding="utf-8"))

    assert "home-room-light.js" in modules
    assert "Home:" in render_js
    assert "Control the room light." in render_js
    assert "turn_room_light_on" in render_js
    assert 'icon: "light"' in render_js
    assert "createRoomLightBrightnessPanel" in render_js
    assert "turn_room_light_on:" in data_js
    assert "turn_room_light_off:" in data_js
    assert "set_room_light:" in data_js
    assert '"set_room_light"' in data_js.split("EXCLUDED_TOOL_COMMAND_IDS", 1)[1].split(");", 1)[0]
    assert '"turn_room_light_on"' not in data_js.split("EXCLUDED_TOOL_COMMAND_IDS", 1)[1].split(");", 1)[0]
    assert "appendRoomLightFastPathToChatBody" in room_light_js
    assert "resolveRoomLightToolCommand" in room_light_js
    assert "Turn off the room light" in room_light_js
    assert "ROOM_LIGHT_WARMTH_STORAGE_KEY" in room_light_js
    assert "room-light-warmth" in room_light_js
    assert "Set the room light to" in room_light_js
    assert 'ROOM_LIGHT_SET_MESSAGE = "Set the room light"' in room_light_js
    assert "setRoomLightControlsDisabled" in tool_commands_js
    assert "syncRoomLightFromChatPayload" in room_light_js
    assert "applyRoomLightSliderState" in room_light_js
    assert "closeViewSession" not in room_light_js.split("function applyRoomLightSettings", 1)[
        1
    ].split("function createRoomLightSliderRow", 1)[0]
    assert "syncToolCategoryPanelHostVisibility" in view_session_js
    assert "toolCategoryPanelNeedsRender" in render_js
    assert "console-app--home" in render_js
    assert "ensureHubCategoryTile" in view_session_js
    assert "HUB_APP_TARGETS.add(sectionId)" in view_session_js
    assert "registerDynamicToolCategoryView(sectionId, category, meta.subtitle, meta.icon)" in render_js
    assert "hub-app-icon--home" in components_css
    assert 'ROOM_LIGHT_DEFAULT_LIGHT_ID = "room"' in room_light_js
    assert "normalizeLightChatTranscript" in room_light_js
    assert "resolveVisibleLightTranscript" in room_light_js
    assert "resolveUserLightSpeechDisplay" in room_light_js
    assert "buildUserSpeechCorrectionHtml" in room_light_js
    assert "normalizeLightChatTranscriptDetailed" in room_light_js
    assert "user-speech-fix" in (STATIC_DIR / "home-layout.css").read_text(encoding="utf-8")
    assert "beginRoomLightFollowUp" in room_light_js
    assert "beginLightTargetFollowUp" not in room_light_js
    assert "LIGHT_CHAT_WORM_LEVEL" in room_light_js
    assert "LIGHT_CHAT_WALMART_WARMER" in room_light_js
    assert "LIGHT_CHAT_WARNER" in room_light_js
    assert "LIGHT_CHAT_WATERMEL" in room_light_js
    assert "LIGHT_CHAT_FARMER" in room_light_js
    assert "LIGHT_CHAT_BALTIMORE" in room_light_js
    assert "LIGHT_CHAT_LEVEL_TAIL_SOURCE" in room_light_js
    assert 'to: "set the room light$1"' in room_light_js
    assert "resolveRoomLightSettingsSubmitMessage" in room_light_js
    tool_data = (STATIC_DIR / "home-tool-commands-data.js").read_text(encoding="utf-8")
    assert "LIGHT_LEVEL_FALLBACK_ACTIONS" in tool_data
    assert "LIGHT_LEVEL_THIRD_ATTEMPT_SNARK" in tool_data
    assert "This is take three" in tool_data
    assert "executeRoomLightFallbackButton" in room_light_js
    assert "stashLightFollowUpFromChat" in room_light_js
    assert "revealPendingLightFollowUpButtons" in room_light_js
    assert "input-actions--light-level" in (STATIC_DIR / "home-layout.css").read_text(encoding="utf-8")
    assert "light-level-fallback-active" in (STATIC_DIR / "home-layout.css").read_text(encoding="utf-8")
    assert "submitRoomLightLevelFallbackFromButton" in room_light_js
    assert "finalizeLightLevelFallback" in (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    assert "finalizeLightLevelFallback: true" in room_light_js
    assert "buildLightLevelFallbackChatBody" in room_light_js
    assert "findLightLevelFallbackAction" in room_light_js
    assert "lightLevelFallback: true" in room_light_js
    assert 'id: "warm"' in (STATIC_DIR / "home-tool-commands-data.js").read_text(encoding="utf-8")
    bootstrap_js = (STATIC_DIR / "home-bootstrap.js").read_text(encoding="utf-8")
    assert "submitRoomLightLevelFallbackFromButton" in bootstrap_js
    assert '"pointerdown"' in bootstrap_js
    assert "@media (max-width: 639px)" in (STATIC_DIR / "home-layout.css").read_text(encoding="utf-8")
    assert "roomLightPhraseHasLevelAdjective" in room_light_js
    apply_settings_block = room_light_js.split("function applyRoomLightSettings", 1)[1].split(
        "function createRoomLightSliderRow",
        1,
    )[0]
    assert "resolveRoomLightSettingsSubmitMessage(resolvedDisplay)" in apply_settings_block
    assert "submitMessage(submitMessageText" in apply_settings_block
    build_args_block = room_light_js.split("function buildRoomLightCommandArguments", 1)[1].split(
        "function usesRoomLightCommandEnvelope", 1
    )[0]
    assert "light_id:" in build_args_block
    assert "commandHint?.arguments" in build_args_block
    append_block = room_light_js.split("function appendRoomLightFastPathToChatBody", 1)[1].split(
        "function roomLightBrightnessDisplayMessage", 1
    )[0]
    assert "commandHint?.message" in append_block


def test_room_light_chat_fast_path() -> None:
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    room_light_js = (STATIC_DIR / "home-room-light.js").read_text(encoding="utf-8")
    tool_commands_js = _load_tool_commands_js()

    assert "isRoomLightToolCommand" in room_light_js
    assert "resolveRoomLightToolCommand" in tool_commands_js
    assert "tool_id" in room_light_js
    assert "usesRoomLightCommandEnvelope" in room_light_js
    assert 'body.source = "command"' in room_light_js
    assert "sendChatRequest(message, source, commandHint, options" in chat_js
    assert "appendRoomLightFastPathToChatBody(body, source, commandHint, options)" in chat_js
    assert "usedRoomLightCommandEnvelope" in chat_js
    assert "postAgentChatBody" in chat_js
    assert "options.displayMessage" in chat_js
    assert "roomLight" in chat_js
    assert "syncRoomLightFromChatPayload" in chat_js
    skip_ack_fn = chat_js.split("function shouldSkipRequestAck", 1)[1].split("function shouldSkipTimerStartSpeech", 1)[0]
    assert "isRoomLightToolCommand" in skip_ack_fn
    run_tool_fn = tool_commands_js.split("async function runToolCommand", 1)[1].split(
        "async function", 1
    )[0]
    assert "roomLightCommand" in run_tool_fn
    assert "!roomLightCommand" in run_tool_fn
    chrome_js = (STATIC_DIR / "home-ui-chrome.js").read_text(encoding="utf-8")
    keep_open_fn = chrome_js.split("function shouldKeepViewOpenWhileWorking", 1)[1].split(
        "function applyControlsVisibility", 1
    )[0]
    apply_fn = chrome_js.split("function applyControlsVisibility", 1)[1].split(
        "function setControlsHidden", 1
    )[0]
    assert 'view === "drive"' in keep_open_fn
    assert 'view === "category-home"' in keep_open_fn
    assert "shouldKeepViewOpenWhileWorking()" in apply_fn
    assert 'reason: "working"' in apply_fn
    assert "normalizeLightChatTranscript" in chat_js
    assert "chatMessage" in chat_js
    assert "resolveVisibleLightTranscript" in chat_js
    assert "visibleSpeech" in chat_js
    assert "sendChatRequest(chatMessage, source, commandHint, options)" in chat_js
    assert "rearmVoiceFollowUpListeningIfNeeded" in chat_js
    submit_ctx_fn = chat_js.split("function buildSubmitMessageContext", 1)[1].split(
        "function prepareSubmitMessageState", 1
    )[0]
    assert '"light_target"' in submit_ctx_fn
    follow_up_fn = chat_js.split("function armVoiceFollowUpIfNeeded", 1)[1].split(
        "function buildSubmitMessageContext", 1
    )[0]
    assert "answerNeedsLightTargetDisambiguation" in follow_up_fn
    assert '"light_target"' in follow_up_fn


def test_wake_ack_echo_suppression() -> None:
    intent_js = (STATIC_DIR / "home-ui-intent.js").read_text(encoding="utf-8")
    playback_js = (STATIC_DIR / "home-voice-playback.js").read_text(encoding="utf-8")
    pending_js = (STATIC_DIR / "home-voice-pending.js").read_text(encoding="utf-8")
    recognition_js = (STATIC_DIR / "home-voice-recognition.js").read_text(encoding="utf-8")
    wake_js = (STATIC_DIR / "home-voice-wake.js").read_text(encoding="utf-8")

    block_fn = intent_js.split("function shouldBlockVoiceCaptureForSpeech()", 1)[1].split(
        "function isWaitingForUserAnswer", 1
    )[0]
    assert "wakeAckInFlight" in block_fn
    assert "if (wakeAckInFlight)" in block_fn

    wake_ack_fn = playback_js.split("async function playWakeAcknowledgment", 1)[1].split(
        "async function playVoice", 1
    )[0]
    assert "clearPendingVoiceBuffer" in wake_ack_fn

    finish_fn = playback_js.split("function finishWakeAckPlayback", 1)[1].split(
        "async function playCachedWakeEarcon", 1
    )[0]
    assert "clearPendingVoiceBuffer" in finish_fn

    earcon_fn = playback_js.split("async function playCachedWakeEarcon", 1)[1].split(
        "async function prefetchWakeAckAudioFromStatic", 1
    )[0]
    assert "speakingActive = true" in earcon_fn

    flush_fn = pending_js.split("async function flushPendingVoiceSubmit", 1)[1].split(
        "function expireWakeCommandWindowIfNeeded", 1
    )[0]
    assert "wakeAckInFlight" in flush_fn

    transcript_fn = recognition_js.split("async function handleVoiceTranscript", 1)[1].split(
        "async function setVoiceModeEnabled", 1
    )[0]
    assert "wakeAckInFlight" in transcript_fn

    pause_fn = wake_js.split("function shouldPauseWakeWordListening()", 1)[1].split(
        "function getRecognitionPauseReason", 1
    )[0]
    assert "wakeAckInFlight" in pause_fn


def test_room_light_follow_up_voice_and_display() -> None:
    room_light_js = (STATIC_DIR / "home-room-light.js").read_text(encoding="utf-8")
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    pending_js = (STATIC_DIR / "home-voice-pending.js").read_text(encoding="utf-8")
    playback_js = (STATIC_DIR / "home-voice-playback.js").read_text(encoding="utf-8")

    assert "showRoomLightFollowUpUserSpeech" in room_light_js
    assert "showRoomLightFollowUpUserSpeech(message)" in room_light_js.split(
        "async function handleRoomLightPendingFollowUp", 1
    )[1].split("async function", 1)[0]
    assert "cool the light" in room_light_js or "cool|cooler)" in room_light_js
    assert "skipShowUserSpeech" in room_light_js
    assert "skipShowUserSpeech" in chat_js
    assert "isRoomLightFollowUpActive" in pending_js.split("function resolvePendingVoiceMessage", 1)[1].split(
        "function isWakeWordOnlyUtterance", 1
    )[0]
    ensure_fn = playback_js.split("function ensureDirectAnswerListening", 1)[1].split(
        "async function enterPresenceListenMode", 1
    )[0]
    assert "refreshPostWakeVoiceSubmitEligibility" in ensure_fn
    begin_fn = room_light_js.split("function beginRoomLightFollowUp", 1)[1].split(
        "function setRoomLightLevelFallbackChromeActive", 1
    )[0]
    assert "refreshPostWakeVoiceSubmitEligibility" in begin_fn


def test_room_light_local_intent_gate_before_chat() -> None:
    room_light_js = (STATIC_DIR / "home-room-light.js").read_text(encoding="utf-8")
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")

    assert "function needsLocalLightIntentClarification" in room_light_js
    assert "function handleLocalLightIntentBeforeChat" in room_light_js
    assert "function startLocalLightLevelClarification" in room_light_js
    assert "function isActionableRoomLightRequest" in room_light_js

    follow_up_block = room_light_js.split("async function handleRoomLightPendingFollowUp", 1)[1].split(
        "async function getStoredRoomLightBrightness", 1
    )[0]
    assert "await submitMessage(message, source, { inputAnswer: true }" not in follow_up_block

    submit_block = chat_js.split("async function submitMessage", 1)[1].split("async function", 1)[0]
    assert "handleLocalLightIntentBeforeChat" in submit_block
    assert "skipLocalLightIntentGate" in submit_block

    default_no_block = chat_js.split("async function submitDefaultNoAnswer", 1)[1].split(
        "async function submitLightLevelFallbackChip", 1
    )[0]
    assert "retryRoomLightFollowUp" in default_no_block
    assert 'inputAnswer: true }, {\n        skipRoomLightFollowUpGate: true,\n      });' not in default_no_block


def test_room_light_voice_handoff() -> None:
    voice_js = _load_voice_js()
    assert "function answerNeedsLightTargetDisambiguation" in voice_js
    follow_up_fn = voice_js.split("function answerNeedsVoiceFollowUp", 1)[1].split(
        "function pendingListenStatus", 1
    )[0]
    assert "answerNeedsLightTargetDisambiguation" in follow_up_fn
    pending_fn = voice_js.split("function pendingListenStatus", 1)[1].split(
        "function directAnswerListenStatus", 1
    )[0]
    assert "light_target:" in pending_fn
    assert "Listening" in pending_fn
    assert "hey nano" not in pending_fn.split("light_target:", 1)[1].split(",", 1)[0].lower()
    greeting_js = (STATIC_DIR / "home-greeting.js").read_text(encoding="utf-8")
    assert "shouldPreserveLightTargetFollowUp" in greeting_js
    assert "localLightTargetPromptActive" in greeting_js
    pending_js = (STATIC_DIR / "home-voice-pending.js").read_text(encoding="utf-8")
    assert "resolveVisibleLightTranscript" in pending_js


def test_saved_timers_panel_uses_runtime_state() -> None:
    html_text = _load_index_html()
    activity_js = _load_home_js()
    view_session_js = (STATIC_DIR / "home-view-session.js").read_text(encoding="utf-8")

    assert "Vault" in html_text
    assert "buildPersistedStateSnapshot" in activity_js
    assert "refreshStorage" in activity_js
    assert "/api/storage" not in activity_js
    assert "loadStorage" not in activity_js
    assert 'storage: "Vault"' in view_session_js


def test_voice_mode_is_ui_toggle_only() -> None:
    ui_js = _load_ui_js()
    voice_js = _load_voice_js()
    state_js = (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    html_text = _load_index_html()
    activity_js = _load_home_js()

    waiting_fn = ui_js.split("function isWaitingForUserAnswer()", 1)[1].split("function isWaitingForAnswerActivity", 1)[0]
    assert "isListeningStateActive()" not in waiting_fn
    assert "connectBrowserMicrophone" in voice_js
    assert "microphoneReady" in state_js
    assert "VOICE_STARTING_DETAIL" in state_js
    assert "isIdleWakeListeningActivity()" in ui_js
    assert "isAnimatedListeningIntent" in ui_js
    assert "showAnimatedListeningIndicator" in ui_js
    listening_q_js = (STATIC_DIR / "home-listening-questions.js").read_text(encoding="utf-8")
    assert "measureListeningQuestionStage" in listening_q_js
    assert "essence-canvas-wrap" in listening_q_js
    assert "startListeningQuestionMarks" in listening_q_js
    assert "stopListeningQuestionMarks" in listening_q_js
    pending_js = (STATIC_DIR / "home-voice-pending.js").read_text(encoding="utf-8")
    playback_js = (STATIC_DIR / "home-voice-playback.js").read_text(encoding="utf-8")
    debug_js = (STATIC_DIR / "home-debug.js").read_text(encoding="utf-8")
    assert "playWakeAcknowledgment" in playback_js
    assert "playCachedWakeEarcon" in playback_js
    assert "playImmediateWakeAckAudio" in playback_js
    assert "prefetchWakeAckAudioFromPi" in playback_js
    assert "playLocalWakeAckSpeech" not in playback_js
    assert "speechSynthesis" not in playback_js
    assert "playWakeAcknowledgmentFromPi" not in playback_js
    wake_ack_fn = playback_js.split("async function playWakeAcknowledgment", 1)[1].split(
        "async function resolveVoiceTranscribeAckText",
        1,
    )[0]
    assert "/api/chat/wake" not in wake_ack_fn
    prefetch_wake_fn = playback_js.split("async function prefetchWakeAckAudioFromPi", 1)[1].split(
        "async function prefetchWakeAckAudio",
        1,
    )[0]
    assert "fetchWakeAckLineText" in prefetch_wake_fn
    assert "fetchSpokenWavBlob" in prefetch_wake_fn
    assert "shouldPauseRecognitionForWakeAck" not in playback_js
    assert "fetchWakeAckLineText" in playback_js
    assert "voice-tap-listen" not in html_text
    assert "voice-android-mode" in html_text
    assert "voice-kws-mode" in html_text
    assert "voice-wake-source" in html_text
    assert "voice-transcribe-ms" in html_text
    assert "formatDebugAndroidVoiceMode" in debug_js
    assert "formatDebugAndroidKwsMode" in debug_js
    assert "completePiVoiceCommandResult" not in (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    assert "/api/voice/command" not in (STATIC_DIR / "home-voice-android-stt.js").read_text(encoding="utf-8")
    assert "playWakeAcknowledgment" in pending_js
    flush_fn = voice_js.split("async function flushPendingVoiceSubmit", 1)[1].split(
        "function armWakeCommandWindow",
        1,
    )[0]
    assert "resolveWakeCommandGraceMs" in flush_fn
    assert "flushPendingVoiceSubmit" in flush_fn.split("resolveWakeCommandGraceMs", 1)[1]
    connect_if_enabled_fn = voice_js.split("async function connectBrowserMicrophoneIfEnabled", 1)[1].split(
        "async function handleVoiceTranscript",
        1,
    )[0]
    assert "isVoiceInputStreamActive" in connect_if_enabled_fn
    intent_js = (STATIC_DIR / "home-ui-intent.js").read_text(encoding="utf-8")
    assert "isWakeCommandListenActive" in intent_js
    assert "shouldBlockVoiceCaptureForSpeech" in intent_js
    assert "shouldBlockVoiceCaptureForSpeech" in voice_js.split("recognition.onresult", 1)[1].split(
        "recognition.onerror", 1
    )[0]
    assert 'intent === "wake_command"' in ui_js
    resolve_voice_fn = voice_js.split("function resolveVoiceModeStatusText()", 1)[1].split(
        "function setVoiceStatus", 1
    )[0]
    assert "waitingForWakeCommand" in resolve_voice_fn
    assert "VOICE_STARTING_DETAIL" in resolve_voice_fn
    assert "isAndroidVoiceTranscribing" in resolve_voice_fn
    assert "getAndroidTranscribeAckPhrase" in resolve_voice_fn
    assert "WORKING_DETAIL_DEFAULT" in resolve_voice_fn
    assert "pickVoiceTranscribeAck" in state_js
    assert "VOICE_TRANSCRIBE_ACK_POOL" in state_js
    assert "transcribeAckPool" in state_js
    assert "resolveVoiceTranscribeAckText" in playback_js
    assert "playVoiceTranscribeAck" in playback_js
    assert 'nanoFetch("/api/chat/transcribe-ack"' in playback_js
    assert "announceAndroidVoiceTranscribe" not in voice_js
    startup_speech_js = (STATIC_DIR / "home-startup-speech.js").read_text(encoding="utf-8")
    assert "waitForInitSessionSpeech" in startup_speech_js
    assert "retryPendingEssenceArrivalSpeech" in startup_speech_js
    bootstrap_js = (STATIC_DIR / "home-bootstrap.js").read_text(encoding="utf-8")
    assert "arrivalPromise" not in bootstrap_js
    transcribe_pool = state_js.split("const DEFAULT_VOICE_TRANSCRIBE_ACK_POOL = [", 1)[1].split("];", 1)[0]
    assert transcribe_pool.count('"') >= 35 * 2
    assert "androidVoiceNeedsUserTap" in resolve_voice_fn
    assert "androidVoiceNeedsUserTap" in voice_js
    resolve_activity_fn = ui_js.split("function resolveActivityHeadline()", 1)[1].split(
        "function isDefaultStandbyHeadline", 1
    )[0]
    assert "androidVoiceNeedsUserTap" in resolve_activity_fn
    idle_wake_fn = ui_js.split("function isIdleWakeListeningActivity()", 1)[1].split(
        "function isWakeCommandListenActive", 1
    )[0]
    assert "androidVoiceNeedsUserTap" in idle_wake_fn
    mark_primed_fn = voice_js.split("function markSpeechRecognitionPrimed", 1)[1].split(
        "function shouldUseRecognitionContinuous", 1
    )[0]
    assert "scheduleSpeechRecognitionPrimeExpiryRefresh" in mark_primed_fn
    assert "SPEECH_RECOGNITION_PRIME_MS" in voice_js
    recognition_js = (STATIC_DIR / "home-voice-recognition.js").read_text(encoding="utf-8")
    release_mic_fn = recognition_js.split("function releaseMicrophone", 1)[1].split(
        "async function connectBrowserMicrophone", 1
    )[0]
    assert "clearSpeechRecognitionPrimeExpiryTimer" in release_mic_fn
    assert "pauseWakeWordListening" in voice_js
    assert "resumeWakeWordListening" in voice_js
    assert "voice-push-toggle" not in html_text
    assert "pushToTalkActive" not in voice_js


def test_debug_panel_integration() -> None:
    html_text = _load_index_html()
    modules = json.loads((STATIC_DIR / "home-modules.json").read_text(encoding="utf-8"))
    debug_js = (STATIC_DIR / "home-debug.js").read_text(encoding="utf-8")
    dom_js = (STATIC_DIR / "home-dom.js").read_text(encoding="utf-8")
    state_js = (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    bootstrap_js = (STATIC_DIR / "home-bootstrap.js").read_text(encoding="utf-8")
    view_session_js = (STATIC_DIR / "home-view-session.js").read_text(encoding="utf-8")
    css_text = _load_home_css()

    assert "home-debug.js" in modules
    ui_index = modules.index("home-ui.js")
    debug_index = modules.index("home-debug.js")
    assert debug_index == ui_index + 1
    assert 'id="nano-debug-panel"' in html_text
    assert "nanoDebugPanel" in dom_js
    assert "DEBUG_MODE_STORAGE_KEY" in state_js
    assert "debugModeEnabled" in state_js
    assert "initDebugControl" in debug_js
    assert "toggleDebugPanelVisible" in debug_js
    assert "syncDebugTopToggleUi" in view_session_js
    assert "collapseDebugPanelForViewModal" in view_session_js
    assert "collapseDebugPanelForViewModal" in debug_js
    assert "nanoDebugChrome" in dom_js
    assert "debugToggleTop" in dom_js
    assert "syncDebugNanoState" in debug_js
    assert "data-debug-field" in html_text
    assert 'id="debug-mode-toggle"' in html_text
    assert "initDebugControl" in bootstrap_js
    assert ".nano-debug-panel" in css_text
    assert "nano-debug-body" in html_text
    assert "nano-debug-header" in html_text
    assert "updateDebugVoiceRecognition" in debug_js
    assert "setDebugVoiceError" in debug_js
    assert "syncDebugConnectionStatus" in debug_js
    assert "syncDebugActivityEventStream" in debug_js
    assert "syncDebugSessionFields" in debug_js
    assert "syncDebugConnectionFields" in debug_js
    assert "syncDebugVoiceFields" in debug_js
    assert "formatDebugVoiceListeningSummary" in debug_js
    listening_summary_fn = debug_js.split("function formatDebugVoiceListeningSummary", 1)[1].split(
        "function formatDebugReconnectMode",
        1,
    )[0]
    assert "Turn voice mode on" not in listening_summary_fn
    assert "Tap anywhere" not in listening_summary_fn
    assert "say " not in listening_summary_fn.lower()
    assert 'data-debug-field="voice-listening"' in html_text
    assert 'data-debug-field="voice-mode"' in html_text
    assert 'data-debug-field="voice-live"' in html_text
    assert 'data-debug-field="voice-submitted"' not in html_text
    assert 'data-debug-field="voice-error"' in html_text
    assert 'data-debug-field="voice-mic-permission"' in html_text
    assert 'data-debug-field="voice-stt"' not in html_text
    assert "<dt>Error</dt>" in html_text
    assert 'data-debug-field="listening-intent"' not in html_text
    assert 'data-debug-field="recognition"' not in html_text
    assert 'class="nano-debug-title">Debug</' in html_text
    assert 'data-debug-field="core-version"' in html_text
    assert "nano-debug-header__version" in html_text
    assert "nano-debug-body--voice" in html_text
    assert "nano-debug-section--voice" in html_text
    assert "nano-debug-fields--transcripts" in css_text
    assert "debug-mode-active" in debug_js
    assert "nano-debug-chrome" in html_text
    assert html_text.index('id="nano-debug-chrome"') < html_text.index('id="nano-debug-panel"')
    assert "body.debug-mode-active .nano-debug-chrome .debug-toggle-chip" in css_text
    voice_wake_js = (STATIC_DIR / "home-voice-wake.js").read_text(encoding="utf-8")
    assert "getDebugRecognitionSessionCounts" in voice_wake_js
    assert "getDebugRecognitionStatus" in voice_wake_js
    assert "setDebugVoiceError" in voice_wake_js
    events_js = (STATIC_DIR / "home-events.js").read_text(encoding="utf-8")
    assert "syncDebugActivityEventStream" in events_js
    settings_js = (STATIC_DIR / "nano-settings.js").read_text(encoding="utf-8")
    assert "syncDebugConnectionStatus" in settings_js
    ui_commands_js = _load_ui_commands_js()
    tool_commands_js = _load_tool_commands_js()
    assert "DEBUG_MODE_ON_PATTERNS" in ui_commands_js
    assert "DEBUG_MODE_OFF_PATTERNS" in ui_commands_js
    assert '"debug_mode"' in ui_commands_js
    assert "setDebugModeEnabled" in ui_commands_js
    assert "debug_mode_on" in tool_commands_js
    assert "debug_mode_off" in tool_commands_js


def test_low_spec_mode_and_hub_responsive_layout() -> None:
    html_text = _load_index_html()
    low_spec_js = (STATIC_DIR / "nano-low-spec.js").read_text(encoding="utf-8")
    dom_js = (STATIC_DIR / "home-dom.js").read_text(encoding="utf-8")
    state_js = (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    bootstrap_js = (STATIC_DIR / "home-bootstrap.js").read_text(encoding="utf-8")
    materialize_js = (STATIC_DIR / "home-nano-materialize.js").read_text(encoding="utf-8")
    particles_js = (STATIC_DIR / "nano-connection-particles.js").read_text(encoding="utf-8")
    essence_js = (STATIC_DIR / "essence_visualizer.js").read_text(encoding="utf-8")
    essence_ui_js = (STATIC_DIR / "home-ui-essence.js").read_text(encoding="utf-8")
    ui_commands_js = _load_ui_commands_js()
    layout_css = (STATIC_DIR / "home-layout.css").read_text(encoding="utf-8")
    components_css = (STATIC_DIR / "home-components.css").read_text(encoding="utf-8")

    assert 'id="low-spec-mode-toggle"' in html_text
    assert "lowSpecModeToggle" in dom_js
    assert "LOW_SPEC_MODE_STORAGE_KEY" in state_js
    assert "lowSpecModeEnabled" in state_js
    assert "initLowSpecControl" in low_spec_js
    assert "shouldReduceHeavyMotion" in low_spec_js
    assert "initLowSpecControl" in bootstrap_js
    assert "shouldReduceHeavyMotion" in materialize_js
    assert "shouldReduceHeavyMotion" in particles_js
    assert "setLowPower" in essence_js
    assert "syncEssenceAmbientParticles" in essence_ui_js
    assert "LOW_SPEC_MODE_ON_PATTERNS" in ui_commands_js
    assert '"low_spec_mode"' in ui_commands_js
    assert "html.nano-low-spec" in layout_css
    assert "html.nano-low-spec .hub-app-ring__band" in components_css
    assert "html.nano-low-spec .hub-app-ring__glow" in components_css
    assert "--hub-essence-reserve" in layout_css
    assert "body.view-hub-active .status-meta-stack" in layout_css
    assert "repeat(4, var(--hub-tile))" in components_css
    assert "repeat(3, minmax(0, 1fr))" in components_css
    assert "body.view-hub-active .hub-apps-grid" in components_css
    assert "button.hub-app-tile" in components_css
    assert "--hub-essence-reserve: 0px" in layout_css
    assert "max-height: calc(100dvh" in components_css


def test_calendar_recap_integration() -> None:
    html_text = _load_index_html()
    modules = json.loads((STATIC_DIR / "home-modules.json").read_text(encoding="utf-8"))
    recap_js = (STATIC_DIR / "home-calendar-recap.js").read_text(encoding="utf-8")
    calendar_js = _load_calendar_js()
    ui_commands_js = _load_ui_commands_js()
    tool_commands_js = _load_tool_commands_js()
    dom_js = (STATIC_DIR / "home-dom.js").read_text(encoding="utf-8")
    css_text = _load_home_css()

    assert "home-calendar-recap.js" in modules
    calendar_core_index = modules.index("home-calendar-core.js")
    assert modules.index("home-calendar-ui.js") == calendar_core_index + 1
    reminders_index = modules.index("home-meeting-reminders.js")
    recap_index = modules.index("home-calendar-recap.js")
    assert reminders_index == calendar_core_index + 2
    assert recap_index == reminders_index + 1
    assert 'id="meeting-recap-modals"' in html_text
    assert "meetingRecapModals" in dom_js
    assert "CALENDAR_RECAP_PATTERNS" in ui_commands_js
    assert "CALENDAR_RECAP_LOOKING_PATTERNS" in ui_commands_js
    assert "hasCalendarRecapIntent" in ui_commands_js
    assert "calendar_recap" in ui_commands_js
    assert "handleCalendarRecap" in recap_js
    assert "formatSpeechClockTime" in calendar_js
    assert "formatSpeechDayPeriod" in calendar_js
    format_speech_fn = calendar_js.split("function formatSpeechDayPeriod", 1)[1].split(
        "function formatEventTimeForSpeech",
        1,
    )[0]
    assert " AM" not in format_speech_fn
    assert " PM" not in format_speech_fn
    assert "in the morning" in format_speech_fn
    assert "formatMeetingSpeechLine" in calendar_js
    assert "formatSpeechWeekday" in calendar_js
    assert "formatSpeechDuration" in calendar_js
    assert "buildImminentSpeechLead" in recap_js
    assert "isSameCalendarEvent" in recap_js
    assert "MEETING_RECAP_AUTO_CLOSE_MS" in recap_js
    assert "300000" in recap_js
    assert "showMeetingRecapModals" in recap_js
    assert "formatTimeUntilEvent" in recap_js
    assert "calendarDaysUntilEvent" in recap_js
    assert "calendar-event-detail-until" in recap_js
    assert "resolveEventContactEmail" in calendar_js
    assert "organizer_email" in calendar_js
    assert "calendar-event-detail-email" in recap_js
    assert "eventSpeechTitle" not in recap_js
    assert "calendar-event-detail-until" in css_text
    assert "calendar_recap_today" in tool_commands_js.split("EXCLUDED_TOOL_COMMAND_IDS", 1)[1]
    assert ".meeting-recap-modals" in css_text


def test_meeting_reminders_integration() -> None:
    modules = json.loads((STATIC_DIR / "home-modules.json").read_text(encoding="utf-8"))
    reminders_js = (STATIC_DIR / "home-meeting-reminders.js").read_text(encoding="utf-8")
    state_js = (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    bootstrap_js = (STATIC_DIR / "home-bootstrap.js").read_text(encoding="utf-8")
    calendar_js = _load_calendar_js()
    recap_js = (STATIC_DIR / "home-calendar-recap.js").read_text(encoding="utf-8")
    css_text = _load_home_css()
    api_doc = (ROOT_DIR / "docs" / "meeting-reminders-api.md").read_text(encoding="utf-8")

    assert "home-meeting-reminders.js" in modules
    assert "MEETING_REMINDER_STORAGE_KEY" in state_js
    assert "MEETING_REMINDER_STORAGE_KEY" in reminders_js
    assert "initMeetingReminders" in reminders_js
    assert "createMeetingReminderControl" in reminders_js
    assert "refreshMeetingRemindersFromServer" in reminders_js
    assert "meetingRemindersCache" in reminders_js
    assert "handleMeetingReminderActivityEvent" in reminders_js
    assert "loadMeetingReminders" in reminders_js
    assert "saveMeetingReminder" in reminders_js
    assert "removeMeetingReminder" in reminders_js
    assert "/api/calendar/meeting-reminders" in reminders_js
    assert "persistMeetingReminders" not in reminders_js
    assert "rescheduleMeetingReminders" not in reminders_js
    assert "void initMeetingReminders" in bootstrap_js
    assert "handleMeetingReminderActivityEvent" in (STATIC_DIR / "home-events.js").read_text(encoding="utf-8")
    assert "createMeetingReminderControl" in calendar_js
    assert "createMeetingReminderControl" in recap_js
    assert "hasActiveMeetingReminder" in reminders_js
    assert "calendar-event-chip--remind" in calendar_js
    assert "chip.dataset.eventKey" in calendar_js
    assert "meeting-reminder-control" in css_text
    assert "/api/calendar/meeting-reminders" in api_doc
    assert "lead_minutes" in api_doc


def test_voice_mode_toggle_integration() -> None:
    html_text = _load_index_html()
    voice_js = _load_voice_js()
    tool_commands_js = _load_tool_commands_js()
    shell_ui_js = _load_ui_js()
    dom_js = (STATIC_DIR / "home-dom.js").read_text(encoding="utf-8")
    state_js = (STATIC_DIR / "home-state.js").read_text(encoding="utf-8")
    bootstrap_js = (STATIC_DIR / "home-bootstrap.js").read_text(encoding="utf-8")
    css_text = _load_home_css()

    assert 'id="voice-mode-toggle"' in html_text
    assert 'id="voice-support-notice"' in html_text
    assert "voiceSupportNotice" in dom_js
    assert "voiceModeEnabled" in state_js
    assert "VOICE_MODE_STORAGE_KEY" in state_js
    assert "setVoiceModeEnabled" in voice_js
    assert "initVoiceModeControl" in voice_js
    assert "connectBrowserMicrophoneIfEnabled" in voice_js
    assert "initVoiceModeControl" in bootstrap_js
    assert '"voice_mode"' in shell_ui_js
    assert 'id="voice-push-toggle"' not in html_text
    assert ".commands-switch" in css_text
    assert "commandActionDescription" in tool_commands_js
    set_voice_mode_fn = voice_js.split("async function setVoiceModeEnabled", 1)[1].split(
        "function initVoiceModeControl",
        1,
    )[0]
    assert "connectBrowserMicrophone" in set_voice_mode_fn
    init_voice_mode_fn = voice_js.split("function initVoiceModeControl", 1)[1].split(
        "let voiceAnswerPrompt",
        1,
    )[0]
    assert "connectBrowserMicrophoneIfEnabled" not in init_voice_mode_fn
    assert "applyUnsupportedVoiceModeState" in init_voice_mode_fn


def test_drive_integration() -> None:
    modules = json.loads((STATIC_DIR / "home-modules.json").read_text(encoding="utf-8"))
    drive_core_js = (STATIC_DIR / "home-drive-core.js").read_text(encoding="utf-8")
    drive_ui_js = (STATIC_DIR / "home-drive-ui.js").read_text(encoding="utf-8")
    view_session_js = (STATIC_DIR / "home-view-session.js").read_text(encoding="utf-8")
    tool_commands_js = _load_tool_commands_js()
    ui_commands_js = _load_ui_commands_js()
    voice_js = _load_voice_js()
    chat_js = (STATIC_DIR / "home-chat.js").read_text(encoding="utf-8")
    html_text = _load_index_html()
    css_text = _load_home_css()
    api_doc = (ROOT_DIR / "docs" / "drive-api.md").read_text(encoding="utf-8")
    calendar_js = (STATIC_DIR / "home-calendar-core.js").read_text(encoding="utf-8")

    assert "home-drive-core.js" in modules
    assert "home-drive-ui.js" in modules
    assert "fetchDriveLibrary" in drive_core_js
    assert "putDriveCache" in drive_core_js
    assert "postDriveAsk" in drive_core_js
    assert "deleteDriveCache" in drive_core_js
    assert "DRIVE_COPY" in drive_core_js
    assert "function driveCopy" in drive_core_js
    assert "/api/drive/library" in drive_core_js
    assert "/api/drive/cache" in drive_core_js
    assert "/api/drive/ask" in drive_core_js
    assert 'id="drive-library-list"' in html_text
    assert 'id="drive-clear-cache"' in html_text
    assert "parseDriveFileId" in drive_core_js
    assert "/api/drive/files/" in drive_core_js
    assert "Context file" not in drive_core_js
    assert "loadDriveView" in drive_ui_js
    assert "clearDriveSelection" in drive_ui_js
    assert "syncDriveClearButton" in drive_ui_js
    assert "submitDriveQuestion" in drive_ui_js
    assert "postDriveAsk" in drive_ui_js
    assert 'nanoFetch("/api/drive/ask"' not in drive_ui_js
    assert "postDriveAsk(question)" in drive_ui_js
    assert 'submitMessage(message, "drive")' not in drive_ui_js
    assert 'id="drive-thread"' in html_text
    assert 'id="drive-sources-drawer"' in html_text
    assert 'id="drive-preview-body"' not in html_text
    assert 'drive: "Google Drive"' in view_session_js
    assert 'open_drive: "drive"' in tool_commands_js
    assert "DRIVE_SECTION_PATTERNS" not in ui_commands_js
    assert 'getActiveViewSession() === "drive"' in voice_js
    assert 'getActiveViewSession() === "drive"' in chat_js
    assert 'id="nano-panel-drive"' in html_text
    assert ".nano-panel-drive" in css_text
    assert "/api/drive/library" in api_doc
    assert "/api/drive/ask" in api_doc
    assert "nano-core auth-google" in api_doc
    assert "nano-core auth-google" in calendar_js
    assert "DELETE" in api_doc or "Clear" in api_doc


def test_static_scripts_are_accounted_for() -> None:
    manifest = set(HOME_JS_MODULES)
    index_html = _load_index_html()
    entry_js = (STATIC_DIR / "home-entry.js").read_text(encoding="utf-8")

    for path in STATIC_DIR.glob("home-*.js"):
        if path.name == "home-entry.js":
            continue
        assert path.name in manifest, f"{path.name} is missing from home-modules.json"

    for path in STATIC_DIR.glob("nano-*.js"):
        assert path.name in index_html or path.name in entry_js, (
            f"{path.name} must be referenced from index.html or home-entry.js"
        )

    modules = list(HOME_JS_MODULES)
    assert modules[0] == "home-dom.js"
    assert modules[-1] == "home-bootstrap.js"
    assert modules.index("home-debug.js") == modules.index("home-ui.js") + 1
    kws_index = modules.index("home-voice-kws.js")
    assert modules.index("home-voice-android-stt.js") == kws_index + 1
    wake_index = modules.index("home-voice-wake.js")
    assert modules.index("home-voice-pending.js") == wake_index + 1
    assert modules.index("home-voice-recognition.js") == wake_index + 2
    assert modules.index("home-voice-tts.js") == wake_index + 3
    assert modules.index("home-voice-playback.js") == wake_index + 4
    boot_index = modules.index("home-boot.js")
    assert modules.index("home-startup-speech.js") == boot_index + 1


def test_split_module_manifest_helpers_match_files() -> None:
    assert _load_ui_js()
    assert _load_voice_js()
    assert _load_tool_commands_js()
    assert "renderState" in _load_ui_js()
    assert "setAnswer" in _load_ui_js()
    assert "flushPendingVoiceSubmit" in _load_voice_js()
    assert "startWakeWordRecognition" in _load_voice_js()
    assert "EXCLUDED_TOOL_COMMAND_IDS" in _load_tool_commands_js()
    assert "renderToolCommands" in _load_tool_commands_js()
    assert "runToolCommand" in _load_tool_commands_js()
