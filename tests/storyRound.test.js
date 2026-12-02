import test from "node:test";
import assert from "node:assert/strict";
import { buildStoryRound, checkGap, checkOrder, splitSentences, storyTargets, validateSentenceCheck } from "../src/storyRound.js";

const story = {
  id: "auto-1",
  text: "Lena hat morgen einen Termin beim Arzt. Sie liest die Zeitung im Zug. Die Frist für die Bewerbung endet am Freitag. Danach geht sie mit Freunden ins Kino.",
  requestedWords: ["der Termin", "die Zeitung", "die Frist"],
  words: [{ word: "Zeitungen", lemma: "Zeitung" }],
};
const vocab = [
  { id: "1", word: "Termin", artikel: "der", translation: "appointment" },
  { id: "2", word: "die Zeitung", translation: "newspaper" },
  { id: "3", word: "Frist", artikel: "die", translation: "deadline" },
  { id: "4", word: "Kühlschrank" },
];

test("sentences split on end punctuation", () => {
  assert.equal(splitSentences(story.text).length, 4);
});

test("targets are saved words the story was built for", () => {
  assert.deepEqual(storyTargets(story, vocab).map((word) => word.id), ["1", "2", "3"]);
});

test("round has gaps from story sentences, one order item and one writing item", () => {
  const round = buildStoryRound(story, vocab, { maxGaps: 2 });
  const gaps = round.filter((item) => item.type === "gap");
  assert.equal(gaps.length, 2);
  assert.equal(gaps[0].before, "Lena hat morgen einen ");
  assert.equal(gaps[0].answer, "Termin");
  assert.equal(gaps[0].after, " beim Arzt.");
  const order = round.find((item) => item.type === "order");
  assert.ok(order.tokens.length >= 4 && order.tokens.length <= 10);
  assert.notDeepEqual(order.shuffled, order.tokens);
  assert.deepEqual([...order.shuffled].sort(), [...order.tokens].sort());
  const write = round.find((item) => item.type === "write");
  assert.equal(write.word, "Frist");
});

test("gap answers ignore case, articles and umlaut spellings", () => {
  const gap = { answer: "Prüfung", accepted: ["Prüfung", "Prüfungen"] };
  assert.equal(checkGap(gap, "die pruefung").correct, true);
  assert.equal(checkGap(gap, "Prüfungen").correct, false);
  assert.equal(checkGap(gap, "Prüfungen").close, true);
  assert.equal(checkGap(gap, "").correct, false);
});

test("order check compares the exact token sequence", () => {
  const item = { tokens: ["Sie", "liest", "die", "Zeitung"] };
  assert.equal(checkOrder(item, ["Sie", "liest", "die", "Zeitung"]), true);
  assert.equal(checkOrder(item, ["Die", "Zeitung", "liest", "sie"]), false);
});

test("sentence check validation rejects incomplete AI output", () => {
  assert.equal(validateSentenceCheck({ correct: true }), null);
  assert.deepEqual(validateSentenceCheck({ correct: false, corrected: "Ich habe einen Termin.", why: "Akkusativ." }), { correct: false, corrected: "Ich habe einen Termin.", why: "Akkusativ." });
});
