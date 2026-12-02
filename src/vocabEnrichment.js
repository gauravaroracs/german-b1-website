const text = (value) => typeof value === "string" ? value.trim() : "";

export function normalizeCompound(value) {
  if (!value || !Array.isArray(value.parts)) return null;
  const parts = value.parts.map((part) => ({ form: text(part?.form), meaning: text(part?.meaning) }));
  return parts.length >= 2 && parts.every((part) => part.form && part.meaning) && text(value.explanation) ? { parts, explanation: text(value.explanation) } : null;
}

export class IncompleteEnrichmentError extends Error {}

export function mergeVocabEnrichment(word, generated) {
  const tip = text(generated.memoryTip);
  const type = text(generated.wordType);
  const canonicalType = (value) => ({ adj: "adjective", n: "noun", v: "verb", adv: "adverb" }[text(value).toLowerCase()] || text(value).toLowerCase());
  if (word.wordType && type && canonicalType(word.wordType) !== canonicalType(type)) {
    throw new IncompleteEnrichmentError("The returned word type differs from the saved entry. Review it before retrying.");
  }
  const rawForms = generated.forms && typeof generated.forms === "object" && !Array.isArray(generated.forms) ? generated.forms : {};
  const forms = Object.fromEntries(Object.entries(rawForms).filter(([, value]) => text(value)));
  if (!tip || !type || (canonicalType(type) === "verb" && !Object.keys(forms).length) || (canonicalType(type) === "noun" && !["der", "die", "das"].includes(text(generated.artikel)))) {
    throw new IncompleteEnrichmentError("Incomplete grammar or memory tip returned. Try again.");
  }
  const oldTip = text(word.memoryTip);
  const isFallback = !oldTip || /^Picture (this example:|“.*” in a familiar everyday scene)/.test(oldTip);
  const mergedForms = { ...forms, ...(word.forms || {}) };
  return {
    ...word,
    wordType: word.wordType || type,
    artikel: word.artikel || generated.artikel || null,
    plural: word.plural || generated.plural || null,
    forms: Object.keys(mergedForms).length ? mergedForms : null,
    memoryTip: isFallback ? tip : oldTip,
    pronunciation: word.pronunciation || generated.pronunciation || "",
    shortDefinition: word.shortDefinition || generated.shortDefinition || "",
    compoundBreakdown: word.compoundBreakdown || normalizeCompound(generated.compoundBreakdown),
    enrichmentVersion: 2,
  };
}
