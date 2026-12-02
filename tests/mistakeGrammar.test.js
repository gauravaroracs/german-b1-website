import test from "node:test";
import assert from "node:assert/strict";
import { buildMistakeGrammarPrompt, collectMistakes, mistakeSignature, shouldRefreshMistakeSet, validateMistakeGrammar } from "../src/mistakeGrammar.js";

const words = [
  { word: "Termin", mySentences: [{ text: "Ich weiß, dass ich habe einen Termin.", corrected: "Ich weiß, dass ich einen Termin habe.", correct: false, why: "Verb at the end after dass.", at: "2026-12-02" }, { text: "Ich habe einen Termin.", corrected: "Ich habe einen Termin.", correct: true, at: "2026-12-01" }] },
  { word: "Frist" },
];

test("collects only wrong sentences", () => {
  const mistakes = collectMistakes(words);
  assert.equal(mistakes.length, 1);
  assert.equal(mistakes[0].word, "Termin");
  assert.match(buildMistakeGrammarPrompt({ mistakes, words, topics: ["Passiv"] }), /dass ich habe einen Termin/);
});

const item = (overrides = {}) => ({ topic: "Verb am Ende", sentence: "Ich glaube, dass er morgen ___.", answer: "kommt", options: ["kommt", "kommen", "kam"], rule: "After dass the verb goes to the end.", ...overrides });

test("validation keeps well-formed items and needs at least four", () => {
  assert.equal(validateMistakeGrammar({ items: [item(), item(), item()] }), null);
  const result = validateMistakeGrammar({ items: [item(), item(), item(), item(), item({ options: ["a", "b"] }), item({ sentence: "no gap" })] });
  assert.equal(result.length, 4);
});

test("refresh when empty, when mistakes change, or next day after finishing", () => {
  const signature = mistakeSignature(collectMistakes(words));
  assert.equal(shouldRefreshMistakeSet(null, { today: "2026-12-02", signature }), true);
  const saved = { date: "2026-12-02", signature, items: [item()], answers: {} };
  assert.equal(shouldRefreshMistakeSet(saved, { today: "2026-12-02", signature }), false);
  assert.equal(shouldRefreshMistakeSet(saved, { today: "2026-12-02", signature: "other" }), true);
  assert.equal(shouldRefreshMistakeSet(saved, { today: "2026-12-03", signature }), false);
  assert.equal(shouldRefreshMistakeSet({ ...saved, answers: { 0: "kommt" } }, { today: "2026-12-03", signature }), true);
});
