const DEFAULT_MAX_STEP_MS = 1000;

export function createTimelineEngine({
  fastMode,
  timerRevealMs,
  baseTimerSeconds,
  promptEvents,
  maxStepMs = DEFAULT_MAX_STEP_MS,
}) {
  let visibleElapsedMs = 0;
  let timerElapsedVisibleMs = 0;
  let timerStarted = false;
  let wastedSeconds = baseTimerSeconds;
  let nextPromptEventIndex = 0;

  function emitDuePromptEvents(events) {
    while (
      nextPromptEventIndex < promptEvents.length &&
      wastedSeconds >= promptEvents[nextPromptEventIndex].atSeconds
    ) {
      const event = promptEvents[nextPromptEventIndex];

      if (!event.fastOnly || fastMode) {
        events.push({
          type: "prompt",
          text: event.text,
          atSeconds: event.atSeconds,
        });
      }

      nextPromptEventIndex += 1;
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

    emitDuePromptEvents(events);
  }

  function applyTimerStep(stepMs, events) {
    timerElapsedVisibleMs += stepMs;
    const nextWastedSeconds =
      baseTimerSeconds + Math.floor(timerElapsedVisibleMs / 1000);

    while (wastedSeconds < nextWastedSeconds) {
      wastedSeconds += 1;
      events.push({
        type: "time-update",
        wastedSeconds,
      });
      emitDuePromptEvents(events);
    }
  }

  function advanceVisibleTime(deltaMs) {
    const events = [];

    if (!(deltaMs > 0)) {
      return events;
    }

    let remainingMs = deltaMs;
    while (remainingMs > 0) {
      let stepMs = Math.min(remainingMs, maxStepMs);
      remainingMs -= stepMs;

      while (stepMs > 0) {
        if (!timerStarted) {
          const msUntilReveal = timerRevealMs - visibleElapsedMs;

          if (msUntilReveal <= 0) {
            startTimer(events);
            continue;
          }

          if (stepMs < msUntilReveal) {
            visibleElapsedMs += stepMs;
            stepMs = 0;
            continue;
          }

          visibleElapsedMs += msUntilReveal;
          stepMs -= msUntilReveal;
          startTimer(events);
          continue;
        }

        applyTimerStep(stepMs, events);
        stepMs = 0;
      }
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
