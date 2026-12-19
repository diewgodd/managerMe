import assert from 'node:assert/strict';
import test from 'node:test';
import { LruVectorCache, SlidingWindowRateLimiter } from './rateLimit.ts';

test('SlidingWindowRateLimiter allows up to limit and resets after window', () => {
  const limiter = new SlidingWindowRateLimiter([
    { name: 'short', windowMs: 1000, maxRequests: 2 },
  ]);

  const first = limiter.check('ip-1', 1000);
  const second = limiter.check('ip-1', 1200);
  const blocked = limiter.check('ip-1', 1500);

  assert.equal(first.allowed, true);
  assert.equal(first.remaining, 1);
  assert.equal(second.allowed, true);
  assert.equal(second.remaining, 0);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);

  // Separate client key is unaffected
  assert.equal(limiter.check('ip-2', 1500).allowed, true);

  // After window passes, allowed again
  assert.equal(limiter.check('ip-1', 2001).allowed, true);
});

test('SlidingWindowRateLimiter enforces hourly cap across multiple rules', () => {
  const limiter = new SlidingWindowRateLimiter([
    { name: 'burst', windowMs: 1000, maxRequests: 5 },
    { name: 'hourly', windowMs: 10_000, maxRequests: 3 },
  ]);

  assert.equal(limiter.check('u1', 0).allowed, true);
  assert.equal(limiter.check('u1', 2000).allowed, true);
  assert.equal(limiter.check('u1', 4000).allowed, true);
  assert.equal(limiter.check('u1', 6000).allowed, false);
});

test('LruVectorCache evicts least-recently-used entry when over capacity', () => {
  const cache = new LruVectorCache(2);
  cache.set('a', [1]);
  cache.set('b', [2]);
  assert.deepEqual(cache.get('a'), [1]); // refresh 'a'
  cache.set('c', [3]); // evicts 'b'

  assert.deepEqual(cache.get('a'), [1]);
  assert.equal(cache.get('b'), undefined);
  assert.deepEqual(cache.get('c'), [3]);
});
