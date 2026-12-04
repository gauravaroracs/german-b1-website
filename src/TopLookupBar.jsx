import React, { useState } from "react";
import { Search } from "lucide-react";

// A slim bar at the top of every page: paste a word or sentence and translate it from anywhere.
export default function TopLookupBar({ onSubmit }) {
  const [text, setText] = useState("");
  const submit = (event) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
    setText("");
  };
  return (
    <form role="search" aria-label="Translate a word or sentence" className="dm-lookup" onSubmit={submit}>
      <div className="dm-lookup-inner">
        <Search size={20} aria-hidden="true" className="dm-lookup-icon" />
        <input
          className="dm-lookup-input"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Paste a word or sentence…"
          aria-label="Word or sentence to translate"
          autoComplete="off"
          spellCheck={false}
        />
        <button type="submit" className="dm-lookup-btn" disabled={!text.trim()}>
          Translate<span className="dm-lookup-more"> and explain</span>
        </button>
      </div>
    </form>
  );
}
