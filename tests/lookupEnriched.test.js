import test from 'node:test';
import assert from 'node:assert/strict';
import { IncompleteEnrichmentError, mergeVocabEnrichment } from '../src/vocabEnrichment.js';

test('a complete fresh lookup is marked as enriched, so the backfill skips it', () => {
  const entry = { word: 'handeln', wordType: 'verb', memoryTip: 'Hand + eln: to act with your hands.', forms: { Present: 'er handelt' } };
  assert.equal(mergeVocabEnrichment(entry, entry).enrichmentVersion, 2);
});

test('an incomplete lookup is not marked as enriched', () => {
  const entry = { word: 'handeln', wordType: 'verb', memoryTip: '', forms: null };
  assert.throws(() => mergeVocabEnrichment(entry, entry), IncompleteEnrichmentError);
});
