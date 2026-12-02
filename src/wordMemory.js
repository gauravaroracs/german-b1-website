// Word memory without flashcards: words are "met" in stories and short rounds.
// Each word has a stage; the next meeting is due after MEMORY_STEPS[stage] days.
// Strength fades once a word is overdue, which pulls it into the next story.

export const MEMORY_STEPS = Object.freeze([1, 3, 7, 14, 30, 60]);
const LAST_STAGE = MEMORY_STEPS.length - 1;
const DAY_MS = 24 * 60 * 60 * 1000;

const dayNumber = (key) => {
  const time = Date.parse(`${String(key || "").slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(time) ? Math.floor(time / DAY_MS) : null;
};

export function addDays(key, days) {
  const base = dayNumber(key);
  if (base == null) return key;
  return new Date((base + days) * DAY_MS).toISOString().slice(0, 10);
}

export const memoryKey = (value = "") => String(value || "")
  .toLocaleLowerCase("de")
  .trim()
  .replace(/^(der|die|das|ein|eine|sich)\s+/u, "")
  .replace(/[^\p{L}\p{N}]/gu, "");

const clampStage = (value) => Math.max(0, Math.min(LAST_STAGE, Math.round(Number(value) || 0)));

/** Memory state for a word, seeded from older review fields when absent. */
export function memoryOf(word = {}) {
  const stored = word.memory && typeof word.memory === "object" ? word.memory : null;
  if (stored) {
    return {
      stage: clampStage(stored.stage),
      encounters: Math.max(0, Number(stored.encounters) || 0),
      lapses: Math.max(0, Number(stored.lapses) || 0),
      lastSeen: stored.lastSeen || "",
      nextDue: stored.nextDue || "",
    };
  }
  const reps = Math.max(0, Number(word.srsReps) || 0);
  const reviewed = word.srsLastReviewed || "";
  return {
    stage: clampStage(reps > 0 ? reps - 1 : 0),
    encounters: reps,
    lapses: Math.max(0, Number(word.srsLapses) || 0),
    lastSeen: reviewed,
    nextDue: reps > 0 ? (word.srsDue || reviewed) : "",
  };
}

/** 0-100. New words are 0; overdue words fade with a half-life of their step. */
export function strengthOf(word, today) {
  const memory = memoryOf(word);
  if (!memory.encounters) return 0;
  const base = Math.round(((memory.stage + 1) / MEMORY_STEPS.length) * 100);
  const due = dayNumber(memory.nextDue);
  const now = dayNumber(today);
  if (due == null || now == null || now <= due) return base;
  const overdue = now - due;
  return Math.max(5, Math.round(base * 0.5 ** (overdue / MEMORY_STEPS[memory.stage])));
}

export function isDue(word, today) {
  const memory = memoryOf(word);
  if (!memory.encounters) return true;
  const due = dayNumber(memory.nextDue);
  const now = dayNumber(today);
  return due == null || now == null || due <= now;
}

/** "new" | "fading" | "growing" | "strong" */
export function statusOf(word, today) {
  const memory = memoryOf(word);
  if (!memory.encounters) return "new";
  if (isDue(word, today)) return "fading";
  return memory.stage >= 3 ? "strong" : "growing";
}

export const STATUS_LABELS = Object.freeze({ new: "New", fading: "Fading", growing: "Growing", strong: "Strong" });

/**
 * Record one meeting.
 * kind: "story" (read it in a story), "right" (recalled or used correctly), "wrong".
 * Reading never advances a stage; it schedules the next meeting so new words return soon.
 * Correct answers advance only when the word was due, so repeats in one day do not inflate.
 */
export function recordMeeting(word, kind, today) {
  const memory = memoryOf(word);
  const due = isDue(word, today);
  const next = { ...memory, encounters: memory.encounters + 1, lastSeen: today };
  if (kind === "wrong") {
    next.stage = Math.max(0, memory.stage - 1);
    next.lapses = memory.lapses + 1;
    next.nextDue = addDays(today, 1);
  } else if (kind === "right") {
    next.stage = due && memory.encounters ? Math.min(LAST_STAGE, memory.stage + 1) : memory.stage;
    next.nextDue = addDays(today, MEMORY_STEPS[next.stage]);
  } else {
    next.nextDue = due ? addDays(today, MEMORY_STEPS[memory.stage]) : memory.nextDue;
  }
  return { ...word, memory: next };
}

/** Apply meetings [{ key, kind }] (key = memoryKey of the word) to the word list. */
export function applyMeetings(words = [], meetings = [], today) {
  const byKey = new Map();
  for (const meeting of meetings) {
    if (!meeting?.key) continue;
    const list = byKey.get(meeting.key) || [];
    list.push(meeting.kind);
    byKey.set(meeting.key, list);
  }
  if (!byKey.size) return words;
  return words.map((word) => {
    const kinds = byKey.get(memoryKey(word?.word));
    if (!kinds) return word;
    // A wrong answer wins over a right one in the same round; reading only counts once.
    const kind = kinds.includes("wrong") ? "wrong" : kinds.includes("right") ? "right" : "story";
    return recordMeeting(word, kind, today);
  });
}

const usable = (words) => {
  const seen = new Set();
  return (Array.isArray(words) ? words : []).filter((word) => {
    const key = memoryKey(word?.word);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/**
 * Choose words for the next story: overdue words first (weakest first), then new words
 * (newest first), then the weakest remaining words to fill the story.
 */
export function pickStoryWords(words, today, { limit = 6, maxNew = 3 } = {}) {
  const list = usable(words);
  const fading = list
    .filter((word) => statusOf(word, today) === "fading")
    .sort((a, b) => strengthOf(a, today) - strengthOf(b, today) || memoryOf(b).lapses - memoryOf(a).lapses);
  const fresh = list
    .filter((word) => statusOf(word, today) === "new")
    .sort((a, b) => String(b.addedAt || "").localeCompare(String(a.addedAt || "")));
  const picked = [];
  const take = (word) => { if (picked.length < limit && !picked.includes(word)) picked.push(word); };
  const newSlots = Math.min(maxNew, fresh.length);
  fading.slice(0, limit - newSlots).forEach(take);
  fresh.slice(0, newSlots).forEach(take);
  fading.forEach(take);
  fresh.forEach(take);
  list
    .filter((word) => !picked.includes(word))
    .sort((a, b) => strengthOf(a, today) - strengthOf(b, today))
    .forEach(take);
  return picked;
}

/** How many words currently want a story (new or fading). */
export function wordsWaiting(words, today) {
  return usable(words).filter((word) => ["new", "fading"].includes(statusOf(word, today))).length;
}

export function memorySummary(words, today) {
  const summary = { new: 0, fading: 0, growing: 0, strong: 0 };
  usable(words).forEach((word) => { summary[statusOf(word, today)] += 1; });
  return summary;
}
