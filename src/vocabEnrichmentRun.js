import { IncompleteEnrichmentError, mergeVocabEnrichment } from "./vocabEnrichment.js";

const contextKey = (word) => JSON.stringify([word.id, word.word, word.translation || "", word.sourceContext || ""]);

export async function enrichSavedVocabulary({ targets, getWords, fetchEntry, persistWords, shouldStop, cache, onProgress }) {
  const result = { completed: 0, skipped: 0, stopped: false, error: "" };
  const seen = new Set();
  for (const target of targets) {
    if (shouldStop()) break;
    if (seen.has(target.id)) continue;
    seen.add(target.id);
    const matches = getWords().filter((entry) => entry.id === target.id);
    if (!matches.length || matches[0].enrichmentVersion === 2) continue;
    if (matches.length !== 1) { result.skipped += 1; continue; }
    const item = matches[0];
    const key = contextKey(item);
    onProgress(item, result);
    try {
      let generated = cache.get(key);
      if (!generated) {
        generated = await fetchEntry(item);
        cache.set(key, generated);
      }
      if (shouldStop()) break;
      const saved = await persistWords((current) => {
        const currentMatches = current.filter((entry) => entry.id === item.id);
        if (!currentMatches.length || currentMatches[0].enrichmentVersion === 2) return current;
        if (currentMatches.length !== 1 || contextKey(currentMatches[0]) !== key) {
          throw new IncompleteEnrichmentError("This word changed while details were prepared. Retry its current meaning.");
        }
        const updated = mergeVocabEnrichment(currentMatches[0], generated);
        return current.map((entry) => entry.id === item.id ? updated : entry);
      });
      if (saved.some((entry) => entry.id === item.id && entry.enrichmentVersion === 2)) result.completed += 1;
      cache.delete(key);
    } catch (failure) {
      if (failure instanceof IncompleteEnrichmentError) {
        cache.delete(key);
        result.skipped += 1;
        continue;
      }
      result.error = failure?.message || "Could not prepare or save this word.";
      break;
    }
  }
  result.stopped = shouldStop();
  return result;
}
