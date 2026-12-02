import React from "react";
import { ArrowRight, BookOpen, Flame, Loader2, RefreshCcw, Sparkles, Wand2 } from "lucide-react";
import { grammarPractisedToday } from "./grammarSession";
import { memorySummary, pickStoryWords, statusOf, strengthOf } from "./wordMemory.js";

const dateKey = () => {
  const today = new Date();
  return [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-");
};

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 11 ? "Guten Morgen" : hour < 18 ? "Hallo" : "Guten Abend";
};

export function StrengthBadge({ word, today }) {
  const status = statusOf(word, today);
  const value = strengthOf(word, today);
  return <span className={`dm-strength dm-status-${status}`} title={`${status} · ${value}%`}><span className="dm-strength-bar"><span style={{ width: `${Math.max(status === "new" ? 6 : 8, value)}%` }} /></span></span>;
}

const TILES = [
  ["new", "New", "dm-tile-blue", "Waiting for their first story"],
  ["fading", "Fading", "dm-tile-pink", "Coming back in the next story"],
  ["growing", "Growing", "dm-tile-amber", "Getting stronger"],
  ["strong", "Strong", "dm-tile-green", "In your long-term memory"],
];

export default function Home({ vocabWords, blockData, grammarSession, dailyStory, dailyPreparation, dailyAiEnabled, dailyAiAvailable, onToggleDailyAI, onPrepareDailyStory, onOpenDailyStory, roundDone = false, onStoryWithWords, onNavigate }) {
  const today = dateKey();
  const summary = memorySummary(vocabWords, today);
  const nextWords = pickStoryWords(vocabWords, today, { limit: 8 });
  const grammarDone = grammarPractisedToday(blockData, grammarSession, today);
  const status = dailyPreparation?.date === today ? dailyPreparation.status : "";
  const isToday = dailyStory?.dailyDate === today;
  const preparing = status === "preparing";

  return <div className="mx-auto max-w-5xl space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3 pt-2">
      <div><p className="dm-overline">{new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })}</p><h1 className="dm-title-lg">{greeting()}! 👋</h1><p className="dm-muted">Read a story made from your words, then play a quick Wortrunde.</p></div>
      <div className="dm-pill"><Flame size={16} color="#f9ab00" aria-hidden="true" /> {vocabWords.length} words saved</div>
    </header>

    <section className="dm-tile dm-tile-pink relative overflow-hidden" aria-labelledby="today-story">
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,.35)" }} />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-14 right-24 h-32 w-32 rounded-[40%]" style={{ background: "rgba(208,24,132,.12)", transform: "rotate(25deg)" }} />
      <p className="dm-overline" style={{ color: "#a0105f" }}><Sparkles size={13} className="inline" aria-hidden="true" /> {isToday ? "Your story for today" : "Your next story"}</p>
      <h2 id="today-story" className="mt-2 text-2xl font-black leading-tight sm:text-3xl">{preparing ? "Writing a story with your words…" : dailyStory ? dailyStory.title : "Save a few words to get your first story"}</h2>
      {dailyStory && !preparing && <p className="mt-2 max-w-2xl text-[15px] leading-7 opacity-90">{dailyStory.text.slice(0, 180)}{dailyStory.text.length > 180 ? "…" : ""}</p>}
      {preparing && <p className="mt-2 flex items-center gap-2"><Loader2 className="animate-spin" size={16} aria-hidden="true" /> Using {nextWords.slice(0, 6).map((word) => word.word).join(", ")}</p>}
      <div className="relative mt-4 flex flex-wrap gap-2">
        {dailyStory && !preparing && <button type="button" className="dm-btn dm-btn-pink" onClick={onOpenDailyStory}>{roundDone ? "Read again" : "Read & play Wortrunde"} <ArrowRight size={16} /></button>}
        {!dailyStory && <button type="button" className="dm-btn dm-btn-pink" onClick={() => onNavigate("Words")}>Add words <ArrowRight size={16} /></button>}
        {status === "failed" && dailyAiAvailable && <button type="button" className="dm-btn dm-btn-tonal" onClick={() => onPrepareDailyStory({ force: true })}><RefreshCcw size={15} /> Try again</button>}
      </div>
      {status === "failed" && <p role="status" className="mt-2 text-sm font-semibold">{dailyPreparation.error || "The story couldn't be written."}</p>}
      {!dailyAiAvailable && <p className="mt-2 text-sm font-semibold">AI is off, so you're reading a built-in story. Add your OpenAI key in Settings to get stories made from your words.</p>}
      {roundDone && isToday && <p className="mt-2 text-sm font-semibold">✓ Wortrunde done. A new story appears by itself once 4 or more words are waiting again.</p>}
    </section>

    <section aria-labelledby="memory-title">
      <div className="mb-2 flex items-center justify-between"><h2 id="memory-title" className="dm-title-sm">Your word memory</h2><button type="button" className="dm-btn dm-btn-text" onClick={() => onNavigate("Words")}>All words <ArrowRight size={15} /></button></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{TILES.map(([key, label, tone, hint]) => <div key={key} className={`dm-tile ${tone}`}><p className="text-4xl font-black">{summary[key]}</p><p className="font-extrabold">{label}</p><p className="text-xs opacity-80">{hint}</p></div>)}</div>
    </section>

    {nextWords.length > 0 && <section className="dm-card" aria-labelledby="next-words">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 id="next-words" className="dm-title-sm">Up next in your stories</h2><p className="dm-muted">Fading words come first, then the newest ones.</p></div>
        {dailyAiAvailable && <button type="button" className="dm-btn dm-btn-tonal" onClick={() => onStoryWithWords(nextWords.slice(0, 6).map((word) => word.id))}><Wand2 size={16} /> Story with these now</button>}</div>
      <div className="mt-3 flex flex-wrap gap-2">{nextWords.map((word) => <span key={word.id} className={`dm-pill ${word.artikel ? `dm-pill-${word.artikel}` : ""}`}>{word.artikel ? `${word.artikel} ` : ""}{word.word}<StrengthBadge word={word} today={today} /></span>)}</div>
    </section>}

    <section className="grid gap-3 md:grid-cols-2">
      <button type="button" onClick={() => onNavigate("GrammarGaps")} className="dm-tile dm-tile-amber flex items-center gap-3 text-left"><span className="dm-icon-chip" style={{ background: "#fff" }}><BookOpen size={20} aria-hidden="true" /></span><span className="flex-1"><strong className="block text-lg">10 grammar gaps</strong><span className="text-sm">{grammarDone ? "Done today ✓ Want another round?" : "A quick Sprachbausteine round"}</span></span><ArrowRight size={18} aria-hidden="true" /></button>
      <button type="button" onClick={() => onNavigate("Grammar")} className="dm-tile dm-tile-purple flex items-center gap-3 text-left"><span className="dm-icon-chip" style={{ background: "#fff" }}><Sparkles size={20} aria-hidden="true" /></span><span className="flex-1"><strong className="block text-lg">Grammar for your mistakes</strong><span className="text-sm">AI builds exercises from the errors in your sentences</span></span><ArrowRight size={18} aria-hidden="true" /></button>
    </section>

    <label className="flex items-center gap-2 text-sm font-semibold text-[#5f6368]"><input type="checkbox" checked={dailyAiEnabled} onChange={onToggleDailyAI} style={{ accentColor: "#1a73e8" }} /> Make stories automatically from my words (uses your OpenAI key)</label>
  </div>;
}
