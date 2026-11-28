export const ACCESS_COOKIE = "workhub_access";
export const ACCESS_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
export const ACCESS_TOKEN_VERSION = 1;

export type AccessConfig = {
  password?: string;
  cookieSecret?: string;
  nodeEnv?: string;
};

type AccessPayload = {
  v: number;
  exp: number;
};

function secretOf(config: AccessConfig) {
  return config.cookieSecret || config.password || "workhub-dev-secret";
}

function toHex(bytes: ArrayBuffer | Uint8Array) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string) {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  return bytes;
}

function timingSafeEqualString(a: string, b: string) {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

function base64UrlEncode(input: string) {
  if (typeof Buffer !== "undefined") return Buffer.from(input, "utf8").toString("base64url");
  const bytes = new TextEncoder().encode(input);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(input: string) {
  try {
    if (typeof Buffer !== "undefined") return Buffer.from(input, "base64url").toString("utf8");
    const b64 = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

async function hmacSha256Hex(secret: string, message: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return toHex(sig);
}

function parsePayload(raw: string): AccessPayload | null {
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;
  if (obj.v !== ACCESS_TOKEN_VERSION) return null;
  if (typeof obj.exp !== "number" || !Number.isFinite(obj.exp) || !Number.isInteger(obj.exp) || obj.exp <= 0) return null;
  return { v: obj.v, exp: obj.exp };
}

export async function signAccessToken(password: string, config: AccessConfig, nowMs = Date.now()) {
  const exp = Math.floor(nowMs / 1000) + ACCESS_COOKIE_MAX_AGE_SECONDS;
  const payloadPart = base64UrlEncode(JSON.stringify({ v: ACCESS_TOKEN_VERSION, exp } satisfies AccessPayload));
  const sig = await hmacSha256Hex(secretOf(config), `${payloadPart}.${password}`);
  return `${payloadPart}.${sig}`;
}

export function verifyAccessPassword(password: string, config: AccessConfig) {
  if (!config.password) return true;
  return timingSafeEqualString(password, config.password);
}

export async function verifyAccessCookieValue(value: string | undefined | null, config: AccessConfig, nowMs = Date.now()) {
  if (config.nodeEnv === "production" && !config.password) return false;
  if (!config.password) return true;
  if (!value) return false;
  const parts = value.split(".");
  if (parts.length !== 2) return false;
  const [payloadPart, sigPart] = parts;
  if (!payloadPart || !sigPart) return false;
  const payloadRaw = base64UrlDecode(payloadPart);
  if (!payloadRaw) return false;
  const payload = parsePayload(payloadRaw);
  if (!payload) return false;
  const nowSec = Math.floor(nowMs / 1000);
  if (payload.exp <= nowSec) return false;
  const expectedSig = await hmacSha256Hex(secretOf(config), `${payloadPart}.${config.password}`);
  if (!timingSafeEqualString(sigPart, expectedSig)) return false;
  // hex format sanity (fromHex also validates) - keep constant-time compare above as authority
  if (!fromHex(sigPart)) return false;
  return true;
}

export function getAccessConfigFromEnv(env: Record<string, string | undefined> = process.env): AccessConfig {
  return {
    password: env.WORKHUB_ACCESS_PASSWORD,
    cookieSecret: env.WORKHUB_ACCESS_COOKIE_SECRET,
    nodeEnv: env.NODE_ENV,
  };
}

export function isProductionMisconfigured(config: AccessConfig) {
  return config.nodeEnv === "production" && !config.password;
}

export function sanitizeNextPath(next: string | undefined | null, fallback = "/dashboard") {
  if (!next) return fallback;
  return next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
