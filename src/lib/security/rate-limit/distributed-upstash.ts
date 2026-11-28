import type { RateLimitPolicy, RateLimitProvider, RateLimitReleaseResult, RateLimitReservation, RateLimitResult } from "./types";

type EvalResult = [number, number, number, string]; // [allowed(1/0), remaining, resetAtMs, status]

export type UpstashRedisLike = {
  eval: <T = unknown>(script: string, keys: string[], args: (string | number)[]) => Promise<T>;
};

export type UpstashRedisModule = {
  Redis: {
    new (opts: { url: string; token: string }): UpstashRedisLike;
  };
};

function reservationResult(policy: RateLimitPolicy, allowed: number, remaining: number, resetAt: number, nowMs: number, reservationId: string | null): RateLimitReservation {
  const ok = allowed === 1;
  return {
    ok,
    blocked: !ok,
    reservationId: ok ? reservationId : null,
    limit: policy.limit,
    remaining: Math.max(0, remaining),
    resetAt,
    retryAfterMs: ok ? 0 : Math.max(0, resetAt - nowMs),
    source: "upstash",
    policy: policy.name,
  };
}

function toResult(r: RateLimitReservation): RateLimitResult {
  return { ok: r.ok, blocked: r.blocked, limit: r.limit, remaining: r.remaining, resetAt: r.resetAt, retryAfterMs: r.retryAfterMs, source: r.source, policy: r.policy };
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let t: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => { t = setTimeout(() => reject(new Error(`${label} timed out`)), timeoutMs); }),
    ]);
  } finally {
    if (t) clearTimeout(t);
  }
}

// Atomic sliding-window reservation script.
// KEYS[1]=zset key, KEYS[2]=reservation key
// ARGV[1]=nowMs, ARGV[2]=windowMs, ARGV[3]=limit, ARGV[4]=mode(reserve|release|peek), ARGV[5]=reservationId
// Member format in zset: <ts>:<reservationId>
// Reservation key: stores "1" with PX=windowMs, used to verify ownership & prevent double release.
// Release only affects current window: if reservation score < minScore, return expired.
const SCRIPT = `
local zkey = KEYS[1]
local rkey = KEYS[2]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local mode = ARGV[4]
local rid = ARGV[5]
local minScore = now - window

redis.call('ZREMRANGEBYSCORE', zkey, '-inf', minScore)

local function oldestReset()
  local oldest = redis.call('ZRANGE', zkey, 0, 0, 'WITHSCORES')
  if oldest[2] then return tonumber(oldest[2]) + window end
  return now + window
end

if mode == 'peek' then
  local count = redis.call('ZCARD', zkey)
  local remaining = limit - count
  if remaining < 0 then remaining = 0 end
  local resetAt = oldestReset()
  if count >= limit then return {0, remaining, resetAt, 'blocked'} end
  return {1, remaining, resetAt, 'ok'}
end

if mode == 'release' then
  local exists = redis.call('EXISTS', rkey)
  if exists == 0 then
    -- Either never existed or expired. Check if member is still in current window; if yes, mismatch/not_found safety.
    local member = redis.call('ZSCORE', zkey, rid)
    if member then
      -- reservation key expired but zset member still in window: treat as expired to avoid altering window semantics unpredictably
      return {0, 0, oldestReset(), 'expired'}
    end
    return {0, 0, oldestReset(), 'not_found'}
  end
  local val = redis.call('GET', rkey)
  if val ~= rid and val ~= '1' then
    return {0, 0, oldestReset(), 'mismatch'}
  end
  -- remove reservation marker first to prevent double release
  redis.call('DEL', rkey)
  local memberPrefix = nil
  -- find and remove member by reservation id suffix
  local members = redis.call('ZRANGE', zkey, 0, -1)
  local removed = 0
  for i = 1, #members do
    local m = members[i]
    if string.sub(m, -#rid) == rid then
      local sep = string.sub(m, -#rid - 1, -#rid - 1)
      if sep == ':' then
        local score = tonumber(string.match(m, '^(%d+):'))
        if score and score >= minScore then
          redis.call('ZREM', zkey, m)
          removed = 1
        else
          -- expired relative to current window, do not alter
          return {0, 0, oldestReset(), 'expired'}
        end
        break
      end
    end
  end
  if removed == 1 then return {1, 0, oldestReset(), 'released'} end
  return {0, 0, oldestReset(), 'not_found'}
end

-- reserve
local count = redis.call('ZCARD', zkey)
if count >= limit then
  local resetAt = oldestReset()
  return {0, 0, resetAt, 'blocked'}
end
local member = tostring(now) .. ':' .. rid
redis.call('ZADD', zkey, now, member)
redis.call('PEXPIRE', zkey, window)
redis.call('SET', rkey, rid, 'PX', window)
count = count + 1
local remaining = limit - count
local resetAt = oldestReset()
return {1, remaining, resetAt, 'reserved'}
`;

