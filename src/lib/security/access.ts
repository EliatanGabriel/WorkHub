import { cookies } from "next/headers";
import { getEnv } from "@/lib/env";
import {
  ACCESS_COOKIE,
  getAccessConfigFromEnv,
  isProductionMisconfigured,
  signAccessToken as signAccessTokenCore,
  verifyAccessCookieValue,
  verifyAccessPassword as verifyAccessPasswordCore,
} from "./access-core";

export { ACCESS_COOKIE, ACCESS_COOKIE_MAX_AGE_SECONDS } from "./access-core";
export { sanitizeNextPath } from "./access-core";

function config() {
  const env = getEnv();
  return { password: env.WORKHUB_ACCESS_PASSWORD, cookieSecret: env.WORKHUB_ACCESS_COOKIE_SECRET, nodeEnv: env.NODE_ENV };
}

export async function signAccessToken(password: string, nowMs = Date.now()) {
  return signAccessTokenCore(password, config(), nowMs);
}

export function verifyAccessPassword(password: string) {
  return verifyAccessPasswordCore(password, config());
}

export async function verifyAccessCookie(value: string | undefined | null, nowMs = Date.now()) {
  return verifyAccessCookieValue(value, config(), nowMs);
}

export async function hasAccess() {
  const c = config();
  if (isProductionMisconfigured(c)) return false;
  if (!c.password) return true;
  const jar = await cookies();
  return verifyAccessCookieValue(jar.get(ACCESS_COOKIE)?.value, c);
}

export async function assertAccessCookie(value: string | undefined | null, nowMs = Date.now()) {
  const c = config();
  if (isProductionMisconfigured(c)) {
    throw new Error("WORKHUB_ACCESS_PASSWORD must be set in production");
  }
  if (!(await verifyAccessCookieValue(value, c, nowMs))) throw new Error("Acesso não autorizado");
}

export async function assertAccess() {
  if (!(await hasAccess())) throw new Error("Acesso não autorizado");
}

export function getAccessRuntimeConfig() {
  return getAccessConfigFromEnv(process.env);
}
