const FAST_MODE = new URLSearchParams(window.location.search).get("fast") === "1";
const TIMER_REVEAL_MS = FAST_MODE ? 10 * 1000 : 10 * 60 * 1000;
const BASE_TIMER_SECONDS = 10 * 60;
const TYPE_SPEED_MS = 45;
const PROMPT_EVENTS = [
  { atSeconds: 10 * 60, text: "oh you're impatient", fastOnly: true },
  { atSeconds: 11 * 60, text: "are you sure you still want to be here?" },
  { atSeconds: 15 * 60, text: "nothing has happend yet" },
  { atSeconds: 22 * 60, text: "you could leave if you wanted" },
  { atSeconds: 30 * 60, text: "or stay. hope you're having fun." },
];

const wastedLine = document.getElementById("wasted-line");
const wastedTime = document.getElementById("wasted-time");
const promptLine = document.getElementById("prompt-line");
const promptText = document.getElementById("prompt-text");

let rafId = null;
let isPageVisible = document.visibilityState === "visible";
let lastTickTimestamp = null;
let visibleElapsedMs = 0;
let timerElapsedVisibleMs = 0;
let timerStarted = false;
let typingTimeoutId = null;
let promptLineRevealed = false;
let nextPromptEventIndex = 0;
let activeTypingToken = 0;
let wastedSeconds = BASE_TIMER_SECONDS;

function pad(value) {
  return String(value).padStart(2, "0");
}

function formatDurationFromSeconds(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function applyDuePromptEvents() {
  while (
    nextPromptEventIndex < PROMPT_EVENTS.length &&
    wastedSeconds >= PROMPT_EVENTS[nextPromptEventIndex].atSeconds
  ) {
    const event = PROMPT_EVENTS[nextPromptEventIndex];

    if (!event.fastOnly || FAST_MODE) {
      showPromptMessage(event.text);
    }

    nextPromptEventIndex += 1;
  }
}

function revealElement(element) {
  element.hidden = false;
  requestAnimationFrame(() => {
    element.classList.add("is-visible");
  });
}

function startTimerReveal() {
  if (timerStarted) {
    return;
  }

  timerStarted = true;
  timerElapsedVisibleMs = 0;
  wastedSeconds = BASE_TIMER_SECONDS;
  wastedTime.textContent = formatDurationFromSeconds(wastedSeconds);
  revealElement(wastedLine);
  wastedLine.classList.add("pulse");
  nextPromptEventIndex = 0;

  applyDuePromptEvents();
}

function syncWastedClockFromElapsed() {
  const nextWastedSeconds =
    BASE_TIMER_SECONDS + Math.floor(timerElapsedVisibleMs / 1000);

  if (nextWastedSeconds === wastedSeconds) {
    return;
  }

  wastedSeconds = nextWastedSeconds;
  wastedTime.textContent = formatDurationFromSeconds(wastedSeconds);
  applyDuePromptEvents();
}

function stopPromptTyping() {
  activeTypingToken += 1;

  if (typingTimeoutId !== null) {
    window.clearTimeout(typingTimeoutId);
    typingTimeoutId = null;
  }
}

function typePrompt(text, typingToken, index = 0) {
  if (typingToken !== activeTypingToken) {
    return;
  }

  if (index >= text.length) {
    typingTimeoutId = null;
    return;
  }

  promptText.textContent += text[index];
  typingTimeoutId = window.setTimeout(() => {
    typePrompt(text, typingToken, index + 1);
  }, TYPE_SPEED_MS);
}

function showPromptMessage(text) {
  if (!promptLineRevealed) {
    revealElement(promptLine);
    promptLineRevealed = true;
  }

  stopPromptTyping();
  promptText.textContent = "";
  typePrompt(text, activeTypingToken);
}

function tick(timestamp) {
  if (lastTickTimestamp === null) {
    lastTickTimestamp = timestamp;
    rafId = window.requestAnimationFrame(tick);
    return;
  }

  const deltaMs = timestamp - lastTickTimestamp;
  lastTickTimestamp = timestamp;

  if (isPageVisible) {
    visibleElapsedMs += deltaMs;

    if (!timerStarted && visibleElapsedMs >= TIMER_REVEAL_MS) {
      startTimerReveal();
    }

    if (timerStarted) {
      timerElapsedVisibleMs += deltaMs;
      syncWastedClockFromElapsed();
    }
  }

  rafId = window.requestAnimationFrame(tick);
}

function startTimingLoop() {
  if (rafId !== null) {
    return;
  }

  rafId = window.requestAnimationFrame(tick);
}

function handleVisibilityChange() {
  isPageVisible = document.visibilityState === "visible";
  lastTickTimestamp = null;
}

document.addEventListener("DOMContentLoaded", startTimingLoop);
document.addEventListener("visibilitychange", handleVisibilityChange);

window.addEventListener("beforeunload", () => {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }

  stopPromptTyping();
});
