import React from "react";
import { BookMarked, BookOpen, Home, Settings, Sparkles } from "lucide-react";

// Four places only. Settings sits behind the gear.
export const MAIN_TABS = [
  { key: "Home", label: "Heute", hint: "Today", icon: Home, tone: "blue" },
  { key: "Words", label: "Wörter", hint: "Words", icon: BookMarked, tone: "green" },
  { key: "Stories", label: "Geschichten", hint: "Stories", icon: Sparkles, tone: "pink" },
  { key: "Grammar", label: "Grammatik", hint: "Grammar", icon: BookOpen, tone: "amber" },
];

const GRAMMAR_PAGES = new Set(["Grammar", "GrammarTopic", "GrammarGaps", "Articles", "Lessons", "Writing"]);
const WORD_PAGES = new Set(["Words", "Vocab", "VocabTop1000"]);
export const isActiveTab = (key, activeTab) => key === activeTab || (key === "Words" && WORD_PAGES.has(activeTab)) || (key === "Grammar" && GRAMMAR_PAGES.has(activeTab));

export default function StudioNavigation({ activeTab, onNavigate, onSignOut }) {
  return <>
    <aside className="dm-rail" aria-label="Main navigation">
      <button type="button" className="dm-brand" onClick={() => onNavigate("Home")} aria-label="Deutsch Meister home"><span className="dm-brand-mark" aria-hidden="true">D</span></button>
      <nav className="dm-rail-items">{MAIN_TABS.map(({ key, label, icon: Icon, tone }) => {
        const active = isActiveTab(key, activeTab);
        return <button key={key} type="button" onClick={() => onNavigate(key)} aria-current={active ? "page" : undefined} className={`dm-rail-item dm-tone-${tone} ${active ? "is-active" : ""}`}>
          <span className="dm-rail-pill"><Icon size={22} aria-hidden="true" /></span><span className="dm-rail-label">{label}</span>
        </button>;
      })}</nav>
      <div className="dm-rail-footer">
        <button type="button" onClick={() => onNavigate("Dashboard")} aria-current={activeTab === "Dashboard" ? "page" : undefined} className={`dm-rail-item ${activeTab === "Dashboard" ? "is-active" : ""}`} aria-label="Settings and backup"><span className="dm-rail-pill"><Settings size={20} aria-hidden="true" /></span><span className="dm-rail-label">Settings</span></button>
        {onSignOut && <button type="button" onClick={onSignOut} className="dm-text-btn">Sign out</button>}
      </div>
    </aside>
    <header className="dm-topbar">
      <button type="button" className="dm-brand-row" onClick={() => onNavigate("Home")}><span className="dm-brand-mark" aria-hidden="true">D</span><strong>Deutsch Meister</strong></button>
      <button type="button" onClick={() => onNavigate("Dashboard")} className="dm-icon-btn" aria-label="Settings and backup"><Settings size={20} /></button>
    </header>
  </>;
}
