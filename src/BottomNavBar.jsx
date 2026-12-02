import React from "react";
import { MAIN_TABS, isActiveTab } from "./StudioNavigation";

export default function BottomNavBar({ activeTab, onNavigate }) {
  return <nav aria-label="Main navigation" className="dm-bottom-nav">
    {MAIN_TABS.map(({ key, label, icon: Icon, tone }) => {
      const active = isActiveTab(key, activeTab);
      return <button key={key} type="button" onClick={() => onNavigate(key)} aria-current={active ? "page" : undefined} className={`dm-bottom-item dm-tone-${tone} ${active ? "is-active" : ""}`}>
        <span className="dm-rail-pill"><Icon size={21} aria-hidden="true" /></span><span className="dm-bottom-label">{label}</span>
      </button>;
    })}
  </nav>;
}
