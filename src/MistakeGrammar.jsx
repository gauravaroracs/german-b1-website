import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, FileText, Loader2, PenLine, RefreshCcw, Shapes, Sparkles } from "lucide-react";
import { buildMistakeGrammarPrompt, collectMistakes, mistakeSignature, shouldRefreshMistakeSet, validateMistakeGrammar } from "./mistakeGrammar.js";
import { pickStoryWords } from "./wordMemory.js";
import { parseJson } from "./MySentence.jsx";

/** Grammar home: an automatic AI set from your mistakes, plus links to the other grammar tools. */
export default function MistakeGrammar({ vocabWords, ai, today, topics = [], saved, setSaved, onNavigate }) {
  const mistakes = collectMistakes(vocabWords);
  const signature = mistakeSignature(mistakes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const started = useRef(false);

  const generate = async () => {
    if (!ai || busy) return;
    setBusy(true); setError("");
    try {
      const response = await ai([
        { role: "system", content: "You are a careful German teacher. Return only valid JSON." },
        { role: "user", content: buildMistakeGrammarPrompt({ mistakes, words: pickStoryWords(vocabWords, today, { limit: 12 }), topics }) },
      ]);
      const items = validateMistakeGrammar(parseJson(response));
      if (!items) throw new Error("The exercises were incomplete. Try again.");
      setSaved({ date: today, signature, items, answers: {} });
    } catch (failure) { setError(failure.message || "Could not build exercises."); }
    finally { setBusy(false); }
  };

  useEffect(() => {
    if (started.current || !ai) return;
    started.current = true;
    if (shouldRefreshMistakeSet(saved, { today, signature })) void generate();
  }, []);

  const items = saved?.items || [];
  const answers = saved?.answers || {};
  const score = items.filter((item, index) => answers[index] === item.answer).length;
  const answered = Object.keys(answers).length;
  const answer = (index, option) => { if (answers[index]) return; setSaved({ ...saved, answers: { ...answers, [index]: option } }); };

  return <div className="mx-auto max-w-4xl space-y-5">
    <header className="pt-2"><p className="dm-overline">Grammatik</p><h1 className="dm-title-lg">Grammar made from your mistakes</h1><p className="dm-muted">{mistakes.length ? `Built from ${mistakes.length} sentence${mistakes.length === 1 ? "" : "s"} you got wrong, using your own words.` : "Write sentences under your words (Mein Satz). Your mistakes become your next exercises. For now: your course topics."}</p></header>

    <section className="dm-card" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-3"><span className="dm-icon-chip dm-chip-purple"><Sparkles size={19} /></span><div><h2 className="dm-title-sm">Your set for today</h2><p className="dm-muted">{items.length ? `${score} of ${items.length} right · ${answered} answered` : busy ? "Building your exercises…" : "No set yet"}</p></div></div>
        {ai && <button type="button" className="dm-btn dm-btn-text" onClick={generate} disabled={busy}><RefreshCcw size={15} /> New set</button>}</div>
      {busy && <p className="mt-3 flex items-center gap-2 dm-muted"><Loader2 size={16} className="animate-spin" /> AI is writing 8 exercises for you…</p>}
      {error && <p role="status" className="dm-banner dm-banner-bad mt-3">{error}</p>}
      {!ai && <p className="dm-banner dm-banner-info mt-3">Add your OpenAI key in Settings and this set builds itself.</p>}
      <ol className="mt-4 space-y-3">{items.map((item, index) => {
        const picked = answers[index];
        const [before, after] = item.sentence.split("___");
        return <li key={`${item.sentence}-${index}`} className="dm-round-step">
          <p className="dm-overline" style={{ color: "var(--dm-purple-on)" }}>{item.topic}</p>
          <p className="mt-1 text-lg leading-8">{before}<span className={picked ? (picked === item.answer ? "dm-fixed" : "dm-wrong") : "dm-gap-input"}>{picked || "     "}</span>{after}</p>
          <div className="mt-2 flex flex-wrap gap-2">{item.options.map((option) => <button key={option} type="button" disabled={Boolean(picked)} onClick={() => answer(index, option)} className={`dm-token ${picked && option === item.answer ? "dm-token-placed" : ""}`}>{option}</button>)}</div>
          {picked && <p className={`dm-banner mt-2 ${picked === item.answer ? "dm-banner-good" : "dm-banner-info"}`}>{picked === item.answer ? "Richtig! " : `Answer: ${item.answer}. `}{item.rule}</p>}
        </li>;
      })}</ol>
    </section>

    <section className="grid gap-3 sm:grid-cols-2">
      {[["GrammarGaps", "10 grammar gaps", "Sprachbausteine round", Shapes, "dm-tile-amber"], ["GrammarTopic", "Grammar topics", "Rules + exercises, topic by topic", BookOpen, "dm-tile-blue"], ["Articles", "der, die, das", "Article practice with your words", PenLine, "dm-tile-green"], ["Writing", "Writing", "Emails and texts with feedback", FileText, "dm-tile-pink"]].map(([tab, title, hint, Icon, tone]) => <button key={tab} type="button" onClick={() => onNavigate(tab)} className={`dm-tile ${tone} flex items-center gap-3 text-left`}><span className="dm-icon-chip" style={{ background: "#fff" }}><Icon size={19} aria-hidden="true" /></span><span className="flex-1"><strong className="block">{title}</strong><span className="text-sm">{hint}</span></span><ArrowRight size={17} aria-hidden="true" /></button>)}
    </section>
  </div>;
}
