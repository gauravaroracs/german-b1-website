import test from "node:test";
import assert from "node:assert/strict";
import { enrichSavedVocabulary } from "../src/vocabEnrichmentRun.js";
import { persistLatestState } from "../src/persistLatestState.js";

const details = { wordType: "noun", artikel: "die", memoryTip: "Picture a ladder by the wall." };
const word = (id) => ({ id, word: "Leiter", translation: "ladder", wordType: "noun", artikel: "die", note: "my note", srsReps: 4 });
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };

function fixture(initial) {
  let current = initial;
  const listeners = new Set();
  const state = {
    get words() { return current; },
    set words(next) { current = next; listeners.forEach((listener) => listener()); },
    subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    stored: structuredClone(initial), calls: 0, writes: 0, failWrite: false, stop: false, cache: new Map(),
  };
  state.options = {
    targets: initial,
    getWords: () => state.words,
    fetchEntry: async () => { state.calls += 1; return details; },
    persistWords: (update) => persistLatestState({
      update,
      getCurrent: () => state.words,
      subscribe: state.subscribe,
      persist: async (next, { signal }) => { state.writes += 1; signal.throwIfAborted(); if (state.failWrite) throw new Error("disk full"); state.stored = structuredClone(next); },
      commit: (next) => { state.words = next; },
    }),
    shouldStop: () => state.stop,
    cache: state.cache,
    onProgress: () => {},
  };
  return state;
}

test("enrichment acknowledges each save and retries storage without another provider request", async () => {
  const state = fixture([word("a"), word("b")]);
  state.failWrite = true;
  const failed = await enrichSavedVocabulary(state.options);
  assert.equal(failed.completed, 0);
  assert.match(failed.error, /disk full/);
  assert.equal(state.words[0].enrichmentVersion, undefined);
  assert.equal(state.calls, 1);
  state.failWrite = false;
  const retried = await enrichSavedVocabulary(state.options);
  assert.equal(retried.completed, 2);
  assert.equal(state.calls, 2);
  assert.equal(state.cache.size, 0);
  assert.deepEqual(state.stored, state.words);
  assert.equal((await enrichSavedVocabulary(state.options)).completed, 0);
  assert.equal(state.calls, 2);
});

test("stopping during a request retains prepared details for resume without saving early", async () => {
  const state = fixture([word("a"), word("b")]);
  const response = deferred();
  state.options.fetchEntry = async () => { state.calls += 1; return response.promise; };
  const pending = enrichSavedVocabulary(state.options);
  state.stop = true;
  response.resolve(details);
  assert.deepEqual(await pending, { completed: 0, skipped: 0, stopped: true, error: "" });
  assert.equal(state.writes, 0);
  state.stop = false;
  state.options.fetchEntry = async () => { state.calls += 1; return details; };
  assert.equal((await enrichSavedVocabulary(state.options)).completed, 2);
  assert.equal(state.calls, 2);
});

test("notes and review progress edited during generation are preserved", async () => {
  const state = fixture([word("a")]);
  const response = deferred();
  state.options.fetchEntry = () => response.promise;
  const pending = enrichSavedVocabulary(state.options);
  state.words = [{ ...state.words[0], note: "edited while waiting", srsReps: 5, forms: { Plural: "Leitern" } }];
  response.resolve(details);
  assert.equal((await pending).completed, 1);
  assert.equal(state.stored[0].note, "edited while waiting");
  assert.equal(state.stored[0].srsReps, 5);
  assert.deepEqual(state.stored[0].forms, { Plural: "Leitern" });
});

test("changed meanings, deleted words, and duplicate IDs are never overwritten", async () => {
  for (const replacement of [[], [{ ...word("a"), translation: "leader", artikel: "der" }]]) {
    const state = fixture([word("a")]);
    const response = deferred();
    state.options.fetchEntry = () => response.promise;
    const pending = enrichSavedVocabulary(state.options);
    state.words = replacement;
    response.resolve(details);
    const result = await pending;
    assert.equal(result.completed, 0);
    assert.deepEqual(state.words, replacement);
    assert.equal(state.writes, 0);
  }
  const duplicates = fixture([word("a"), { ...word("a"), note: "second record" }]);
  assert.equal((await enrichSavedVocabulary(duplicates.options)).skipped, 1);
  assert.equal(duplicates.calls, 0);
});

test("incomplete entries are skipped while later words still save", async () => {
  const state = fixture([word("a"), word("b")]);
  state.options.fetchEntry = async (item) => item.id === "a" ? { ...details, memoryTip: "" } : details;
  assert.deepEqual(await enrichSavedVocabulary(state.options), { completed: 1, skipped: 1, stopped: false, error: "" });
  assert.equal(state.words[0].enrichmentVersion, undefined);
  assert.equal(state.words[1].enrichmentVersion, 2);
});

