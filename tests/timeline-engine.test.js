import test from "node:test";
import assert from "node:assert/strict";

import { createTimelineEngine } from "../timeline-engine.js";

const BASE_TIMER_SECONDS = 10 * 60;
const REGULAR_REVEAL_MS = 10 * 60 * 1000;
const FAST_REVEAL_MS = 10 * 1000;
const PROMPT_EVENTS = [
  { atSeconds: 10 * 60, text: "oh you're impatient", fastOnly: true },
  { atSeconds: 11 * 60, text: "are you sure you still want to be here?" },
  { atSeconds: 15 * 60, text: "nothing has happend yet" },
  { atSeconds: 22 * 60, text: "you could leave if you wanted" },
  { atSeconds: 30 * 60, text: "or stay. hope you're having fun." },
];

function createEngine(fastMode = false) {
  return createTimelineEngine({
    fastMode,
    timerRevealMs: fastMode ? FAST_REVEAL_MS : REGULAR_REVEAL_MS,
    baseTimerSeconds: BASE_TIMER_SECONDS,
    promptEvents: PROMPT_EVENTS,
  });
}

function getPromptTexts(events) {
  return events.filter((event) => event.type === "prompt").map((event) => event.text);
}

test("regular mode reveals timer at exactly 10 visible minutes", () => {
  const engine = createEngine(false);

  let events = engine.advanceVisibleTime(REGULAR_REVEAL_MS - 1);
  assert.equal(events.length, 0);
  assert.equal(engine.getState().timerStarted, false);

  events = engine.advanceVisibleTime(1);
  assert.deepEqual(events, [{ type: "timer-reveal", wastedSeconds: 600 }]);
  assert.equal(engine.getState().timerStarted, true);
});

test("fast mode shows immediate impatience prompt and 11:00 prompt", () => {
  const engine = createEngine(true);

  const revealEvents = engine.advanceVisibleTime(FAST_REVEAL_MS);
  assert.deepEqual(revealEvents, [
    { type: "timer-reveal", wastedSeconds: 600 },
    { type: "prompt", text: "oh you're impatient", atSeconds: 600 },
  ]);

  const minuteEvents = engine.advanceVisibleTime(60 * 1000);
  assert.ok(
    minuteEvents.some(
      (event) =>
        event.type === "prompt" && event.text === "are you sure you still want to be here?",
    ),
  );
});

test("large delta preserves ordered unique milestone prompts", () => {
  const engine = createEngine(false);

  const allEvents = [
    ...engine.advanceVisibleTime(REGULAR_REVEAL_MS),
    ...engine.advanceVisibleTime(20 * 60 * 1000),
  ];

  assert.deepEqual(getPromptTexts(allEvents), ["or stay. hope you're having fun."]);
});

test("crossing reveal and 11:00 in one advance emits reveal before first prompt", () => {
  const engine = createEngine(false);
  const events = engine.advanceVisibleTime(11 * 60 * 1000);

  const revealIndex = events.findIndex((event) => event.type === "timer-reveal");
  const promptIndex = events.findIndex(
    (event) => event.type === "prompt" && event.text === "are you sure you still want to be here?",
  );

  assert.ok(revealIndex >= 0);
  assert.ok(promptIndex > revealIndex);
});

test("milestones are not re-fired after first emission", () => {
  const engine = createEngine(false);

  engine.advanceVisibleTime(REGULAR_REVEAL_MS);
  const firstPass = engine.advanceVisibleTime(5 * 60 * 1000);
  assert.deepEqual(getPromptTexts(firstPass), ["nothing has happend yet"]);

  const secondPass = engine.advanceVisibleTime(10 * 1000);
  assert.deepEqual(getPromptTexts(secondPass), []);
});

test("large jumps emit a bounded number of time-update events", () => {
  const engine = createEngine(false);
  engine.advanceVisibleTime(REGULAR_REVEAL_MS);

  const largeJumpEvents = engine.advanceVisibleTime(20 * 60 * 1000);
  const timeUpdates = largeJumpEvents.filter((event) => event.type === "time-update");

  assert.equal(timeUpdates.length, 1);
  assert.equal(timeUpdates[0].wastedSeconds, 30 * 60);
});
