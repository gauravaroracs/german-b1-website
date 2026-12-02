import React, { useMemo, useState } from "react";
import { ArrowRight, Check, PartyPopper, RotateCcw, Shuffle, Sparkles } from "lucide-react";
import { buildStoryRound, checkGap, checkOrder } from "./storyRound.js";
import { CorrectionDiff, checkLearnerSentence } from "./MySentence.jsx";

const TITLES = { gap: "Lücke", order: "Satzbau", write: "Dein Satz" };
const HINTS = { gap: "Fill the gap with your word, in the form the story used.", order: "Tap the words in the right order.", write: "Write one sentence with this word. AI corrects it." };

function GapStep({ item, onDone }) {
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState(null);
  const submit = (event) => {
    event.preventDefault();
    if (result?.correct || !answer.trim()) return;
    const next = checkGap(item, answer);
    setResult(next);
  };
  return <form onSubmit={submit}>
    <p className="text-lg leading-9">{item.before}<input aria-label="Missing word" value={answer} onChange={(event) => { setAnswer(event.target.value); if (!result?.correct) setResult(null); }} className={`dm-gap-input ${result ? (result.correct ? "is-right" : "is-wrong") : ""}`} autoComplete="off" autoCapitalize="off" spellCheck={false} />{item.after}</p>
    <p className="dm-muted">Hint: {item.hint || "a word you saved"}{item.artikel ? ` · ${item.artikel}` : ""} · starts with “{item.answer.slice(0, 1)}”</p>
    <div className="mt-3 flex flex-wrap gap-2">
      {!result?.correct && <button type="submit" className="dm-btn dm-btn-filled" disabled={!answer.trim()}>Check</button>}
      {result && !result.correct && <button type="button" className="dm-btn dm-btn-text" onClick={() => onDone(false)}>Show answer & continue</button>}
      {result?.correct && <button type="button" className="dm-btn dm-btn-green" onClick={() => onDone(true)}>Weiter <ArrowRight size={16} /></button>}
    </div>
    {result && <p role="status" className={`dm-banner mt-3 ${result.correct ? "dm-banner-good" : "dm-banner-bad"}`}>{result.correct ? "Richtig! 🎉" : result.close ? `Almost: the story uses “${item.answer}”. Try that form.` : "Not quite. Try again or show the answer."}</p>}
  </form>;
}

function OrderStep({ item, onDone }) {
  const [placed, setPlaced] = useState([]);
  const [checked, setChecked] = useState(null);
  const remaining = item.shuffled.map((token, index) => ({ token, index })).filter(({ index }) => !placed.includes(index));
  const tokens = placed.map((index) => item.shuffled[index]);
  const complete = placed.length === item.shuffled.length;
  const check = () => setChecked(checkOrder(item, tokens));
  return <div>
    <div className="dm-order-slot" aria-label="Your sentence">{tokens.map((token, position) => <button key={`${token}-${position}`} type="button" className="dm-token dm-token-placed" onClick={() => { setPlaced((current) => current.filter((_, i) => i !== position)); setChecked(null); }}>{token}</button>)}{!tokens.length && <span className="dm-muted self-center px-2">Tap words below…</span>}</div>
    <div className="mt-3 flex flex-wrap gap-2">{remaining.map(({ token, index }) => <button key={index} type="button" className="dm-token" onClick={() => { setPlaced((current) => [...current, index]); setChecked(null); }}>{token}</button>)}</div>
    <div className="mt-3 flex flex-wrap gap-2">
      {checked !== true && <button type="button" className="dm-btn dm-btn-filled" disabled={!complete} onClick={check}>Check</button>}
      {placed.length > 0 && checked !== true && <button type="button" className="dm-btn dm-btn-text" onClick={() => { setPlaced([]); setChecked(null); }}><RotateCcw size={15} /> Reset</button>}
      {checked === false && <button type="button" className="dm-btn dm-btn-text" onClick={() => onDone(false)}>Show answer & continue</button>}
      {checked === true && <button type="button" className="dm-btn dm-btn-green" onClick={() => onDone(true)}>Weiter <ArrowRight size={16} /></button>}
    </div>
    {checked !== null && <p role="status" className={`dm-banner mt-3 ${checked ? "dm-banner-good" : "dm-banner-bad"}`}>{checked ? "Super Satzbau! 🎉" : "The order isn't right yet. Watch where the verb goes."}</p>}
  </div>;
}

