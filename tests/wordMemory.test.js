import test from "node:test";
import assert from "node:assert/strict";
import { applyMeetings, memoryKey, memoryOf, memorySummary, pickStoryWords, recordMeeting, statusOf, strengthOf, wordsWaiting } from "../src/wordMemory.js";

const today = "2026-12-02";

test("new words have zero strength and are picked for stories", () => {
  const word = { id: "1", word: "Termin", addedAt: today };
  assert.equal(statusOf(word, today), "new");
  assert.equal(strengthOf(word, today), 0);
  assert.deepEqual(pickStoryWords([word], today).map((item) => item.id), ["1"]);
});

test("reading schedules a new word for tomorrow without advancing it", () => {
  const read = recordMeeting({ word: "Termin" }, "story", today);
  assert.equal(read.memory.stage, 0);
  assert.equal(read.memory.nextDue, "2026-12-03");
  assert.equal(statusOf(read, today), "growing");
  assert.equal(statusOf(read, "2026-12-03"), "fading");
});

test("a right answer on a due word advances; repeats the same day do not", () => {
  let word = recordMeeting({ word: "Frist" }, "story", "2026-12-01");
  word = recordMeeting(word, "right", today);
  assert.equal(word.memory.stage, 1);
  assert.equal(word.memory.nextDue, "2026-12-05");
  word = recordMeeting(word, "right", today);
  assert.equal(word.memory.stage, 1);
});

test("a wrong answer drops a stage and brings the word back tomorrow", () => {
  const word = { word: "Ware", memory: { stage: 3, encounters: 5, lapses: 0, lastSeen: "2026-11-20", nextDue: "2026-12-01" } };
  const after = recordMeeting(word, "wrong", today);
  assert.equal(after.memory.stage, 2);
  assert.equal(after.memory.lapses, 1);
  assert.equal(after.memory.nextDue, "2026-12-03");
});

test("strength fades after the due date", () => {
  const word = { word: "Zeitung", memory: { stage: 2, encounters: 3, lastSeen: "2026-11-20", nextDue: "2026-11-27" } };
  const onTime = strengthOf(word, "2026-11-27");
  const late = strengthOf(word, today);
  assert.ok(late < onTime, `${late} < ${onTime}`);
});

test("older review fields seed memory", () => {
  const memory = memoryOf({ word: "Bahn", srsReps: 3, srsDue: "2026-12-10", srsLastReviewed: "2026-11-30" });
  assert.equal(memory.stage, 2);
  assert.equal(memory.nextDue, "2026-12-10");
});

test("story picker puts fading words first, then new words, within the limit", () => {
  const words = [
    { id: "s", word: "stark", memory: { stage: 4, encounters: 6, nextDue: "2027-01-01" } },
    { id: "f1", word: "Frist", memory: { stage: 1, encounters: 2, nextDue: "2026-11-20" } },
    { id: "f2", word: "Ware", memory: { stage: 3, encounters: 4, nextDue: "2026-12-01" } },
    { id: "n1", word: "Medien", addedAt: "2026-12-02" },
    { id: "n2", word: "Umfrage", addedAt: "2026-12-01" },
    { id: "n2-dup", word: "die Umfrage", addedAt: "2026-11-01" },
  ];
  const picked = pickStoryWords(words, today, { limit: 4 }).map((item) => item.id);
  assert.deepEqual(picked, ["f1", "f2", "n1", "n2"]);
  assert.equal(wordsWaiting(words, today), 4);
  assert.deepEqual(memorySummary(words, today), { new: 2, fading: 2, growing: 0, strong: 1 });
});

test("applyMeetings matches words by key and lets wrong win", () => {
  const words = [{ word: "der Termin" }, { word: "Frist" }];
  const updated = applyMeetings(words, [
    { key: memoryKey("Termin"), kind: "story" },
    { key: memoryKey("Frist"), kind: "right" },
    { key: memoryKey("Frist"), kind: "wrong" },
  ], today);
  assert.equal(updated[0].memory.encounters, 1);
  assert.equal(updated[1].memory.lapses, 1);
});
