export interface RankedItem<T> {
  item: T;
  score: number;
  matchPercent: number;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function rankBySimilarity<T>(
  queryVector: number[],
  candidates: Array<{ item: T; vector: number[] }>,
  limit = 12,
): Array<RankedItem<T>> {
  return candidates
    .map(({ item, vector }) => {
      const score = cosineSimilarity(queryVector, vector);
      const normalized = Math.max(0, Math.min(1, (score + 1) / 2));
      return {
        item,
        score: Math.round(score * 10000) / 10000,
        matchPercent: Math.round(normalized * 100),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