function WriteStep({ item, ai, onDone }) {
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const check = async (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    if (!ai) { onDone(null, { text }); return; }
    setBusy(true); setError("");
    try { setResult(await checkLearnerSentence(ai, item.word, text)); }
    catch (failure) { setError(failure.message || "Could not check the sentence."); }
    finally { setBusy(false); }
  };
  return <form onSubmit={check}>
    <p className="text-lg">Use <strong className="dm-story-word">{item.artikel ? `${item.artikel} ` : ""}{item.word}</strong>{item.hint ? <span className="dm-muted"> ({item.hint})</span> : null}</p>
    <textarea rows={2} className="dm-input mt-2" value={draft} onChange={(event) => { setDraft(event.target.value); setResult(null); }} placeholder="Schreib einen Satz…" aria-label="Your sentence" />
    <div className="mt-3 flex flex-wrap gap-2">
      {!result && <button type="submit" className="dm-btn dm-btn-filled" disabled={!draft.trim() || busy}><Sparkles size={16} />{busy ? "Checking…" : ai ? "Check" : "Save without AI check"}</button>}
      {result && <button type="button" className="dm-btn dm-btn-green" onClick={() => onDone(result.correct, { text: draft.trim(), ...result })}>Save & finish <Check size={16} /></button>}
    </div>
    {error && <p role="status" className="mt-2 text-sm text-rose-700">{error}</p>}
    {result && <div role="status" className="mt-3 space-y-2">{result.correct && result.corrected.trim() === draft.trim() ? <p className="dm-banner dm-banner-good">Perfekt! {result.why}</p> : <><CorrectionDiff original={draft.trim()} corrected={result.corrected} /><p className="dm-banner dm-banner-info">{result.why}</p></>}</div>}
  </form>;
}

/**
 * The 2-minute round after a story. onFinish({ meetings, sentence }) receives
 * memory meetings [{ key, kind }] and the learner's checked sentence (if any).
 */
export default function StoryRound({ story, vocabWords, ai, done = false, onFinish }) {
  const items = useMemo(() => buildStoryRound(story, vocabWords), [story.id, story.text, vocabWords.length]);
  const [step, setStep] = useState(0);
  const [results, setResults] = useState([]);
  const [revealed, setRevealed] = useState("");
  const [finished, setFinished] = useState(done);

  if (!items.length) return null;
  if (finished) return <section className="dm-card dm-confetti" aria-live="polite"><div className="flex items-center gap-3"><span className="dm-icon-chip dm-chip-green"><PartyPopper size={20} /></span><div><h3 className="dm-title-sm">Wortrunde geschafft!</h3><p className="dm-muted">These words got stronger. They'll come back in a later story right before you'd forget them.</p></div></div>
    <button type="button" className="dm-btn dm-btn-text mt-2" onClick={() => { setFinished(false); setStep(0); setResults([]); }}><Shuffle size={15} /> Play again</button></section>;

  const item = items[step];
  const advance = (correct, sentence) => {
    const nextResults = [...results, { item, correct, sentence }];
    if (correct === false && item.type !== "write") setRevealed(item.type === "gap" ? `${item.before}${item.answer}${item.after}` : item.sentence);
    else setRevealed("");
    if (step + 1 < items.length) { setResults(nextResults); setStep(step + 1); return; }
    const meetings = [];
    nextResults.forEach(({ item: entry, correct: right }) => { if (entry.key) meetings.push({ key: entry.key, kind: right === false ? "wrong" : right === true ? "right" : "story" }); });
    const written = nextResults.find((entry) => entry.item.type === "write" && entry.sentence);
    onFinish({ meetings, sentence: written ? { key: written.item.key, ...written.sentence } : null });
    setResults(nextResults);
    setFinished(true);
  };

  return <section className="dm-card" aria-labelledby="story-round-title">
    <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-3"><span className="dm-icon-chip dm-chip-amber"><Sparkles size={19} /></span><div><h3 id="story-round-title" className="dm-title-sm">Wortrunde · {TITLES[item.type]}</h3><p className="dm-muted">{HINTS[item.type]}</p></div></div><span className="dm-overline">{step + 1} / {items.length}</span></div>
    <div className="mt-2 flex gap-1" aria-hidden="true">{items.map((entry, index) => <span key={entry.id} className="h-1.5 flex-1 rounded-full" style={{ background: index < step ? "var(--dm-green)" : index === step ? "var(--dm-primary)" : "#e3e7ee" }} />)}</div>
    {revealed && <p className="dm-banner dm-banner-info mt-3">Answer: {revealed}</p>}
    <div className="dm-round-step mt-3" key={item.id}>
      {item.type === "gap" && <GapStep item={item} onDone={(correct) => advance(correct)} />}
      {item.type === "order" && <OrderStep item={item} onDone={(correct) => advance(correct)} />}
      {item.type === "write" && <WriteStep item={item} ai={ai} onDone={(correct, sentence) => advance(correct, sentence)} />}
    </div>
  </section>;
}
