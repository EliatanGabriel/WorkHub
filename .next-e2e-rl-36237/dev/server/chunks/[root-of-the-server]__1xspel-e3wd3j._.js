module.exports = [
"[externals]/crypto [external] (crypto, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("crypto", () => require("crypto"));

module.exports = mod;
}),
"[externals]/next/dist/build/adapter/setup-node-env.external.js [external] (next/dist/build/adapter/setup-node-env.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/build/adapter/setup-node-env.external.js", () => require("next/dist/build/adapter/setup-node-env.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/compiled/@opentelemetry/api [external] (next/dist/compiled/@opentelemetry/api, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/compiled/@opentelemetry/api", () => require("next/dist/compiled/@opentelemetry/api"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/action-async-storage.external.js [external] (next/dist/server/app-render/action-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/action-async-storage.external.js", () => require("next/dist/server/app-render/action-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/after-task-async-storage.external.js [external] (next/dist/server/app-render/after-task-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/after-task-async-storage.external.js", () => require("next/dist/server/app-render/after-task-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-async-storage.external.js [external] (next/dist/server/app-render/work-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/work-async-storage.external.js", () => require("next/dist/server/app-render/work-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-unit-async-storage.external.js [external] (next/dist/server/app-render/work-unit-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/work-unit-async-storage.external.js", () => require("next/dist/server/app-render/work-unit-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/lib/incremental-cache/memory-cache.external.js [external] (next/dist/server/lib/incremental-cache/memory-cache.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/lib/incremental-cache/memory-cache.external.js", () => require("next/dist/server/lib/incremental-cache/memory-cache.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/lib/incremental-cache/shared-cache-controls.external.js [external] (next/dist/server/lib/incremental-cache/shared-cache-controls.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/lib/incremental-cache/shared-cache-controls.external.js", () => require("next/dist/server/lib/incremental-cache/shared-cache-controls.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/lib/incremental-cache/tags-manifest.external.js [external] (next/dist/server/lib/incremental-cache/tags-manifest.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/lib/incremental-cache/tags-manifest.external.js", () => require("next/dist/server/lib/incremental-cache/tags-manifest.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/lib/router-utils/instrumentation-globals.external.js [external] (next/dist/server/lib/router-utils/instrumentation-globals.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/lib/router-utils/instrumentation-globals.external.js", () => require("next/dist/server/lib/router-utils/instrumentation-globals.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/runtime-reacts.external.js [external] (next/dist/server/runtime-reacts.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/runtime-reacts.external.js", () => require("next/dist/server/runtime-reacts.external.js"));

module.exports = mod;
}),
"[externals]/node:async_hooks [external] (node:async_hooks, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("node:async_hooks", () => require("node:async_hooks"));

module.exports = mod;
}),
"[externals]/node:path [external] (node:path, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("node:path", () => require("node:path"));

module.exports = mod;
}),
"[externals]/node:stream [external] (node:stream, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("node:stream", () => require("node:stream"));

module.exports = mod;
}),
"[externals]/path [external] (path, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("path", () => require("path"));

module.exports = mod;
}),
"[project]/src/lib/security/access-core.ts [middleware] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "ACCESS_COOKIE",
    ()=>ACCESS_COOKIE,
    "ACCESS_COOKIE_MAX_AGE_SECONDS",
    ()=>ACCESS_COOKIE_MAX_AGE_SECONDS,
    "ACCESS_TOKEN_VERSION",
    ()=>ACCESS_TOKEN_VERSION,
    "getAccessConfigFromEnv",
    ()=>getAccessConfigFromEnv,
    "isProductionMisconfigured",
    ()=>isProductionMisconfigured,
    "sanitizeNextPath",
    ()=>sanitizeNextPath,
    "signAccessToken",
    ()=>signAccessToken,
    "verifyAccessCookieValue",
    ()=>verifyAccessCookieValue,
    "verifyAccessPassword",
    ()=>verifyAccessPassword
]);
const ACCESS_COOKIE = "workhub_access";
const ACCESS_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const ACCESS_TOKEN_VERSION = 1;
function secretOf(config) {
    return config.cookieSecret || config.password || "workhub-dev-secret";
}
function toHex(bytes) {
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    return Array.from(arr, (b)=>b.toString(16).padStart(2, "0")).join("");
}
function fromHex(hex) {
    if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) return null;
    const bytes = new Uint8Array(hex.length / 2);
    for(let i = 0; i < hex.length; i += 2)bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
    return bytes;
}
function timingSafeEqualString(a, b) {
    if (a.length !== b.length) return false;
    let out = 0;
    for(let i = 0; i < a.length; i++)out |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return out === 0;
}
function base64UrlEncode(input) {
    if (typeof Buffer !== "undefined") return Buffer.from(input, "utf8").toString("base64url");
    const bytes = new TextEncoder().encode(input);
    let bin = "";
    for (const b of bytes)bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function base64UrlDecode(input) {
    try {
        if (typeof Buffer !== "undefined") return Buffer.from(input, "base64url").toString("utf8");
        const b64 = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
        const bin = atob(b64);
        const bytes = Uint8Array.from(bin, (c)=>c.charCodeAt(0));
        return new TextDecoder().decode(bytes);
    } catch  {
        return null;
    }
}
async function hmacSha256Hex(secret, message) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", enc.encode(secret), {
        name: "HMAC",
        hash: "SHA-256"
    }, false, [
        "sign"
    ]);
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
    return toHex(sig);
}
function parsePayload(raw) {
    let parsed;
    try {
        parsed = JSON.parse(raw);
    } catch  {
        return null;
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const obj = parsed;
    if (obj.v !== ACCESS_TOKEN_VERSION) return null;
    if (typeof obj.exp !== "number" || !Number.isFinite(obj.exp) || !Number.isInteger(obj.exp) || obj.exp <= 0) return null;
    return {
        v: obj.v,
        exp: obj.exp
    };
}
async function signAccessToken(password, config, nowMs = Date.now()) {
    const exp = Math.floor(nowMs / 1000) + ACCESS_COOKIE_MAX_AGE_SECONDS;
    const payloadPart = base64UrlEncode(JSON.stringify({
        v: ACCESS_TOKEN_VERSION,
        exp
    }));
    const sig = await hmacSha256Hex(secretOf(config), `${payloadPart}.${password}`);
    return `${payloadPart}.${sig}`;
}
function verifyAccessPassword(password, config) {
    if (!config.password) return true;
    return timingSafeEqualString(password, config.password);
}
async function verifyAccessCookieValue(value, config, nowMs = Date.now()) {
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
function getAccessConfigFromEnv(env = process.env) {
    return {
        password: env.WORKHUB_ACCESS_PASSWORD,
        cookieSecret: env.WORKHUB_ACCESS_COOKIE_SECRET,
        nodeEnv: env.NODE_ENV
    };
}
function isProductionMisconfigured(config) {
    return config.nodeEnv === "production" && !config.password;
}
function sanitizeNextPath(next, fallback = "/dashboard") {
    if (!next) return fallback;
    return next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
}),
"[project]/src/proxy.ts [middleware] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "config",
    ()=>config,
    "proxy",
    ()=>proxy
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/server.js [middleware] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$security$2f$access$2d$core$2e$ts__$5b$middleware$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/security/access-core.ts [middleware] (ecmascript)");
;
;
const PUBLIC_PREFIXES = [
    "/access",
    "/_next",
    "/favicon.ico",
    "/manifest",
    "/api/access"
];
async function proxy(req) {
    const config = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$security$2f$access$2d$core$2e$ts__$5b$middleware$5d$__$28$ecmascript$29$__["getAccessConfigFromEnv"])(process.env);
    if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$security$2f$access$2d$core$2e$ts__$5b$middleware$5d$__$28$ecmascript$29$__["isProductionMisconfigured"])(config)) {
        const url = req.nextUrl.clone();
        if (url.pathname.startsWith("/api/")) {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__["NextResponse"].json({
                error: "WORKHUB_ACCESS_PASSWORD must be set in production"
            }, {
                status: 503
            });
        }
        url.pathname = "/access";
        url.searchParams.set("error", "config");
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__["NextResponse"].redirect(url);
    }
    if (!config.password) return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__["NextResponse"].next();
    const { pathname } = req.nextUrl;
    if (PUBLIC_PREFIXES.some((p)=>pathname === p || pathname.startsWith(`${p}/`))) return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__["NextResponse"].next();
    const ok = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$security$2f$access$2d$core$2e$ts__$5b$middleware$5d$__$28$ecmascript$29$__["verifyAccessCookieValue"])(req.cookies.get(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$security$2f$access$2d$core$2e$ts__$5b$middleware$5d$__$28$ecmascript$29$__["ACCESS_COOKIE"])?.value, config);
    if (ok) return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__["NextResponse"].next();
    const url = req.nextUrl.clone();
    url.pathname = "/access";
    url.searchParams.set("next", (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$security$2f$access$2d$core$2e$ts__$5b$middleware$5d$__$28$ecmascript$29$__["sanitizeNextPath"])(pathname + (req.nextUrl.search || "")));
    return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__["NextResponse"].redirect(url);
}
const config = {
    matcher: [
        "/((?!_next/static|_next/image|favicon.ico).*)"
    ]
};
}),
];

//# sourceMappingURL=%5Broot-of-the-server%5D__1xspel-e3wd3j._.js.map