export class UpstashRateLimitProvider implements RateLimitProvider {
  private redis: UpstashRedisLike;

  constructor(opts: { url: string; token: string; modules?: { redis: UpstashRedisModule } }) {
    if (!opts.url || !opts.token) throw new Error("UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required");
    if (!opts.modules) throw new Error("Upstash modules not loaded");
    this.redis = new opts.modules.redis.Redis({ url: opts.url, token: opts.token });
  }

  private keys(key: string, policy: RateLimitPolicy, reservationId: string) {
    const base = `workhub:rl:v1:${policy.name}:${key}`;
    return { zkey: base, rkey: `${base}:res:${reservationId}` };
  }

  async reserve(key: string, policy: RateLimitPolicy, reservationId: string, nowMs = Date.now()): Promise<RateLimitReservation> {
    const { zkey, rkey } = this.keys(key, policy, reservationId);
    const res = await withTimeout(
      this.redis.eval<EvalResult>(SCRIPT, [zkey, rkey], [nowMs, policy.windowMs, policy.limit, "reserve", reservationId]),
      policy.timeoutMs,
      "rate_limit_reserve",
    );
    return reservationResult(policy, Number(res[0]), Number(res[1]), Number(res[2]), nowMs, reservationId);
  }

  async release(key: string, policy: RateLimitPolicy, reservationId: string, nowMs = Date.now()): Promise<RateLimitReleaseResult> {
    const { zkey, rkey } = this.keys(key, policy, reservationId);
    const res = await withTimeout(
      this.redis.eval<EvalResult>(SCRIPT, [zkey, rkey], [nowMs, policy.windowMs, policy.limit, "release", reservationId]),
      policy.timeoutMs,
      "rate_limit_release",
    );
    const status = String(res[3]) as RateLimitReleaseResult["reason"];
    return { released: Number(res[0]) === 1, reason: status };
  }

  async check(key: string, policy: RateLimitPolicy, nowMs = Date.now()): Promise<RateLimitResult> {
    const reservationId = crypto.randomUUID();
    const res = await this.reserve(key, policy, reservationId, nowMs);
    return toResult(res);
  }

  async peek(key: string, policy: RateLimitPolicy, nowMs = Date.now()): Promise<RateLimitResult> {
    const { zkey, rkey } = this.keys(key, policy, "peek");
    const res = await withTimeout(
      this.redis.eval<EvalResult>(SCRIPT, [zkey, rkey], [nowMs, policy.windowMs, policy.limit, "peek", ""]),
      policy.timeoutMs,
      "rate_limit_peek",
    );
    const rr = reservationResult(policy, Number(res[0]), Number(res[1]), Number(res[2]), nowMs, null);
    return toResult(rr);
  }
}

export async function loadUpstashModules(): Promise<{ redis: UpstashRedisModule }> {
  const redis = await import("@upstash/redis") as unknown as UpstashRedisModule;
  return { redis };
}
