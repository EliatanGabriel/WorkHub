import { isIP } from "node:net";

function normalizeIp(raw: string | null | undefined) {
  if (!raw) return null;
  let value = raw.trim();
  if (!value) return null;
  if (value.includes(",")) value = value.split(",")[0]?.trim() ?? "";
  const bracket = value.match(/^\[([^\]]+)\](?::\d+)?$/);
  if (bracket) value = bracket[1];
  const ipv4Port = value.match(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/);
  if (ipv4Port) value = ipv4Port[1];
  value = value.split("%")[0];
  if (isIP(value) === 0) return null;
  return value.toLowerCase();
}

export type ClientIpResult = {
  ip: string | null;
  trusted: boolean;
  reason: "ok" | "missing" | "invalid" | "untrusted_mode";
};

export function getTrustedClientIp(headers: Headers, env: Record<string, string | undefined> = process.env): ClientIpResult {
  const vercelRuntime = !!env.VERCEL;
  const mode = env.RATE_LIMIT_TRUST_PROXY_MODE ?? (vercelRuntime ? "vercel" : "standard");

  if (mode === "none") {
    return { ip: null, trusted: false, reason: "untrusted_mode" };
  }

  if (mode === "vercel") {
    // Vercel platform controls forwarding headers. Prefer x-real-ip, then first x-forwarded-for.
    const realRaw = headers.get("x-real-ip");
    const fwdRaw = headers.get("x-forwarded-for");
    const realIp = normalizeIp(realRaw);
    if (realIp) return { ip: realIp, trusted: true, reason: "ok" };
    const forwarded = normalizeIp(fwdRaw);
    if (forwarded) return { ip: forwarded, trusted: true, reason: "ok" };
    if (realRaw || fwdRaw) return { ip: null, trusted: false, reason: "invalid" };
    return { ip: null, trusted: false, reason: "missing" };
  }

  // standard: only trust forwarding headers when explicitly configured as behind a trusted proxy.
  // In this app's threat model, default non-Vercel mode is not trusted for security decisions in production.
  const trustedProxyConfigured = env.RATE_LIMIT_TRUSTED_PROXY === "1";
  if (!trustedProxyConfigured) {
    // Allow localhost/dev direct access via no proxy headers? no - do not trust arbitrary browser headers.
    return { ip: null, trusted: false, reason: "untrusted_mode" };
  }
  const forwarded = normalizeIp(headers.get("x-forwarded-for"));
  if (forwarded) return { ip: forwarded, trusted: true, reason: "ok" };
  const realIp = normalizeIp(headers.get("x-real-ip"));
  if (realIp) return { ip: realIp, trusted: true, reason: "ok" };
  const any = headers.get("x-forwarded-for") || headers.get("x-real-ip");
  return { ip: null, trusted: false, reason: any ? "invalid" : "missing" };
}

export function maskIp(ip: string | null) {
  if (!ip) return "unknown";
  if (isIP(ip) === 4) {
    const parts = ip.split(".");
    return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
  }
  const parts = ip.split(":").filter(Boolean);
  return `${parts.slice(0, 4).join(":")}::/64`;
}
