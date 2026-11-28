import type { RateLimitPolicy } from "./types";

export const RATE_LIMIT_POLICIES = {
  accessLogin: {
    name: "access_login",
    limit: 10,
    windowMs: 10 * 60_000,
    strategy: "sliding",
    failMode: "closed",
    timeoutMs: 400,
  },
} satisfies Record<string, RateLimitPolicy>;

export type RateLimitPolicyName = keyof typeof RATE_LIMIT_POLICIES;
