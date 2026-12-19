import test from 'node:test';
import assert from 'node:assert/strict';
import { cosineSimilarity, rankBySimilarity } from './similarity';

test('computes cosine similarity for identical, orthogonal, and opposite vectors', () => {
  assert.equal(Math.round(cosineSimilarity([1, 2, 3], [1, 2, 3]) * 1000) / 1000, 1);
  assert.equal(Math.round(cosineSimilarity([1, 0], [0, 1]) * 1000) / 1000, 0);
  assert.equal(Math.round(cosineSimilarity([1, 0], [-1, 0]) * 1000) / 1000, -1);
  assert.equal(cosineSimilarity([], []), 0);
  assert.equal(cosineSimilarity([0, 0], [1, 2]), 0);
});

test('ranks candidates descending by similarity score and honors limit', () => {
  const ranked = rankBySimilarity(
    [1, 0, 0],
    [
      { item: 'low', vector: [0, 1, 0] },
      { item: 'high', vector: [0.95, 0.05, 0] },
      { item: 'mid', vector: [0.5, 0.5, 0] },
    ],
    2,
  );
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].item, 'high');
  assert.equal(ranked[1].item, 'mid');
  assert.ok(ranked[0].score > ranked[1].score);
});
