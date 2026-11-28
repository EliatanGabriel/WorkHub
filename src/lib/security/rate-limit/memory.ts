import type { RateLimitPolicy, RateLimitProvider, RateLimitReleaseResult, RateLimitReservation, RateLimitResult } from "./types";

type Attempt = { id: string; at: number; released: boolean };
type Entry = { attempts: Attempt[]; resetAt: number };

function activeCount(entry: Entry, minScore: number) {
  return entry.attempts.reduce((n, a) => n + (!a.released && a.at >= minScore ? 1 : 0), 0);
}

function compact(entry: Entry, minScore: number) {
  entry.attempts = entry.attempts.filter((a) => a.at >= minScore);
  const oldestActive = entry.attempts.find((a) => !a.released);
  entry.resetAt = oldestActive ? oldestActive.at : 0;
}

function resultBase(input: { ok: boolean; policy: RateLimitPolicy; remaining: number; resetAt: number; nowMs: number; reservationId: string | null }) : RateLimitReservation {
  return {
    ok: input.ok,
    blocked: !input.ok,
    reservationId: input.reservationId,
    limit: input.policy.limit,
    remaining: Math.max(0, input.remaining),
    resetAt: input.resetAt,
    retryAfterMs: input.ok ? 0 : Math.max(0, input.resetAt - input.nowMs),
    source: "memory",
    policy: input.policy.name,
  };
}

function toResult(r: RateLimitReservation): RateLimitResult {
  return { ok: r.ok, blocked: r.blocked, limit: r.limit, remaining: r.remaining, resetAt: r.resetAt, retryAfterMs: r.retryAfterMs, source: r.source, policy: r.policy };
}

export class MemoryRateLimitProvider implements RateLimitProvider {
  private store = new Map<string, Entry>();

  private cleanup(nowMs: number) {
    if (this.store.size < 500) return;
    for (const [k, v] of this.store) {
      compact(v, nowMs - 60_000);
      if (v.attempts.length === 0) this.store.delete(k);
    }
  }

  private getEntry(key: string): Entry {
    const cur = this.store.get(key);
    if (cur) return cur;
    const created: Entry = { attempts: [], resetAt: 0 };
    this.store.set(key, created);
    return created;
  }

  async check(key: string, policy: RateLimitPolicy, nowMs = Date.now()): Promise<RateLimitResult> {
    const res = await this.reserve(key, policy, crypto.randomUUID(), nowMs);
    return toResult(res);
  }

  async reserve(key: string, policy: RateLimitPolicy, reservationId: string, nowMs = Date.now()): Promise<RateLimitReservation> {
    this.cleanup(nowMs);
    const minScore = nowMs - policy.windowMs;
    const entry = this.getEntry(key);
    compact(entry, minScore);

    const existing = entry.attempts.find((a) => a.id === reservationId);
    if (existing) {
      const count = activeCount(entry, minScore);
      return resultBase({ ok: !existing.released, policy, remaining: policy.limit - count, resetAt: entry.resetAt || nowMs + policy.windowMs, nowMs, reservationId });
    }

    const count = activeCount(entry, minScore);
    if (count >= policy.limit) {
      const oldestActive = entry.attempts.find((a) => !a.released);
      const resetAt = oldestActive ? oldestActive.at + policy.windowMs : nowMs + policy.windowMs;
      return resultBase({ ok: false, policy, remaining: 0, resetAt, nowMs, reservationId: null });
    }

    entry.attempts.push({ id: reservationId, at: nowMs, released: false });
    compact(entry, minScore);
    const newCount = activeCount(entry, minScore);
    const oldestActive = entry.attempts.find((a) => !a.released);
    const resetAt = oldestActive ? oldestActive.at + policy.windowMs : nowMs + policy.windowMs;
    entry.resetAt = resetAt;
    return resultBase({ ok: true, policy, remaining: policy.limit - newCount, resetAt, nowMs, reservationId });
  }

  async release(key: string, policy: RateLimitPolicy, reservationId: string, nowMs = Date.now()): Promise<RateLimitReleaseResult> {
    const minScore = nowMs - policy.windowMs;
    const entry = this.store.get(key);
    if (!entry) return { released: false, reason: "not_found" };
    const attempt = entry.attempts.find((a) => a.id === reservationId);
    if (!attempt) return { released: false, reason: "not_found" };
    if (attempt.released) return { released: false, reason: "already_released" };
    // do not release attempts that are outside the current window: they must not affect new window
    if (attempt.at < minScore) {
      compact(entry, minScore);
      return { released: false, reason: "expired" };
    }
    attempt.released = true;
    compact(entry, minScore);
    return { released: true, reason: "released" };
  }

  async peek(key: string, policy: RateLimitPolicy, nowMs = Date.now()): Promise<RateLimitResult> {
    this.cleanup(nowMs);
    const entry = this.store.get(key);
    if (!entry) return { ok: true, blocked: false, limit: policy.limit, remaining: policy.limit, resetAt: nowMs + policy.windowMs, retryAfterMs: 0, source: "memory", policy: policy.name };
    compact(entry, nowMs - policy.windowMs);
    const count = activeCount(entry, nowMs - policy.windowMs);
    const oldestActive = entry.attempts.find((a) => !a.released);
    const resetAt = oldestActive ? oldestActive.at + policy.windowMs : nowMs + policy.windowMs;
    const ok = count < policy.limit;
    return { ok, blocked: !ok, limit: policy.limit, remaining: Math.max(0, policy.limit - count), resetAt, retryAfterMs: ok ? 0 : Math.max(0, resetAt - nowMs), source: "memory", policy: policy.name };
  }

  async reset() { this.store.clear(); }
}