test("a concurrent edit during persistence is rebased before acknowledging the word", async () => {
  const state = fixture([word("a")]);
  const firstWrite = deferred();
  state.options.persistWords = (update) => persistLatestState({
    update,
    getCurrent: () => state.words,
      subscribe: state.subscribe,
    persist: async (next, { signal }) => { state.writes += 1; if (state.writes === 1) await firstWrite.promise; signal.throwIfAborted(); state.stored = structuredClone(next); },
    commit: (next) => { state.words = next; },
  });
  const pending = enrichSavedVocabulary(state.options);
  await Promise.resolve();
  state.words = [{ ...state.words[0], note: "edited during save", srsReps: 6 }];
  firstWrite.resolve();
  assert.equal((await pending).completed, 1);
  assert.equal(state.writes, 2);
  assert.equal(state.stored[0].note, "edited during save");
  assert.equal(state.stored[0].srsReps, 6);
  assert.deepEqual(state.words, state.stored);
});

test("deletion during persistence cancels the stale transaction without a repair write", async () => {
  const state = fixture([word("a")]);
  const firstWrite = deferred();
  const pending = persistLatestState({
    update: (items) => items.length ? items.map((entry) => ({ ...entry, enrichmentVersion: 2 })) : items,
    getCurrent: () => state.words,
    subscribe: state.subscribe,
    persist: async (next, { signal }) => { state.writes += 1; await firstWrite.promise; signal.throwIfAborted(); state.stored = next; },
    commit: (next) => { state.words = next; },
  });
  state.words = [];
  state.stored = []; // The learner's separate deletion has been saved.
  firstWrite.resolve();
  assert.deepEqual(await pending, []);
  assert.deepEqual(state.stored, []);
  assert.equal(state.writes, 1);
});

test("a meaning change cancels the old transaction before reporting a skipped entry", async () => {
  const state = fixture([word("a")]);
  const firstWrite = deferred();
  state.options.persistWords = (update) => persistLatestState({
    update,
    getCurrent: () => state.words,
      subscribe: state.subscribe,
    persist: async (next, { signal }) => { state.writes += 1; if (state.writes === 1) await firstWrite.promise; signal.throwIfAborted(); state.stored = structuredClone(next); },
    commit: (next) => { state.words = next; },
  });
  const pending = enrichSavedVocabulary(state.options);
  await Promise.resolve();
  state.words = [{ ...word("a"), translation: "leader", artikel: "der" }];
  state.stored = structuredClone(state.words);
  firstWrite.resolve();
  assert.deepEqual(await pending, { completed: 0, skipped: 1, stopped: false, error: "" });
  assert.equal(state.stored[0].translation, "leader");
  assert.equal(state.stored[0].artikel, "der");
  assert.equal(state.stored[0].enrichmentVersion, undefined);
  assert.equal(state.writes, 1);
});

test("a later storage failure leaves earlier acknowledgements intact for the next run", async () => {
  const state = fixture([word("a"), word("b"), word("c")]);
  const persist = state.options.persistWords;
  state.options.persistWords = (update) => {
    state.failWrite = state.writes === 1;
    return persist(update);
  };
  const failed = await enrichSavedVocabulary(state.options);
  assert.equal(failed.completed, 1);
  assert.equal(state.stored[0].enrichmentVersion, 2);
  assert.equal(state.stored[1].enrichmentVersion, undefined);
  assert.equal(state.calls, 2);
  state.options.persistWords = persist;
  state.failWrite = false;
  assert.equal((await enrichSavedVocabulary(state.options)).completed, 2);
  assert.equal(state.calls, 3);
  assert.ok(state.stored.every((entry) => entry.enrichmentVersion === 2));
});

test("stop during a local write finishes that acknowledgement but starts no more requests", async () => {
  const state = fixture([word("a"), word("b")]);
  const firstWrite = deferred();
  const persist = state.options.persistWords;
  state.options.persistWords = async (update) => { await firstWrite.promise; return persist(update); };
  const pending = enrichSavedVocabulary(state.options);
  await Promise.resolve();
  state.stop = true;
  firstWrite.resolve();
  assert.deepEqual(await pending, { completed: 1, skipped: 0, stopped: true, error: "" });
  assert.equal(state.calls, 1);
  assert.equal(state.stored[0].enrichmentVersion, 2);
  assert.equal(state.stored[1].enrichmentVersion, undefined);
});

test("a failed rebase does not report a concurrent edit as enriched", async () => {
  const state = fixture([word("a")]);
  const firstWrite = deferred();
  state.options.persistWords = (update) => persistLatestState({
    update,
    getCurrent: () => state.words,
      subscribe: state.subscribe,
    persist: async (next, { signal }) => {
      state.writes += 1;
      if (state.writes === 1) { await firstWrite.promise; signal.throwIfAborted(); state.stored = structuredClone(next); return; }
      throw new Error("disk full on rebase");
    },
    commit: (next) => { state.words = next; },
  });
  const pending = enrichSavedVocabulary(state.options);
  await Promise.resolve();
  state.words = [{ ...state.words[0], note: "new note" }];
  state.stored = structuredClone(state.words); // Simulate the learner edit being durably saved.
  firstWrite.resolve();
  const result = await pending;
  assert.equal(result.completed, 0);
  assert.match(result.error, /disk full on rebase/);
  assert.equal(state.words[0].note, "new note");
  assert.equal(state.stored[0].note, "new note");
  assert.equal(state.stored[0].enrichmentVersion, undefined);
  assert.equal(state.words[0].enrichmentVersion, undefined);
  assert.equal(state.cache.size, 1);
});
