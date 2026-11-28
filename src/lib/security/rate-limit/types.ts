export type RateLimitStrategy = "fixed" | "sliding";
export type RateLimitFailMode = "open" | "closed";

export type RateLimitPolicy = {
  name: string;
  limit: number;
  windowMs: number;
  strategy: RateLimitStrategy;
  failMode: RateLimitFailMode;
  timeoutMs: number;
};

export type RateLimitResult = {
  ok: boolean;
  blocked: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterMs: number;
  source: "memory" | "upstash" | "fallback";
  policy: string;
};

export type RateLimitReservation = {
  ok: boolean;
  blocked: boolean;
  reservationId: string | null;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterMs: number;
  source: "memory" | "upstash" | "fallback";
  policy: string;
};

export type RateLimitReleaseResult = {
  released: boolean;
  reason: "released" | "not_found" | "expired" | "mismatch" | "already_released" | "unsupported" | "error";
};

export interface RateLimitProvider {
  check(key: string, policy: RateLimitPolicy, nowMs?: number): Promise<RateLimitResult>;
  reserve?(key: string, policy: RateLimitPolicy, reservationId: string, nowMs?: number): Promise<RateLimitReservation>;
  release?(key: string, policy: RateLimitPolicy, reservationId: string, nowMs?: number): Promise<RateLimitReleaseResult>;
  reset?(): Promise<void> | void;
}
