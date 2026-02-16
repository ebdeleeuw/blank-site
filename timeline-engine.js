export function createTimelineEngine({
  fastMode,
  timerRevealMs,
  baseTimerSeconds,
  promptEvents,
}) {
  let visibleElapsedMs = 0;
  let timerElapsedVisibleMs = 0;
  let timerStarted = false;
  let wastedSeconds = baseTimerSeconds;
  let nextPromptEventIndex = 0;

  function emitLatestDuePromptEvent(events) {
    let latestPrompt = null;

    while (
      nextPromptEventIndex < promptEvents.length &&
      wastedSeconds >= promptEvents[nextPromptEventIndex].atSeconds
    ) {
      const event = promptEvents[nextPromptEventIndex];

      if (!event.fastOnly || fastMode) {
        latestPrompt = event;
      }

      nextPromptEventIndex += 1;
    }

    if (latestPrompt !== null) {
      events.push({
        type: "prompt",
        text: latestPrompt.text,
        atSeconds: latestPrompt.atSeconds,
      });
    }
  }

  function startTimer(events) {
    if (timerStarted) {
      return;
    }

    timerStarted = true;
    timerElapsedVisibleMs = 0;
    wastedSeconds = baseTimerSeconds;
    nextPromptEventIndex = 0;

    events.push({
      type: "timer-reveal",
      wastedSeconds,
    });

    emitLatestDuePromptEvent(events);
  }

  function applyTimerStep(elapsedMs, events) {
    timerElapsedVisibleMs += elapsedMs;
    const nextWastedSeconds =
      baseTimerSeconds + Math.floor(timerElapsedVisibleMs / 1000);

    if (nextWastedSeconds > wastedSeconds) {
      wastedSeconds = nextWastedSeconds;
      events.push({
        type: "time-update",
        wastedSeconds,
      });
      emitLatestDuePromptEvent(events);
    }
  }

  function advanceVisibleTime(deltaMs) {
    const events = [];

    if (!(deltaMs > 0)) {
      return events;
    }

    let remainingMs = deltaMs;
    if (!timerStarted) {
      const msUntilReveal = timerRevealMs - visibleElapsedMs;

      if (msUntilReveal > remainingMs) {
        visibleElapsedMs += remainingMs;
        return events;
      }

      if (msUntilReveal > 0) {
        visibleElapsedMs += msUntilReveal;
        remainingMs -= msUntilReveal;
      }

      startTimer(events);
    }

    if (timerStarted && remainingMs > 0) {
      applyTimerStep(remainingMs, events);
    }

    return events;
  }

  function getState() {
    return {
      visibleElapsedMs,
      timerElapsedVisibleMs,
      timerStarted,
      wastedSeconds,
      nextPromptEventIndex,
    };
  }

  function reset() {
    visibleElapsedMs = 0;
    timerElapsedVisibleMs = 0;
    timerStarted = false;
    wastedSeconds = baseTimerSeconds;
    nextPromptEventIndex = 0;
  }

  return {
    advanceVisibleTime,
    getState,
    reset,
  };
}
