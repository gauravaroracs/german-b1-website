import React, { useEffect, useRef, useState } from "react";
import { PenLine, Sparkles, Trash2 } from "lucide-react";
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
 * "Mein Satz": write a sentence with the word. Checking saves it automatically:
 * with the AI correction when available, as written when AI is off or fails.
 * ai: async (messages) => text, or null when AI is off.
 * onSave(entry) stores { text, corrected, correct, why, at } on the word.
 */
export default function MySentence({ word, ai, saved = [], onSave, onRemove, today }) {
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState(null);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState("");
  const label = `${word.artikel ? `${word.artikel} ` : ""}${word.word}`;

  const submitRef = useRef(null);
  const submit = async (event) => {
    event?.preventDefault?.();
    const text = draft.trim();
    if (!text || checking) return;
    setNotice(""); setResult(null);
    if (saved.some((entry) => entry.text === text)) { setNotice("You already saved this sentence."); return; }
    if (!ai) {
      onSave({ text, corrected: text, correct: null, why: "", at: today });
      setDraft(""); setNotice("Saved. Turn on AI in Settings to get corrections.");
      return;
    }
    setChecking(true);
    try {
      const checked = await checkLearnerSentence(ai, word.word, text);
      onSave({ text, corrected: checked.corrected, correct: checked.correct, why: checked.why, at: today });
      setResult({ ...checked, text });
      setDraft("");
    } catch (failure) {
      onSave({ text, corrected: text, correct: null, why: "", at: today });
      setDraft("");
      setNotice(`${failure.message || "Could not check this sentence."} It's saved, and you can write another.`);
    } finally { setChecking(false); }
  };

  submitRef.current = submit;
  // Auto-save: once you stop typing for 2.5s and have a real sentence (3+ words), check and save it.
  useEffect(() => {
    const text = draft.trim();
    if (checking || text.split(/\s+/).length < 3) return undefined;
    const timer = setTimeout(() => submitRef.current?.(), 2500);
    return () => clearTimeout(timer);
  }, [draft, checking]);

  return <section className="dm-card dm-card-tonal mt-3" aria-labelledby={`my-sentence-${word.id}`}>
    <div className="flex items-center gap-3"><span className="dm-icon-chip dm-chip-pink"><PenLine size={20} aria-hidden="true" /></span><div><h3 id={`my-sentence-${word.id}`} className="dm-title-sm">Mein Satz</h3><p className="dm-muted">Write your own sentence with <strong>{label}</strong>.</p></div></div>
    <form onSubmit={submit} className="mt-3 space-y-3">
      <label className="sr-only" htmlFor={`my-sentence-input-${word.id}`}>Your sentence</label>
      <textarea id={`my-sentence-input-${word.id}`} rows={2} value={draft} onChange={(event) => { setDraft(event.target.value); setNotice(""); }} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder={`Ich … ${word.word} …`} className="dm-input" />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={!draft.trim() || checking} className="dm-btn dm-btn-filled"><Sparkles size={18} aria-hidden="true" />{checking ? "Checking…" : "Check & save"}</button>
        <span className="dm-muted">Saves by itself when you stop typing.</span>
      </div>
    </form>
    {notice && <p role="status" className="dm-banner dm-banner-info mt-3">{notice}</p>}
    {result && <div role="status" className="mt-3 space-y-2">
      {result.correct && result.corrected.trim() === result.text.trim()
        ? <p className="dm-banner dm-banner-good">Perfekt! 🎉 {result.why}</p>
        : <><CorrectionDiff original={result.text} corrected={result.corrected} /><p className="dm-banner dm-banner-info">{result.why}</p></>}
    </div>}
    {saved.length > 0 && <div className="mt-5"><p className="dm-overline">Your sentences</p><ul className="mt-2 space-y-2">{saved.map((entry, index) => <li key={`${entry.at}-${index}`} className="dm-saved-sentence">
      <div className="min-w-0 flex-1">{entry.correct === false || (entry.corrected && entry.corrected !== entry.text) ? <CorrectionDiff original={entry.text} corrected={entry.corrected} /> : <p className="font-semibold">{entry.corrected || entry.text} {entry.correct ? <span className="dm-ok-tag">✓</span> : null}</p>}</div>
      {onRemove && <button type="button" onClick={() => onRemove(index)} aria-label="Remove sentence" className="dm-icon-btn"><Trash2 size={18} /></button>}
    </li>)}</ul></div>}
  </section>;
}
