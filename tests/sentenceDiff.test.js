import test from "node:test";
import assert from "node:assert/strict";
import { diffWords, markLearnerWords, sameSentence } from "../src/sentenceDiff.js";

test("diff shows moved verb as removed and added", () => {
  const parts = diffWords("Ich weiß, dass er hat angerufen.", "Ich weiß, dass er angerufen hat.");
  assert.equal(parts[0].type, "same");
  const removed = parts.filter((part) => part.type === "removed").map((part) => part.text).join(" ");
  const added = parts.filter((part) => part.type === "added").map((part) => part.text).join(" ");
  assert.ok(removed.length && added.length);
  assert.equal(parts.filter((part) => part.type !== "removed").map((part) => part.text).join(" "), "Ich weiß, dass er angerufen hat.");
  assert.equal(parts.filter((part) => part.type !== "added").map((part) => part.original ?? part.text).join(" "), "Ich weiß, dass er hat angerufen.");
});

test("capitalisation counts as a change", () => {
  const parts = diffWords("ich bin krank.", "Ich bin krank.");
  assert.deepEqual(parts, [{ type: "removed", text: "ich" }, { type: "added", text: "Ich" }, { type: "same", text: "bin krank.", original: "bin krank." }]);
});

test("identical sentences are one same part", () => {
  assert.deepEqual(diffWords("Ich habe einen Termin.", "Ich habe einen Termin."), [{ type: "same", text: "Ich habe einen Termin.", original: "Ich habe einen Termin." }]);
  assert.equal(sameSentence("Ich habe einen Termin.", "Ich  habe einen Termin."), true);
  assert.equal(sameSentence("ich habe", "Ich habe"), false);
});

test("learner words are marked ok or wrong", () => {
  assert.deepEqual(markLearnerWords("Ich habe ein Termin", "Ich habe einen Termin"), [{ ok: true, text: "Ich habe" }, { ok: false, text: "ein" }, { ok: true, text: "Termin" }]);
});

test("a moved sentence-final word keeps its own punctuation on each line", () => {
  const parts = diffWords("Ich habe morgen einen Termin.", "Ich habe einen Termin morgen.");
  assert.equal(parts.filter((part) => part.type !== "added").map((part) => part.original ?? part.text).join(" "), "Ich habe morgen einen Termin.");
});
