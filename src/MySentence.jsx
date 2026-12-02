import React, { useState } from "react";
import { Check, PenLine, Sparkles, Trash2 } from "lucide-react";
import { diffWords } from "./sentenceDiff.js";
import { buildSentenceCheckPrompt, validateSentenceCheck } from "./storyRound.js";

export function parseJson(text = "") {
  return JSON.parse(String(text).replace(/```json|```/g, "").trim());
}

/** Shows the learner sentence with wrong words in red and the correction with fixes in green. */
export function CorrectionDiff({ original, corrected }) {
  const parts = diffWords(original, corrected);
  return <div className="dm-diff">
    <p className="dm-diff-line"><span className="dm-diff-label">You wrote</span>{parts.filter((part) => part.type !== "added").map((part, index) => <span key={index} className={part.type === "removed" ? "dm-wrong" : "dm-ok"}>{part.original ?? part.text} </span>)}</p>
    <p className="dm-diff-line"><span className="dm-diff-label">Correct</span>{parts.filter((part) => part.type !== "removed").map((part, index) => <span key={index} className={part.type === "added" ? "dm-fixed" : "dm-ok"}>{part.text} </span>)}</p>
  </div>;
}

export async function checkLearnerSentence(ai, word, sentence) {
  const response = await ai([
    { role: "system", content: "You are a careful, friendly German teacher. Return only valid JSON." },
    { role: "user", content: buildSentenceCheckPrompt(word, sentence) },
  ]);
  const result = validateSentenceCheck(parseJson(response));
  if (!result) throw new Error("The correction was incomplete. Try again.");
  return result;
}

/**
 * "Mein Satz": write a sentence with the word, let AI correct it, then save it on the word.
 * ai: async (messages) => text, or null when AI is off.
 * onSave(entry) stores { text, corrected, correct, why, at } on the word.
 */
export default function MySentence({ word, ai, saved = [], onSave, onRemove, today }) {
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const label = `${word.artikel ? `${word.artikel} ` : ""}${word.word}`;

  const check = async (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || checking) return;
    if (!ai) { setError("AI is off, so this sentence can't be checked. You can still save it."); return; }
    setChecking(true); setError(""); setResult(null);
    try { setResult(await checkLearnerSentence(ai, word.word, text)); }
    catch (failure) { setError(failure.message || "Could not check this sentence. Try again."); }
    finally { setChecking(false); }
  };

  const save = () => {
    const text = draft.trim();
    if (!text) return;
    onSave({ text, corrected: result?.corrected || text, correct: result ? result.correct : null, why: result?.why || "", at: today });
    setDraft(""); setResult(null); setError("");
  };

  return <section className="dm-card dm-card-tonal mt-3" aria-labelledby={`my-sentence-${word.id}`}>
    <div className="flex items-center gap-2"><span className="dm-icon-chip dm-chip-pink"><PenLine size={17} aria-hidden="true" /></span><div><h3 id={`my-sentence-${word.id}`} className="dm-title-sm">Mein Satz</h3><p className="dm-muted">Write your own sentence with <strong>{label}</strong>.</p></div></div>
    <form onSubmit={check} className="mt-3 space-y-2">
      <label className="sr-only" htmlFor={`my-sentence-input-${word.id}`}>Your sentence</label>
      <textarea id={`my-sentence-input-${word.id}`} rows={2} value={draft} onChange={(event) => { setDraft(event.target.value); setResult(null); }} placeholder={`Ich … ${word.word} …`} className="dm-input" />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!draft.trim() || checking} className="dm-btn dm-btn-filled"><Sparkles size={16} aria-hidden="true" />{checking ? "Checking…" : "Check my sentence"}</button>
        {(result || error) && <button type="button" onClick={save} className="dm-btn dm-btn-tonal"><Check size={16} aria-hidden="true" />Save sentence</button>}
      </div>
    </form>
    {error && <p role="status" className="mt-2 text-sm text-rose-700">{error}</p>}
    {result && <div role="status" className="mt-3 space-y-2">
      {result.correct && result.corrected.trim() === draft.trim()
        ? <p className="dm-banner dm-banner-good">Perfekt! 🎉 {result.why}</p>
        : <><CorrectionDiff original={draft.trim()} corrected={result.corrected} /><p className="dm-banner dm-banner-info">{result.why}</p></>}
    </div>}
    {saved.length > 0 && <div className="mt-4"><p className="dm-overline">Your sentences</p><ul className="mt-2 space-y-2">{saved.map((entry, index) => <li key={`${entry.at}-${index}`} className="dm-saved-sentence">
      <div className="min-w-0 flex-1">{entry.correct === false || (entry.corrected && entry.corrected !== entry.text) ? <CorrectionDiff original={entry.text} corrected={entry.corrected} /> : <p className="font-medium">{entry.corrected || entry.text} {entry.correct ? <span className="dm-ok-tag">✓</span> : null}</p>}</div>
      {onRemove && <button type="button" onClick={() => onRemove(index)} aria-label="Remove sentence" className="dm-icon-btn"><Trash2 size={15} /></button>}
    </li>)}</ul></div>}
  </section>;
}
