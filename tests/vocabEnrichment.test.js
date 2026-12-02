import test from "node:test";
import assert from "node:assert/strict";
import { mergeVocabEnrichment } from "../src/vocabEnrichment.js";

test("enrichment preserves learner data and existing forms", () => {
  const word = { id: "1", word: "gehen", note: "my note", srsReps: 4, forms: { Past: "ging" }, memoryTip: "Picture this example: example" };
  const result = mergeVocabEnrichment(word, { wordType: "verb", memoryTip: "Picture walking home.", forms: { Past: "ging", Perfect: "ist gegangen" } });
  assert.equal(result.note, "my note");
  assert.equal(result.srsReps, 4);
  assert.deepEqual(result.forms, { Past: "ging", Perfect: "ist gegangen" });
  assert.equal(result.memoryTip, "Picture walking home.");
});

test("retains existing tip and rejects incomplete grammar", () => {
  assert.equal(mergeVocabEnrichment({ memoryTip: "My own tip" }, { wordType: "adverb", memoryTip: "New cue" }).memoryTip, "My own tip");
  assert.throws(() => mergeVocabEnrichment({}, { wordType: "verb", memoryTip: "cue", forms: {} }), /Incomplete/);
  assert.throws(() => mergeVocabEnrichment({}, { wordType: "noun", memoryTip: "cue" }), /Incomplete/);
  assert.throws(() => mergeVocabEnrichment({}, { wordType: "noun", artikel: "unknown", memoryTip: "cue" }), /Incomplete/);
  assert.throws(() => mergeVocabEnrichment({}, { wordType: "verb", forms: ["ging"], memoryTip: "cue" }), /Incomplete/);
  assert.throws(() => mergeVocabEnrichment({}, { wordType: "v", forms: {}, memoryTip: "cue" }), /Incomplete/);
  assert.throws(() => mergeVocabEnrichment({}, { wordType: "n", memoryTip: "cue" }), /Incomplete/);
});

test("compound analysis is structured and enrichment retains learner fields", async () => {
  const { normalizeCompound } = await import("../src/vocabEnrichment.js");
  assert.equal(normalizeCompound({ parts: [{ form: "Haus", meaning: "house" }], explanation: "x" }), null);
  assert.equal(normalizeCompound({ parts: [{ form: "Haus", meaning: "house" }, { form: "", meaning: "" }, { form: "tür", meaning: "door" }], explanation: "x" }), null);
  const compound = { parts: [{ form: "Haus", meaning: "house" }, { form: "tür", meaning: "door" }], explanation: "A door of a house." };
  const word = { id: "x", wordType: "noun", artikel: "die", note: "mine", srsReps: 8, contexts: [{ sentence: "corrected" }] };
  const result = mergeVocabEnrichment(word, { wordType: "noun", artikel: "die", memoryTip: "cue", compoundBreakdown: compound });
  assert.deepEqual(result.compoundBreakdown, compound);
  assert.equal(result.id, "x");
  assert.equal(result.note, "mine");
  assert.equal(result.srsReps, 8);
  assert.deepEqual(result.contexts, word.contexts);
});

test("enrichment does not mix conflicting grammatical analyses", () => {
  const saved = { word: "Leiter", wordType: "noun", artikel: "die", translation: "ladder" };
  assert.throws(() => mergeVocabEnrichment(saved, { wordType: "verb", memoryTip: "cue", forms: { Present: "leitet" } }), /differs/);
  assert.equal(saved.artikel, "die");
});

test("equivalent word-type labels do not prevent enrichment", () => {
  const enriched = mergeVocabEnrichment({ word: "schnell", wordType: "adj" }, { wordType: "adjective", memoryTip: "A quick runner." });
  assert.equal(enriched.wordType, "adj");
  assert.equal(enriched.enrichmentVersion, 2);
});
