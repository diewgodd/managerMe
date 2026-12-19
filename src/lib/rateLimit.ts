export interface RateLimitRule {
  name: string;
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

interface BucketEntry {
  timestamps: number[];
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, BucketEntry>();
  private lastPruneAt = Date.now();
  private readonly maxWindowMs: number;

  constructor(private readonly rules: RateLimitRule[]) {
    this.maxWindowMs = Math.max(...rules.map((r) => r.windowMs), 60_000);
  }

  check(key: string, now = Date.now()): RateLimitResult {
    this.maybePrune(now);

    let minRemaining = Number.POSITIVE_INFINITY;
    let maxRetryAfterMs = 0;
    let blocked = false;

    for (const rule of this.rules) {
      const bucketKey = `${rule.name}:${key}`;
      const cutoff = now - rule.windowMs;
      const entry = this.buckets.get(bucketKey);
      const recent = entry ? entry.timestamps.filter((ts) => ts > cutoff) : [];

      if (recent.length >= rule.maxRequests) {
        blocked = true;
        const oldestRelevant = recent[0] ?? now;
        const retryAfterMs = Math.max(1000, oldestRelevant + rule.windowMs - now);
        if (retryAfterMs > maxRetryAfterMs) {
          maxRetryAfterMs = retryAfterMs;
        }
        minRemaining = 0;
      } else {
        const remaining = rule.maxRequests - recent.length - 1;
        if (remaining < minRemaining) {
          minRemaining = remaining;
        }
      }

      if (entry) {
        entry.timestamps = recent;
        if (recent.length === 0) {
          this.buckets.delete(bucketKey);
        }
      }
    }

    if (blocked) {
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil(maxRetryAfterMs / 1000),
        remaining: 0,
      };
    }

    // Record hit across all rules only when allowed
    for (const rule of this.rules) {
      const bucketKey = `${rule.name}:${key}`;
      const cutoff = now - rule.windowMs;
      const entry = this.buckets.get(bucketKey);
      const recent = entry ? entry.timestamps.filter((ts) => ts > cutoff) : [];
      recent.push(now);
      this.buckets.set(bucketKey, { timestamps: recent });
    }

    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: Number.isFinite(minRemaining) ? Math.max(0, minRemaining) : 0,
    };
  }

  private maybePrune(now: number): void {
    if (now - this.lastPruneAt < this.maxWindowMs) return;
    this.lastPruneAt = now;
    const cutoff = now - this.maxWindowMs;
    for (const [key, entry] of this.buckets.entries()) {
      const alive = entry.timestamps.filter((ts) => ts > cutoff);
      if (alive.length === 0) {
        this.buckets.delete(key);
      } else {
        entry.timestamps = alive;
      }
    }
  }
}

export class LruVectorCache {
  private readonly cache = new Map<string, number[]>();

  constructor(private readonly maxEntries = 500) {}

  get(key: string): number[] | undefined {
    const val = this.cache.get(key);
    if (!val) return undefined;
    // Refresh recency
    this.cache.delete(key);
    this.cache.set(key, val);
    return val;
  }

  set(key: string, vector: number[]): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }
    this.cache.set(key, vector);
  }
}
