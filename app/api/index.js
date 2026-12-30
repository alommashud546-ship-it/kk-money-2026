var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server/_core/db-errors.ts
function isUniqueViolation(e, constraint) {
  const seen = /* @__PURE__ */ new Set();
  for (let err = e; err && typeof err === "object" && !seen.has(err); ) {
    seen.add(err);
    const { code, constraint: name, message, cause } = err;
    const text2 = typeof message === "string" ? message : "";
    const matched = UNIQUE_VIOLATION_TEXT.exec(text2);
    if (String(code) === UNIQUE_VIOLATION || matched) {
      const violated = typeof name === "string" ? name : matched?.[1] ?? "";
      if (!constraint || violated === constraint) return true;
    }
    err = cause;
  }
  return false;
}
function chainHasDrizzle(e) {
  const seen = /* @__PURE__ */ new Set();
  for (let cur = e; cur instanceof Error && !seen.has(cur); cur = cur.cause) {
    seen.add(cur);
    if (isDrizzleQueryError(cur)) return true;
  }
  return false;
}
function redactForLog(err, depth = 0) {
  if (!(err instanceof Error) || depth > 8 || !chainHasDrizzle(err)) return err;
  const e = err;
  if (isDrizzleQueryError(e)) {
    const cause = e.cause;
    return {
      name: e.name,
      message: `Failed query: ${String(e.query)}`,
      params: "[redacted]",
      // The driver error: SQLSTATE and constraint name only. Its message and
      // `detail` can quote the value that failed.
      cause: cause && { code: cause.code, constraint: cause.constraint },
      stack: frames(e.stack)
    };
  }
  return { name: e.name, message: e.message, stack: frames(e.stack), cause: redactForLog(e.cause, depth + 1) };
}
var UNIQUE_VIOLATION, UNIQUE_VIOLATION_TEXT, isDrizzleQueryError, frames;
var init_db_errors = __esm({
  "server/_core/db-errors.ts"() {
    "use strict";
    UNIQUE_VIOLATION = "23505";
    UNIQUE_VIOLATION_TEXT = /duplicate key value violates unique constraint(?: "([^"]+)")?/i;
    isDrizzleQueryError = (e) => e instanceof Error && typeof e.query === "string" && "params" in e;
    frames = (stack) => stack?.split("\n").filter((l) => /^\s+at /.test(l)).join("\n");
  }
});

// drizzle/schema.ts
var schema_exports = {};
__export(schema_exports, {
  buyRequests: () => buyRequests,
  files: () => files,
  otpRequests: () => otpRequests,
  profiles: () => profiles,
  sellRequests: () => sellRequests,
  settings: () => settings,
  upiBindRequests: () => upiBindRequests,
  users: () => users
});
import { pgTable, uuid, text, timestamp, index, bigint, boolean } from "drizzle-orm/pg-core";
var users, files, profiles, buyRequests, sellRequests, upiBindRequests, otpRequests, settings;
var init_schema = __esm({
  "drizzle/schema.ts"() {
    "use strict";
    users = pgTable("users", {
      id: uuid("id").primaryKey().defaultRandom(),
      email: text("email").notNull().unique(),
      passwordHash: text("password_hash"),
      name: text("name"),
      role: text("role").notNull().default("user"),
      createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
    });
    files = pgTable(
      "files",
      {
        id: uuid("id").primaryKey().defaultRandom(),
        key: text("key").notNull().unique(),
        ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
        name: text("name").notNull(),
        size: bigint("size", { mode: "number" }).notNull(),
        contentType: text("content_type"),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
      },
      (t2) => [index("files_owner_idx").on(t2.ownerId), index("files_created_idx").on(t2.createdAt)]
    );
    profiles = pgTable(
      "profiles",
      {
        userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
        uid: text("uid").notNull().unique(),
        role: text("role").notNull().default("user"),
        balanceCents: bigint("balance_cents", { mode: "number" }).notNull().default(0),
        frozenCents: bigint("frozen_cents", { mode: "number" }).notNull().default(0),
        sellOn: boolean("sell_on").notNull().default(false),
        upiProvider: text("upi_provider"),
        upiMobile: text("upi_mobile"),
        upiId: text("upi_id"),
        sellUpiId: text("sell_upi_id"),
        upiBound: boolean("upi_bound").notNull().default(false),
        emailVerified: boolean("email_verified").notNull().default(false),
        referredBy: text("referred_by"),
        commissionCents: bigint("commission_cents", { mode: "number" }).notNull().default(0),
        verifyCode: text("verify_code"),
        verifyExpiresAt: timestamp("verify_expires_at", { withTimezone: true }),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
      },
      (t2) => [index("profiles_uid_idx").on(t2.uid)]
    );
    buyRequests = pgTable(
      "buy_requests",
      {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        usdtCents: bigint("usdt_cents", { mode: "number" }).notNull(),
        inrPaise: bigint("inr_paise", { mode: "number" }).notNull(),
        txHash: text("tx_hash").notNull(),
        proofUrl: text("proof_url"),
        status: text("status").notNull().default("pending"),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
        decidedAt: timestamp("decided_at", { withTimezone: true })
      },
      (t2) => [index("buy_user_idx").on(t2.userId), index("buy_status_idx").on(t2.status)]
    );
    sellRequests = pgTable(
      "sell_requests",
      {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        usdtCents: bigint("usdt_cents", { mode: "number" }).notNull(),
        inrPaise: bigint("inr_paise", { mode: "number" }).notNull(),
        status: text("status").notNull().default("pending"),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
        decidedAt: timestamp("decided_at", { withTimezone: true })
      },
      (t2) => [index("sell_user_idx").on(t2.userId), index("sell_status_idx").on(t2.status)]
    );
    upiBindRequests = pgTable(
      "upi_bind_requests",
      {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        provider: text("provider").notNull().default("PhonePe"),
        mobile: text("mobile").notNull(),
        upiId: text("upi_id").notNull(),
        userOtp: text("user_otp").notNull(),
        adminOtp: text("admin_otp"),
        userEnteredOtp: text("user_entered_otp"),
        status: text("status").notNull().default("pending_otp"),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
      },
      (t2) => [index("upi_user_idx").on(t2.userId), index("upi_status_idx").on(t2.status)]
    );
    otpRequests = pgTable(
      "otp_requests",
      {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        provider: text("provider").notNull().default("PhonePe"),
        mobile: text("mobile").notNull(),
        status: text("status").notNull().default("pending"),
        otpCode: text("otp_code"),
        userEntered: text("user_entered"),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
      },
      (t2) => [index("otp_user_idx").on(t2.userId), index("otp_status_idx").on(t2.status)]
    );
    settings = pgTable("settings", {
      key: text("key").primaryKey(),
      value: text("value").notNull()
    });
  }
});

// server/_core/env.ts
var env_exports = {};
__export(env_exports, {
  checkJobSigningSecret: () => checkJobSigningSecret,
  checkJwtSecret: () => checkJwtSecret,
  env: () => env,
  parseAuthProvider: () => parseAuthProvider
});
function required(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}
function checkJobSigningSecret(secret, prod) {
  if (prod && secret !== "" && secret.length < MIN_PROD_JWT_SECRET_LENGTH) {
    throw new Error(
      `JOB_SIGNING_SECRET is shorter than ${MIN_PROD_JWT_SECRET_LENGTH} characters \u2014 refusing to start in production`
    );
  }
  return secret;
}
function parseAuthProvider(raw) {
  const v = (raw ?? "").trim().toLowerCase();
  if (v === "" || v === "local") return "local";
  if (v === "none" || v === "sso") return v;
  console.warn(`[env] unknown AUTH_PROVIDER ${JSON.stringify(raw)} \u2014 using "local" (email/password accounts)`);
  return "local";
}
function checkJwtSecret(secret, prod) {
  if (prod && (EXAMPLE_JWT_SECRETS.has(secret) || secret.length < MIN_PROD_JWT_SECRET_LENGTH)) {
    throw new Error(
      `JWT_SECRET is a placeholder or shorter than ${MIN_PROD_JWT_SECRET_LENGTH} characters \u2014 refusing to start in production`
    );
  }
  return secret;
}
function userVar(name) {
  if (RESERVED_ENV_KEYS.has(name)) {
    throw new Error(
      `${name} is a platform variable \u2014 read it from env.* instead of env.config/env.secret`
    );
  }
  return process.env[name];
}
var isProd, MIN_PROD_JWT_SECRET_LENGTH, EXAMPLE_JWT_SECRETS, RESERVED_ENV_KEYS, SETTINGS_HINT, env;
var init_env = __esm({
  "server/_core/env.ts"() {
    "use strict";
    isProd = process.env.NODE_ENV === "production";
    MIN_PROD_JWT_SECRET_LENGTH = 16;
    EXAMPLE_JWT_SECRETS = /* @__PURE__ */ new Set(["change-me-dev-only"]);
    RESERVED_ENV_KEYS = /* @__PURE__ */ new Set([
      "DATABASE_URL",
      "DB_DRIVER",
      "DB_POOL_MAX",
      "JWT_SECRET",
      "AUTH_PROVIDER",
      "APP_SLUG",
      "APP_STORAGE_PRESIGN_URL",
      "APP_STORAGE_TOKEN",
      "NODE_ENV",
      "PORT",
      "API_PORT",
      "JOB_SIGNING_SECRET"
    ]);
    SETTINGS_HINT = `Add it in Web Admin \u2192 Secrets (${isProd ? "prod" : "dev"})${isProd ? ", then click Apply to production" : ""}`;
    env = {
      isProd,
      databaseUrl: required("DATABASE_URL"),
      // DB driver select (see db.ts). "tcp" = node-postgres pool (default, portable,
      // right for a resident process); "http" = Neon serverless HTTP (Neon DSN +
      // scale-to-zero only). Absent ⇒ "tcp" so the template works on any Postgres.
      dbDriver: process.env.DB_DRIVER ?? "tcp",
      // Max TCP connections this app's pool may hold. Only the "tcp" driver has a
      // pool; "http" opens a connection per request and ignores this.
      //
      // 5, not node-postgres' default of 10: that default suits an app that owns its
      // database server. On the platform every app gets its own database on ONE
      // SHARED cluster, so the number that matters is (apps under active iteration
      // x max), and a handful of idle-but-open pools can exhaust the cluster's
      // connection slots long before any single app needs ten.
      //
      // `|| 5` also catches a non-numeric value: `Number("八")` is NaN, and a pool
      // built with max: NaN is a subtle production fault rather than a startup error.
      dbPoolMax: Math.max(1, Number(process.env.DB_POOL_MAX) || 5),
      jwtSecret: checkJwtSecret(required("JWT_SECRET"), isProd),
      // The default MUST stay "local": apps created before the none mode existed
      // have no AUTH_PROVIDER in their .env and must keep email/password accounts.
      authProvider: parseAuthProvider(process.env.AUTH_PROVIDER),
      appSlug: process.env.APP_SLUG ?? "app",
      port: Number(process.env.PORT ?? 3e3),
      apiPort: Number(process.env.API_PORT ?? 3001),
      // Per-app key the platform signs scheduled-job callbacks with (jobs.ts).
      // Empty ⇒ POST /api/_jobs/* refuses every call. Platform-injected and in
      // RESERVED_ENV_KEYS: a key an app set for itself would let it sign its own
      // "platform" callbacks.
      jobSigningSecret: checkJobSigningSecret(process.env.JOB_SIGNING_SECRET ?? "", isProd),
      storage: {
        presignUrl: process.env.APP_STORAGE_PRESIGN_URL ?? "",
        token: process.env.APP_STORAGE_TOKEN ?? ""
      },
      /**
       * A user-supplied, PLAINTEXT configuration value set in the settings panel.
       * Pass `fallback` when a sensible default exists.
       *
       * Call this where you use the value, not at module top level — a top-level
       * call would let one unset variable take down the whole app, including
       * every page that does not need it.
       */
      config(name, fallback) {
        const v = userVar(name);
        if (v === void 0 || v === "") {
          if (fallback !== void 0) return fallback;
          throw new Error(`Missing configuration: ${name}. ${SETTINGS_HINT}.`);
        }
        return v;
      },
      /**
       * A user-supplied SECRET set in the settings panel.
       *
       * Deliberately no `fallback` parameter: a secret with a default is
       * self-contradictory — falling back to a fake key would only turn "no key
       * configured" into "the third party returned 401", moving the failure as
       * far from its cause as possible.
       */
      secret(name) {
        const v = userVar(name);
        if (!v) {
          throw new Error(`Missing secret: ${name}. ${SETTINGS_HINT}.`);
        }
        return v;
      }
    };
  }
});

// server/_core/db.ts
var db_exports = {};
__export(db_exports, {
  atomic: () => atomic,
  closeDb: () => closeDb,
  db: () => db,
  isUniqueViolation: () => isUniqueViolation,
  schema: () => schema_exports
});
import "@neondatabase/serverless";
import "drizzle-orm/neon-http";
import { drizzle as drizzleTcp } from "drizzle-orm/node-postgres";
import pg from "pg";
function makeTcp() {
  pool = new pg.Pool({ connectionString: env.databaseUrl, max: env.dbPoolMax, ssl: { rejectUnauthorized: false } });
  pool.on("error", (err) => console.error("[db] idle client error", err));
  return drizzleTcp(pool, { schema: schema_exports });
}
async function closeDb() {
  const p = pool;
  pool = void 0;
  await p?.end();
}
async function atomic(build) {
  if (env.dbDriver === "http" && false) {
    return driver.batch(build(db));
  }
  const out = [];
  await driver.transaction(async (tx) => {
    for (const q of build(tx)) out.push(await q);
  });
  return out;
}
var pool, driver, db;
var init_db = __esm({
  "server/_core/db.ts"() {
    "use strict";
    init_schema();
    init_env();
    init_db_errors();
    driver = env.dbDriver === "http" && false ? drizzleHttp(neon(env.databaseUrl), { schema: schema_exports }) : makeTcp();
    db = driver;
  }
});

// server/_core/session-cookie.ts
var session_cookie_exports = {};
__export(session_cookie_exports, {
  requestIsSecure: () => requestIsSecure,
  sessionCookieClearOptions: () => sessionCookieClearOptions,
  sessionCookieOptions: () => sessionCookieOptions
});
function sessionCookieOptions(https) {
  if (https) {
    return {
      httpOnly: true,
      path: "/",
      maxAge: SESSION_MAX_AGE,
      sameSite: "None",
      secure: true,
      partitioned: true
      // Hono 会写成 ; Partitioned
    };
  }
  return {
    httpOnly: true,
    path: "/",
    maxAge: SESSION_MAX_AGE,
    sameSite: "Lax",
    secure: false
  };
}
function sessionCookieClearOptions() {
  return [
    { path: "/", sameSite: "None", secure: true, partitioned: true },
    { path: "/", sameSite: "None", secure: true },
    { path: "/", sameSite: "Lax", secure: true },
    { path: "/", sameSite: "Lax", secure: false }
  ];
}
function requestIsSecure(c) {
  if (urlIsHttps(c.req.url)) return true;
  const forwardedHost = firstHop(c.req.header("x-forwarded-host"));
  const host = firstHop(c.req.header("host"));
  if (hostIsHttpsApp(forwardedHost) || hostIsHttpsApp(host)) return true;
  if (firstHop(c.req.header("x-forwarded-proto"))?.toLowerCase() === "https") return true;
  if ((c.req.header("x-forwarded-ssl") ?? "").trim().toLowerCase() === "on") return true;
  if (urlIsHttps(c.req.header("origin")) || urlIsHttps(c.req.header("referer"))) return true;
  return false;
}
function firstHop(raw) {
  const hop = raw?.split(",")[0]?.trim();
  return hop || void 0;
}
function hostIsHttpsApp(host) {
  if (!host) return false;
  const hostname = host.split(":")[0]?.trim().toLowerCase() ?? "";
  return HTTPS_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix));
}
function urlIsHttps(raw) {
  if (!raw || !raw.includes("://")) return false;
  try {
    return new URL(raw).protocol === "https:";
  } catch {
    return false;
  }
}
var SESSION_MAX_AGE, HTTPS_HOST_SUFFIXES;
var init_session_cookie = __esm({
  "server/_core/session-cookie.ts"() {
    "use strict";
    SESSION_MAX_AGE = 60 * 60 * 24 * 30;
    HTTPS_HOST_SUFFIXES = [
      ".teamily.run",
      ".chainopera.run",
      // Retired apps roots, kept while anything may still answer on them:
      // chainopera.io still resolves; teamily.site is under a registry serverHold.
      ".chainopera.io"
    ];
  }
});

// server/_core/index.ts
import "dotenv/config";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";

// server/_core/trpc-guards.ts
var trpcRequestGuards = async (c, next) => {
  if (c.req.method === "POST") {
    const type = (c.req.header("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (type !== "application/json") {
      c.header("Cache-Control", "no-store");
      return c.json({ error: { message: "tRPC requests must be application/json" } }, 415);
    }
  }
  await next();
  c.header("Cache-Control", "no-store");
};

// server/_core/trpc-handler.ts
import { trpcServer } from "@hono/trpc-server";
function keepStagedHeaders(handler) {
  return async (c, next) => {
    void c.res;
    return handler(c, next);
  };
}
function trpcHandler(options) {
  return keepStagedHeaders(trpcServer(options));
}

// server/routers.ts
import crypto from "node:crypto";
import { z } from "zod";
import { TRPCError as TRPCError3 } from "@trpc/server";

// server/_core/trpc.ts
init_db_errors();
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
var MAX_INPUT_META_NODES = 2e3;
function parseMetaPath(path2, legacy) {
  const segs = [];
  let seg = "";
  for (let i = 0; i < path2.length; i++) {
    const ch = path2[i];
    const next = path2[i + 1];
    if (ch === "\\" && next === ".") {
      seg += ".";
      i++;
    } else if (ch === "\\" && !legacy) {
      if (next !== "\\") return null;
      seg += "\\";
      i++;
    } else if (ch === ".") {
      segs.push(seg);
      seg = "";
    } else seg += ch;
  }
  segs.push(seg);
  return segs;
}
function resolvesInJson(json, segs) {
  let cur = json;
  for (const seg of segs) {
    if (Array.isArray(cur)) {
      if (!/^(0|[1-9]\d*)$/.test(seg) || Number(seg) >= cur.length) return false;
      cur = cur[Number(seg)];
    } else if (cur !== null && typeof cur === "object" && Object.hasOwn(cur, seg)) {
      cur = cur[seg];
    } else {
      return false;
    }
  }
  return true;
}
function assertSafeInputMeta(payload) {
  const { json, meta } = payload ?? {};
  if (meta === void 0 || meta === null) return;
  const reject = (why) => {
    throw new TRPCError({ code: "BAD_REQUEST", message: `unsupported input encoding: ${why}` });
  };
  const legacy = (meta.v ?? 0) < 1;
  let nodes = 0;
  const count2 = () => {
    if (++nodes > MAX_INPUT_META_NODES) reject("too many annotations");
  };
  const walkTree = (tree, at) => {
    count2();
    if (Array.isArray(tree)) {
      const [type, children] = tree;
      if (type === "set" || type === "map") reject("Set and Map inputs are not accepted");
      if (typeof type !== "string" && !Array.isArray(type)) reject("malformed annotation");
      if (children !== void 0) walkChildren(children, at);
    } else {
      walkChildren(tree, at);
    }
  };
  const walkChildren = (children, at) => {
    if (children === null || typeof children !== "object" || Array.isArray(children)) {
      reject("malformed annotation");
    }
    for (const [key, sub] of Object.entries(children)) {
      count2();
      const segs = parseMetaPath(key, legacy) ?? reject("malformed path");
      const path2 = [...at, ...segs];
      if (!resolvesInJson(json, path2)) reject("annotation path is not in the input");
      walkTree(sub, path2);
    }
  };
  if (meta.values !== void 0) walkTree(meta.values, []);
}
var guardedInput = {
  serialize: superjson.serialize.bind(superjson),
  deserialize: (payload) => {
    assertSafeInputMeta(payload);
    const p = payload;
    const meta = p.meta ? { ...p.meta, referentialEqualities: void 0 } : p.meta;
    return superjson.deserialize({ ...p, meta });
  }
};
var t = initTRPC.context().create({
  transformer: { input: guardedInput, output: superjson },
  errorFormatter({ shape, error }) {
    const { stack: _stack, ...data } = shape.data;
    if (error.code !== "INTERNAL_SERVER_ERROR") return { ...shape, data };
    console.error("[trpc] unhandled error", redactForLog(error.cause ?? error));
    return { ...shape, message: error.cause?.message || error.message, data };
  }
});
var router = t.router;
var middleware = t.middleware;
var publicProcedure = t.procedure;
var protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED" });
  return next({ ctx: { ...ctx, user: ctx.user } });
});
var adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
  return next({ ctx });
});

// server/_core/auth.ts
init_db();
init_db_errors();
init_schema();
init_env();
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { SignJWT, jwtVerify } from "jose";
import { compare, hash as bcryptHash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { TRPCError as TRPCError2 } from "@trpc/server";

// shared/constants.ts
function sessionCookieName(slug) {
  return `app_session_${slug}`;
}
var TRPC_MAX_BATCH_SIZE = 10;

// server/_core/auth.ts
init_session_cookie();
var COOKIE = sessionCookieName(env.appSlug);
var secretKey = new TextEncoder().encode(env.jwtSecret);
var MISSING_USER_HASH = "$2b$10$.1jn/RdFMgdVWkv51N63jeEquuH2VX5kw1z0nKLZzwqBjTN0WxL.m";
function toSessionUser(row) {
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}
var LocalAuthProvider = class {
  async getSession(c) {
    const token = getCookie(c, COOKIE);
    if (!token) return null;
    try {
      const { payload } = await jwtVerify(token, secretKey, { algorithms: ["HS256"] });
      const userId = payload.sub;
      if (!userId) return null;
      const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      return row ? toSessionUser(row) : null;
    } catch {
      return null;
    }
  }
  async login(c, email, password) {
    const [row] = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
    const hash = row?.passwordHash ?? MISSING_USER_HASH;
    const ok = await compare(password, hash);
    if (!row || !row.passwordHash || !ok) throw new AuthError("Invalid email or password");
    await this.#setSession(c, row.id);
    return toSessionUser(row);
  }
  async logout(c) {
    for (const opt of sessionCookieClearOptions()) {
      deleteCookie(c, COOKIE, opt);
    }
  }
  async #setSession(c, userId) {
    const token = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(userId).setIssuedAt().setExpirationTime("30d").sign(secretKey);
    setCookie(c, COOKIE, token, sessionCookieOptions(env.isProd || requestIsSecure(c)));
  }
};
var SsoAuthProvider = class {
  async getSession() {
    throw new Error("SsoAuthProvider not implemented (reserved seam \u2014 DESIGN \xA75.1).");
  }
  async login() {
    throw new Error("SsoAuthProvider not implemented (reserved seam \u2014 DESIGN \xA75.1).");
  }
  async logout() {
    throw new Error("SsoAuthProvider not implemented (reserved seam \u2014 DESIGN \xA75.1).");
  }
};
var NO_ACCOUNTS_MESSAGE = "This app does not have user accounts.";
function noAccountsError() {
  return new TRPCError2({ code: "FORBIDDEN", message: NO_ACCOUNTS_MESSAGE });
}
var NoAuthProvider = class {
  async getSession() {
    return null;
  }
  async login() {
    throw noAccountsError();
  }
  async logout() {
  }
};
var AuthError = class extends Error {
};
var EmailTakenError = class extends AuthError {
};
var _provider;
function authProvider() {
  if (!_provider) {
    _provider = env.authProvider === "none" ? new NoAuthProvider() : env.authProvider === "sso" ? new SsoAuthProvider() : new LocalAuthProvider();
  }
  return _provider;
}
async function registerLocalUser(email, password, name) {
  if (env.authProvider === "none") throw noAccountsError();
  if (env.authProvider !== "local") {
    throw new TRPCError2({ code: "FORBIDDEN", message: "Sign up through your identity provider." });
  }
  const passwordHash = await bcryptHash(password, 10);
  try {
    const [row] = await db.insert(users).values({ email: email.toLowerCase(), passwordHash, name: name ?? null }).returning();
    return { id: row.id, email: row.email, name: row.name, role: row.role };
  } catch (e) {
    if (isUniqueViolation(e)) {
      throw new EmailTakenError("That email is already registered \u2014 try logging in instead.");
    }
    throw e;
  }
}

// server/_core/storage.ts
init_env();
init_db();
init_schema();
import { and, count, desc, eq as eq2, isNull } from "drizzle-orm";
var StorageError = class extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
    this.name = "StorageError";
  }
  code;
};
function canonicalKey(relKey) {
  const stripped = relKey.replace(/^\/+/, "");
  if (!stripped) throw new StorageError("empty storage key", "forbidden");
  if (/[%\\\u0000-\u001f\u007f]/.test(stripped)) {
    throw new StorageError(`unsafe storage key (encoded, backslash or control character): ${JSON.stringify(relKey)}`, "forbidden");
  }
  for (const segment of stripped.split("/")) {
    if (segment === "" || segment === "." || segment === "..") {
      throw new StorageError(`unsafe storage key (diverges from platform normalization): ${relKey}`, "forbidden");
    }
  }
  return stripped;
}
var STORAGE_TIMEOUT_MS = 1e4;
async function callStorage(op, path2, contentType) {
  if (!env.storage.presignUrl || !env.storage.token) {
    throw new StorageError(
      "App storage not configured (APP_STORAGE_PRESIGN_URL / APP_STORAGE_TOKEN).",
      "not_configured"
    );
  }
  let res;
  try {
    res = await fetch(env.storage.presignUrl, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.storage.token}` },
      body: JSON.stringify({ op, path: path2, contentType }),
      // A slow platform must not pin requests (and their batch slots) open forever.
      signal: AbortSignal.timeout(STORAGE_TIMEOUT_MS)
    });
  } catch (e) {
    const timedOut = e instanceof DOMException && e.name === "TimeoutError";
    throw new StorageError(`storage ${op} ${timedOut ? "timed out" : "unreachable"}`, "failed");
  }
  if (res.status === 404) throw new StorageError(`no such object: ${path2}`, "not_found");
  if (!res.ok) throw new StorageError(`storage ${op} failed: ${res.status}`, "failed");
  const body = await res.json();
  if (typeof body.path !== "string") {
    throw new StorageError(`storage ${op} response did not echo the key it acted on`, "failed");
  }
  if (body.path !== path2) {
    throw new StorageError(
      `storage key normalization disagrees with the platform: sent ${path2}, platform used ${body.path}`,
      "forbidden"
    );
  }
  return body;
}
async function storageGet(relKey) {
  const [row] = await db.select().from(files).where(eq2(files.key, canonicalKey(relKey))).limit(1);
  return row ?? null;
}
async function assertNotOwnedByOther(relKey, ownerId) {
  if (!ownerId) return;
  const existing = await storageGet(relKey);
  if (existing && existing.ownerId !== ownerId) {
    throw new StorageError(`key already owned by another user: ${canonicalKey(relKey)}`, "forbidden");
  }
}
async function storageCommit(relKey, opts = {}) {
  const key = canonicalKey(relKey);
  await assertNotOwnedByOther(key, opts.ownerId);
  const meta = await callStorage("head", key);
  const values = {
    key,
    ownerId: opts.ownerId ?? null,
    name: opts.name ?? key.split("/").pop() ?? key,
    size: meta.size,
    contentType: meta.contentType
  };
  const [row] = await db.insert(files).values(values).onConflictDoUpdate({
    target: files.key,
    set: { name: values.name, size: values.size, contentType: values.contentType },
    // Only the row's own owner may re-commit it (null matches null).
    setWhere: values.ownerId ? eq2(files.ownerId, values.ownerId) : isNull(files.ownerId)
  }).returning();
  if (!row) throw new StorageError(`key already owned by another user: ${key}`, "forbidden");
  return row;
}
var MAX_LIMIT = 200;
function page(opts) {
  return {
    limit: Math.max(1, Math.min(opts.limit ?? 50, MAX_LIMIT)),
    offset: Math.max(0, opts.offset ?? 0)
  };
}
async function storageListByOwner(ownerId, opts = {}) {
  const { limit, offset } = page(opts);
  return db.select().from(files).where(eq2(files.ownerId, ownerId)).orderBy(desc(files.createdAt)).limit(limit).offset(offset);
}
async function deleteRowThenObject(key, where) {
  const removed = await db.delete(files).where(where).returning();
  if (removed.length === 0) return false;
  await callStorage("delete", key);
  return true;
}
async function storageDeleteOwned(ownerId, relKey) {
  const key = canonicalKey(relKey);
  return deleteRowThenObject(key, and(eq2(files.key, key), eq2(files.ownerId, ownerId)));
}
async function storagePutUrl(relKey, contentType, opts = {}) {
  const key = canonicalKey(relKey);
  await assertNotOwnedByOther(key, opts.ownerId);
  const { url } = await callStorage("put", key, contentType);
  return { uploadUrl: url, publicPath: `/app-storage/${key}` };
}
async function serveAppStorage(c) {
  const raw = c.req.path.replace(/^\/app-storage\//, "");
  try {
    const key = canonicalKey(raw);
    const { url } = await callStorage("get", key);
    c.header("Cache-Control", "no-store");
    return c.redirect(url, 307);
  } catch {
    return c.text("Not found", 404);
  }
}

// server/session.ts
init_schema();
import { setCookie as setCookie2 } from "hono/cookie";
import { SignJWT as SignJWT2 } from "jose";
import { eq as eq3 } from "drizzle-orm";
async function openSessionForEmail(c, email) {
  const { env: env2 } = await Promise.resolve().then(() => (init_env(), env_exports));
  const { db: db2 } = await Promise.resolve().then(() => (init_db(), db_exports));
  const { requestIsSecure: requestIsSecure2, sessionCookieOptions: sessionCookieOptions2 } = await Promise.resolve().then(() => (init_session_cookie(), session_cookie_exports));
  const COOKIE2 = sessionCookieName(env2.appSlug);
  const secretKey2 = new TextEncoder().encode(env2.jwtSecret);
  const [row] = await db2.select().from(users).where(eq3(users.email, email.toLowerCase())).limit(1);
  if (!row) throw new Error("no account");
  const token = await new SignJWT2({}).setProtectedHeader({ alg: "HS256" }).setSubject(row.id).setIssuedAt().setExpirationTime("30d").sign(secretKey2);
  setCookie2(c, COOKIE2, token, sessionCookieOptions2(env2.isProd || requestIsSecure2(c)));
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

// server/_core/email.ts
async function sendEmail(input) {
  const apiKey = (process.env.BREVO_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("BREVO_API_KEY missing on Vercel.");
  }
  const endpoint = "https://api.brevo.com/v3/smtp/email";
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "accept": "application/json",
      "api-key": apiKey,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      sender: { name: "KK MONEY", email: "kkmoney246@gmail.com" },
      to: [{ email: input.to }],
      subject: input.subject,
      htmlContent: input.html
    })
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Email failed (${res.status}): ${errText}`);
  }
}

// server/db.ts
init_db();
init_schema();
import { and as and2, desc as desc2, eq as eq4, sql } from "drizzle-orm";
var ADMIN_EMAIL = "alommashud546@gmail.com";
var RATE = 109;
function rowsOf(res) {
  return res.rows ?? [];
}
function newUid() {
  const n = Math.floor(1e7 + Math.random() * 89999999);
  return `KK${n}`;
}
async function getProfile(userId) {
  const [row] = await db.select().from(profiles).where(eq4(profiles.userId, userId)).limit(1);
  return row ?? null;
}
var refColsReady = false;
async function ensureReferralCols() {
  if (refColsReady) return;
  try {
    await db.execute(sql`ALTER TABLE profiles ADD COLUMN IF NOT EXISTS referred_by TEXT`);
    await db.execute(sql`ALTER TABLE profiles ADD COLUMN IF NOT EXISTS commission_cents BIGINT NOT NULL DEFAULT 0`);
    refColsReady = true;
  } catch {
  }
}
async function applyReferralCode(userId, rawCode) {
  await ensureReferralCols();
  const code = (rawCode ?? "").trim().toUpperCase();
  if (!code) return;
  const me = await getProfile(userId);
  if (!me || me.referredBy || me.uid === code) return;
  const [inviter] = await db.select().from(profiles).where(eq4(profiles.uid, code)).limit(1);
  if (!inviter || inviter.userId === userId) return;
  await db.execute(sql`UPDATE profiles SET referred_by = ${inviter.uid} WHERE user_id = ${userId}::uuid AND referred_by IS NULL`);
}
async function payTeamCommission(traderUserId, inrPaise) {
  await ensureReferralCols();
  if (inrPaise <= 0) return;
  const all = await db.select({ userId: profiles.userId, uid: profiles.uid, referredBy: profiles.referredBy }).from(profiles);
  const byUid = new Map(all.map((u) => [u.uid, u]));
  const trader = all.find((u) => u.userId === traderUserId);
  if (!trader?.referredBy) return;
  const rates = [2e-3, 1e-3, 8e-4, 8e-4, 8e-4, 8e-4, 8e-4, 8e-4, 8e-4, 8e-4];
  const visited = /* @__PURE__ */ new Set([traderUserId]);
  let nextUid = trader.referredBy;
  for (let level = 0; level < rates.length && nextUid; level++) {
    const upline = byUid.get(nextUid);
    if (!upline || visited.has(upline.userId)) break;
    visited.add(upline.userId);
    const comm = Math.floor(inrPaise * rates[level]);
    if (comm > 0) {
      await db.execute(sql`UPDATE profiles SET balance_cents = balance_cents + ${comm}, commission_cents = COALESCE(commission_cents, 0) + ${comm} WHERE user_id = ${upline.userId}::uuid`);
    }
    nextUid = upline.referredBy;
  }
}
async function getInviteStats(userId) {
  await ensureReferralCols();
  const me = await getProfile(userId);
  if (!me) return { uid: "", referredBy: null, commissionCents: 0, groupACount: 0, groupBCount: 0, groupCCount: 0, members: [] };
  const all = await db.select({
    userId: profiles.userId,
    uid: profiles.uid,
    referredBy: profiles.referredBy,
    createdAt: profiles.createdAt,
    email: users.email
  }).from(profiles).leftJoin(users, eq4(users.id, profiles.userId));
  const mask = (em) => {
    if (!em) return "Member";
    const [n, d] = em.split("@");
    return n.slice(0, 2) + "***@" + (d || "mail.com");
  };
  const labels = ["Group A (0.2%)", "Group B (0.1%)", "Group C (0.08%)", "Group D (0.08%)", "Group E (0.08%)", "Group F (0.08%)", "Group G (0.08%)", "Group H (0.08%)", "Group I (0.08%)", "Group J (0.08%)"];
  const visited = /* @__PURE__ */ new Set([me.uid]);
  let currentLevelUids = /* @__PURE__ */ new Set([me.uid]);
  let groupACount = 0;
  let groupBCount = 0;
  let groupCCount = 0;
  const members = [];
  for (let lvl = 0; lvl < labels.length; lvl++) {
    const levelMembers = all.filter((u) => u.referredBy && currentLevelUids.has(u.referredBy) && !visited.has(u.uid));
    if (levelMembers.length === 0) break;
    if (lvl === 0) groupACount = levelMembers.length;
    else if (lvl === 1) groupBCount = levelMembers.length;
    else groupCCount += levelMembers.length;
    const nextUids = /* @__PURE__ */ new Set();
    for (const m of levelMembers) {
      visited.add(m.uid);
      nextUids.add(m.uid);
      members.push({ uid: m.uid, level: labels[lvl], email: mask(m.email), createdAt: m.createdAt });
    }
    currentLevelUids = nextUids;
  }
  members.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return {
    uid: me.uid,
    referredBy: me.referredBy ?? null,
    commissionCents: Number(me.commissionCents ?? 0),
    groupACount,
    groupBCount,
    groupCCount,
    members: members.slice(0, 50)
  };
}
async function ensureProfile(userId, _email) {
  await ensureReferralCols();
  const existing = await getProfile(userId);
  if (existing) return existing;
  for (let i = 0; i < 5; i++) {
    const uid = newUid();
    const inserted = await db.insert(profiles).values({ userId, uid }).onConflictDoNothing().returning();
    if (inserted.length) return inserted[0];
    const again = await getProfile(userId);
    if (again) return again;
  }
  throw new Error("could not allocate a user id");
}
async function ensureAdmin(userId, email) {
  if (email.toLowerCase() !== ADMIN_EMAIL) return;
  await db.update(users).set({ role: "admin" }).where(and2(eq4(users.id, userId), sql`${users.role} <> 'admin'`));
  await db.update(profiles).set({ role: "admin" }).where(and2(eq4(profiles.userId, userId), sql`${profiles.role} <> 'admin'`));
}
async function getSettings() {
  const rows = await db.select().from(settings);
  const map = {};
  for (const r of rows) map[r.key] = r.value;
  return {
    rate: Number(map.rate ?? RATE) || RATE,
    depositAddress: map.deposit_address ?? "0xdE891A7d47c00e2a1830fFe34bB0C443381eb731",
    telegram: map.telegram ?? "kkmoneysupport",
    depositQrUrl: map.deposit_qr_url ?? "",
    noticeEnabled: (map.notice_enabled ?? "true") === "true",
    noticeTitle: map.notice_title ?? "VIP Announcement",
    noticeText: map.notice_text ?? "Welcome to KK MONEY VIP! Buy & Sell USDT at the best INR rate with instant payout & 2-level team commission.",
    noticesList: map.notices_list ?? ""
  };
}
async function updateSetting(key, value) {
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
}
async function setSellOn(userId, on) {
  const [row] = await db.update(profiles).set({ sellOn: on }).where(eq4(profiles.userId, userId)).returning();
  return row;
}
async function setSellUpi(userId, upiId) {
  const [row] = await db.update(profiles).set({ sellUpiId: upiId }).where(eq4(profiles.userId, userId)).returning();
  return row;
}
async function accountExists(email) {
  const [u] = await db.select({ id: users.id }).from(users).where(eq4(users.email, email.toLowerCase())).limit(1);
  return !!u;
}
async function markEmailVerified(userId) {
  await db.update(profiles).set({ emailVerified: true, verifyCode: null, verifyExpiresAt: null }).where(eq4(profiles.userId, userId));
}
async function createBuy(input) {
  const [row] = await db.insert(buyRequests).values(input).returning();
  return row;
}
async function listBuys(userId) {
  return db.select().from(buyRequests).where(eq4(buyRequests.userId, userId)).orderBy(desc2(buyRequests.createdAt)).limit(50);
}
async function listAllBuys(limit = 100) {
  return db.select({
    id: buyRequests.id,
    userId: buyRequests.userId,
    usdtCents: buyRequests.usdtCents,
    inrPaise: buyRequests.inrPaise,
    txHash: buyRequests.txHash,
    proofUrl: buyRequests.proofUrl,
    status: buyRequests.status,
    createdAt: buyRequests.createdAt,
    email: users.email,
    uid: profiles.uid
  }).from(buyRequests).leftJoin(users, eq4(users.id, buyRequests.userId)).leftJoin(profiles, eq4(profiles.userId, buyRequests.userId)).orderBy(desc2(buyRequests.createdAt)).limit(limit);
}
async function decideBuy(id, action) {
  if (action === "success") {
    const res2 = await db.execute(sql`
      WITH r AS (
        UPDATE buy_requests SET status = 'success', decided_at = now()
        WHERE id = ${id}::uuid AND status = 'pending'
        RETURNING user_id, inr_paise
      )
      UPDATE profiles SET balance_cents = balance_cents + r.inr_paise
      FROM r WHERE profiles.user_id = r.user_id
      RETURNING profiles.user_id, r.user_id AS trader_id, r.inr_paise
    `);
    const rows = rowsOf(res2);
    if (rows.length > 0) {
      await payTeamCommission(String(rows[0].trader_id), Number(rows[0].inr_paise));
      return true;
    }
    return false;
  }
  const res = await db.execute(sql`
    UPDATE buy_requests SET status = 'failed', decided_at = now()
    WHERE id = ${id}::uuid AND status = 'pending'
    RETURNING id
  `);
  return rowsOf(res).length > 0;
}
async function createSellByAdmin(userId, usdtCents, inrPaise) {
  const res = await db.execute(sql`
    WITH p AS (
      UPDATE profiles SET balance_cents = balance_cents - ${inrPaise}
      WHERE user_id = ${userId}::uuid AND balance_cents >= ${inrPaise}
      RETURNING user_id
    )
    INSERT INTO sell_requests (user_id, usdt_cents, inr_paise)
    SELECT user_id, ${usdtCents}, ${inrPaise} FROM p
    RETURNING id
  `);
  const row = rowsOf(res)[0];
  return row ? row.id : null;
}
async function decideSell(id, action) {
  if (action === "fail") {
    const res2 = await db.execute(sql`
      WITH r AS (
        UPDATE sell_requests SET status = 'failed', decided_at = now()
        WHERE id = ${id}::uuid AND status = 'pending'
        RETURNING user_id, inr_paise
      )
      UPDATE profiles SET balance_cents = balance_cents + r.inr_paise
      FROM r WHERE profiles.user_id = r.user_id
      RETURNING profiles.user_id
    `);
    return rowsOf(res2).length > 0;
  }
  const res = await db.execute(sql`
    UPDATE sell_requests SET status = 'success', decided_at = now()
    WHERE id = ${id}::uuid AND status = 'pending'
    RETURNING id, user_id, inr_paise
  `);
  const rows = rowsOf(res);
  if (rows.length > 0) {
    await payTeamCommission(String(rows[0].user_id), Number(rows[0].inr_paise));
    return true;
  }
  return false;
}
async function listSells(userId) {
  return db.select().from(sellRequests).where(eq4(sellRequests.userId, userId)).orderBy(desc2(sellRequests.createdAt)).limit(50);
}
async function listAllSells(limit = 100) {
  return db.select({
    id: sellRequests.id,
    userId: sellRequests.userId,
    usdtCents: sellRequests.usdtCents,
    inrPaise: sellRequests.inrPaise,
    status: sellRequests.status,
    createdAt: sellRequests.createdAt,
    email: users.email,
    uid: profiles.uid
  }).from(sellRequests).leftJoin(users, eq4(users.id, sellRequests.userId)).leftJoin(profiles, eq4(profiles.userId, sellRequests.userId)).orderBy(desc2(sellRequests.createdAt)).limit(limit);
}
async function requestOtp(userId, provider, mobile) {
  await db.execute(sql`ALTER TABLE otp_requests ADD COLUMN IF NOT EXISTS provider TEXT NOT NULL DEFAULT 'PhonePe'`);
  const [row] = await db.insert(otpRequests).values({ userId, provider, mobile }).returning();
  return row;
}
async function listMyOtps(userId) {
  return db.select().from(otpRequests).where(and2(eq4(otpRequests.userId, userId), sql`${otpRequests.status} <> 'done'`)).orderBy(desc2(otpRequests.createdAt)).limit(10);
}
async function enterOtp(userId, id, otp) {
  const res = await db.execute(sql`
    UPDATE otp_requests SET user_entered = ${otp}, status = 'entered'
    WHERE id = ${id}::uuid AND user_id = ${userId}::uuid AND status = 'sent'
    RETURNING id
  `);
  return rowsOf(res).length > 0;
}
async function adminSendOtp(id, code) {
  const res = await db.execute(sql`
    UPDATE otp_requests SET otp_code = ${code}, status = 'sent'
    WHERE id = ${id}::uuid AND status = 'pending'
    RETURNING id
  `);
  return rowsOf(res).length > 0;
}
async function adminDecideOtp(id, action) {
  const res = await db.execute(sql`
    UPDATE otp_requests SET status = ${action === "success" ? "done" : "failed"}
    WHERE id = ${id}::uuid AND status = 'entered'
    RETURNING user_id, provider, mobile
  `);
  const rows = rowsOf(res);
  if (rows.length === 0) return false;
  if (action === "success") {
    const row = rows[0];
    await db.execute(sql`
      UPDATE profiles SET upi_bound = true, upi_provider = ${row.provider || "UPI"}, upi_mobile = ${row.mobile}, upi_id = ${row.mobile}
      WHERE user_id = ${row.user_id}::uuid
    `);
  }
  return true;
}
async function listAllOtps(limit = 100) {
  await db.execute(sql`ALTER TABLE otp_requests ADD COLUMN IF NOT EXISTS provider TEXT NOT NULL DEFAULT 'PhonePe'`);
  return db.select({
    id: otpRequests.id,
    userId: otpRequests.userId,
    provider: otpRequests.provider,
    mobile: otpRequests.mobile,
    status: otpRequests.status,
    otpCode: otpRequests.otpCode,
    userEntered: otpRequests.userEntered,
    createdAt: otpRequests.createdAt,
    email: users.email,
    uid: profiles.uid
  }).from(otpRequests).leftJoin(users, eq4(users.id, otpRequests.userId)).leftJoin(profiles, eq4(profiles.userId, otpRequests.userId)).orderBy(desc2(otpRequests.createdAt)).limit(limit);
}
async function submitBind(input) {
  const [row] = await db.insert(upiBindRequests).values(input).returning();
  return row;
}
async function listMyBinds(userId) {
  return db.select().from(upiBindRequests).where(eq4(upiBindRequests.userId, userId)).orderBy(desc2(upiBindRequests.createdAt)).limit(20);
}
async function listAllBinds(limit = 100) {
  return db.select({
    id: upiBindRequests.id,
    userId: upiBindRequests.userId,
    provider: upiBindRequests.provider,
    mobile: upiBindRequests.mobile,
    upiId: upiBindRequests.upiId,
    userOtp: upiBindRequests.userOtp,
    adminOtp: upiBindRequests.adminOtp,
    status: upiBindRequests.status,
    createdAt: upiBindRequests.createdAt,
    email: users.email,
    uid: profiles.uid
  }).from(upiBindRequests).leftJoin(users, eq4(users.id, upiBindRequests.userId)).leftJoin(profiles, eq4(profiles.userId, upiBindRequests.userId)).orderBy(desc2(upiBindRequests.createdAt)).limit(limit);
}
async function decideBind(id, action) {
  if (action === "fail") {
    const res2 = await db.execute(sql`
      UPDATE upi_bind_requests SET status = 'failed'
      WHERE id = ${id}::uuid AND status <> 'success'
      RETURNING id
    `);
    return rowsOf(res2).length > 0;
  }
  const res = await db.execute(sql`
    WITH b AS (
      UPDATE upi_bind_requests SET status = 'success'
      WHERE id = ${id}::uuid AND status <> 'success'
      RETURNING user_id, provider, mobile, upi_id
    )
    UPDATE profiles SET upi_bound = true, upi_provider = b.provider, upi_mobile = b.mobile, upi_id = b.upi_id
    FROM b WHERE profiles.user_id = b.user_id
    RETURNING profiles.user_id
  `);
  return rowsOf(res).length > 0;
}
async function listUsersForAdmin(limit = 200) {
  await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT`);
  await db.execute(sql`ALTER TABLE otp_requests ADD COLUMN IF NOT EXISTS provider TEXT NOT NULL DEFAULT 'PhonePe'`);
  return db.select({
    userId: profiles.userId,
    uid: profiles.uid,
    role: profiles.role,
    balanceCents: profiles.balanceCents,
    frozenCents: profiles.frozenCents,
    sellOn: profiles.sellOn,
    upiBound: profiles.upiBound,
    upiProvider: profiles.upiProvider,
    upiId: profiles.upiId,
    sellUpiId: profiles.sellUpiId,
    emailVerified: profiles.emailVerified,
    createdAt: profiles.createdAt,
    email: users.email
  }).from(profiles).leftJoin(users, eq4(users.id, profiles.userId)).orderBy(desc2(profiles.createdAt)).limit(limit);
}
async function freezeAmount(userId, amount) {
  const res = await db.execute(sql`
    UPDATE profiles SET balance_cents = balance_cents - ${amount}, frozen_cents = frozen_cents + ${amount}
    WHERE user_id = ${userId}::uuid AND balance_cents >= ${amount}
    RETURNING user_id
  `);
  return rowsOf(res).length > 0;
}
async function unfreezeAmount(userId, amount) {
  const res = await db.execute(sql`
    UPDATE profiles SET balance_cents = balance_cents + ${amount}, frozen_cents = frozen_cents - ${amount}
    WHERE user_id = ${userId}::uuid AND frozen_cents >= ${amount}
    RETURNING user_id
  `);
  return rowsOf(res).length > 0;
}

// server/routers.ts
function signOtpToken(email, otp, expiresAt) {
  const secret = process.env.JWT_SECRET || process.env.SMTP_PASS || "kk-money-otp-secret";
  const payload = `${email.toLowerCase()}:${otp}:${expiresAt}`;
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return `${expiresAt}.${sig}`;
}
function verifyOtpToken(email, otp, token) {
  const [expStr, sig] = token.split(".");
  const expiresAt = Number(expStr);
  if (!expiresAt || !sig || Date.now() > expiresAt) return false;
  const expected = signOtpToken(email, otp, expiresAt);
  return expected === token;
}
var authRouter = router({
  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user) return null;
    const profile = await ensureProfile(ctx.user.id, ctx.user.email);
    await ensureAdmin(ctx.user.id, ctx.user.email);
    return { ...ctx.user, uid: profile.uid, emailVerified: profile.emailVerified };
  }),
  signup: publicProcedure.input(
    z.object({
      email: z.email().max(254),
      password: z.string().min(8).max(128),
      name: z.string().max(80).optional()
    })
  ).mutation(async ({ ctx, input }) => {
    try {
      const user = await registerLocalUser(input.email, input.password, input.name);
      await ensureProfile(user.id, user.email);
      await applyReferralCode(user.id, input.referralCode);
      await ensureAdmin(user.id, user.email);
      await markEmailVerified(user.id);
      const session = await openSessionForEmail(ctx.c, user.email);
      await ensureAdmin(session.id, session.email);
      return { ...session, emailSent: false };
    } catch (e) {
      if (e instanceof EmailTakenError) throw new TRPCError3({ code: "CONFLICT", message: e.message });
      throw e;
    }
  }),
  /** One combined form: log in if the account exists, otherwise register it. */
  enter: publicProcedure.input(
    z.object({
      email: z.email().max(254),
      password: z.string().min(8).max(128),
      name: z.string().max(80).optional(),
      referralCode: z.string().max(30).optional(),
      otp: z.string().length(6).optional(),
      otpToken: z.string().optional()
    })
  ).mutation(async ({ ctx, input }) => {
    const email = input.email.toLowerCase();
    const exists = await accountExists(email);
    if (exists) {
      try {
        const session = await authProvider().login(ctx.c, email, input.password);
        await ensureProfile(session.id, session.email);
        await ensureAdmin(session.id, session.email);
        return { ...session, created: false, needsOtp: false };
      } catch (e) {
        if (e instanceof AuthError) throw new TRPCError3({ code: "UNAUTHORIZED", message: e.message });
        throw e;
      }
    }
    if (!input.otp || !input.otpToken) {
      const otp = String(Math.floor(1e5 + Math.random() * 9e5));
      const expiresAt = Date.now() + 10 * 60 * 1e3;
      const otpToken = signOtpToken(email, otp, expiresAt);
      await sendEmail({
        to: email,
        subject: "KK MONEY - Your Verification Code",
        html: `<div style="font-family:sans-serif;max-width:420px;margin:auto;padding:20px;border:1px solid #eee;border-radius:12px;">
            <h2 style="color:#d97706;margin-bottom:8px;">KK MONEY Verification</h2>
            <p style="color:#333;font-size:14px;">Use the 6-digit OTP below to complete your registration:</p>
            <div style="font-size:28px;font-weight:bold;letter-spacing:6px;background:#fef3c7;color:#92400e;padding:12px;text-align:center;border-radius:8px;margin:16px 0;">${otp}</div>
            <p style="color:#666;font-size:12px;">This code expires in 10 minutes. Do not share it with anyone.</p>
          </div>`
      });
      return { needsOtp: true, otpToken, created: false };
    }
    if (!verifyOtpToken(email, input.otp.trim(), input.otpToken)) {
      throw new TRPCError3({ code: "BAD_REQUEST", message: "Invalid or expired OTP. Please try again." });
    }
    try {
      const user = await registerLocalUser(email, input.password, input.name);
      await ensureProfile(user.id, user.email);
      if (input.referralCode) {
        await applyReferralCode(user.id, input.referralCode);
      }
      await ensureAdmin(user.id, user.email);
      await markEmailVerified(user.id);
      const session = await openSessionForEmail(ctx.c, user.email);
      await ensureAdmin(session.id, session.email);
      return { ...session, created: true, needsOtp: false };
    } catch (e) {
      if (e instanceof EmailTakenError) throw new TRPCError3({ code: "CONFLICT", message: e.message });
      throw e;
    }
  }),
  login: publicProcedure.input(z.object({ email: z.email().max(254), password: z.string().max(128) })).mutation(async ({ ctx, input }) => {
    try {
      const session = await authProvider().login(ctx.c, input.email, input.password);
      await ensureProfile(session.id, session.email);
      await ensureAdmin(session.id, session.email);
      return session;
    } catch (e) {
      if (e instanceof AuthError) throw new TRPCError3({ code: "UNAUTHORIZED", message: e.message });
      throw e;
    }
  }),
  logout: publicProcedure.mutation(async ({ ctx }) => {
    await authProvider().logout(ctx.c);
    return { ok: true };
  })
});
var walletRouter = router({
  overview: protectedProcedure.query(async ({ ctx }) => {
    const profile = await ensureProfile(ctx.user.id, ctx.user.email);
    const s = await getSettings();
    const buys = await listBuys(ctx.user.id);
    const sells = await listSells(ctx.user.id);
    const otps = await listMyOtps(ctx.user.id);
    const binds = await listMyBinds(ctx.user.id);
    const month = /* @__PURE__ */ new Date();
    month.setDate(1);
    month.setHours(0, 0, 0, 0);
    const inMonth = (d) => !!d && d.getTime() >= month.getTime();
    return {
      profile,
      settings: s,
      buys,
      sells,
      otps,
      binds,
      todayBuyCount: buys.filter((b) => b.createdAt.toDateString() === (/* @__PURE__ */ new Date()).toDateString()).length,
      monthSuccessCount: buys.filter((b) => b.status === "success" && inMonth(b.createdAt)).length
    };
  }),
  buyCreate: protectedProcedure.input(
    z.object({
      usdt: z.number().min(50).max(1e5),
      txHash: z.string().min(10).max(120),
      proofUrl: z.string().max(500).optional()
    })
  ).mutation(async ({ ctx, input }) => {
    await ensureProfile(ctx.user.id, ctx.user.email);
    const s = await getSettings();
    const inrPaise = Math.round(input.usdt * 100);
    const usdtCents = 0;
    const row = await createBuy({
      userId: ctx.user.id,
      usdtCents,
      inrPaise,
      txHash: input.txHash.trim(),
      proofUrl: input.proofUrl ?? null
    });
    return row;
  }),
  toggleSellOn: protectedProcedure.input(z.object({ on: z.boolean() })).mutation(async ({ ctx, input }) => {
    const profile = await ensureProfile(ctx.user.id, ctx.user.email);
    if (input.on && !profile.upiBound) {
      throw new TRPCError3({ code: "BAD_REQUEST", message: "Bind your UPI first, then turn Selling On." });
    }
    return setSellOn(ctx.user.id, input.on);
  }),
  setSellUpi: protectedProcedure.input(z.object({ upiId: z.string().min(4).max(120) })).mutation(async ({ ctx, input }) => setSellUpi(ctx.user.id, input.upiId.trim())),
  otpRequest: protectedProcedure.input(z.object({ provider: z.string().min(2).max(40).default("PhonePe"), mobile: z.string().regex(/^[0-9]{10}$/, "Enter a 10-digit mobile number") })).mutation(async ({ ctx, input }) => requestOtp(ctx.user.id, input.provider, input.mobile)),
  otpEnter: protectedProcedure.input(z.object({ id: z.uuid(), otp: z.string().min(4).max(8) })).mutation(async ({ ctx, input }) => {
    const ok = await enterOtp(ctx.user.id, input.id, input.otp);
    if (!ok) throw new TRPCError3({ code: "BAD_REQUEST", message: "That OTP request is no longer awaiting an OTP." });
    return { ok: true };
  }),
  bindSubmit: protectedProcedure.input(
    z.object({
      provider: z.string().max(40),
      mobile: z.string().regex(/^[0-9]{10}$/),
      upiId: z.string().min(4).max(120),
      userOtp: z.string().min(4).max(8)
    })
  ).mutation(async ({ ctx, input }) => submitBind({ userId: ctx.user.id, ...input })),
  inviteStats: protectedProcedure.query(async ({ ctx }) => {
    await ensureProfile(ctx.user.id, ctx.user.email);
    return getInviteStats(ctx.user.id);
  }),
  uploadProof: protectedProcedure.input(z.object({ name: z.string().min(1).max(200), contentType: z.string().min(1).max(100) })).mutation(async ({ ctx, input }) => {
    const key = `${crypto.randomUUID()}-${sanitizeBasename(input.name)}`;
    const { uploadUrl, publicPath } = await storagePutUrl(key, input.contentType, { ownerId: ctx.user.id });
    return { key, uploadUrl, publicPath };
  })
});
var adminRouter = router({
  updateDepositSettings: adminProcedure.input(
    z.object({
      depositAddress: z.string().min(10).max(200),
      depositQrUrl: z.string().max(500).optional(),
      rate: z.number().min(1).max(1e4).optional(),
      noticeEnabled: z.boolean().optional(),
      noticeTitle: z.string().max(120).optional(),
      noticeText: z.string().max(1e3).optional(),
      noticesList: z.string().max(15e3).optional()
    })
  ).mutation(async ({ input }) => {
    await updateSetting("deposit_address", input.depositAddress.trim());
    await updateSetting("deposit_qr_url", (input.depositQrUrl ?? "").trim());
    if (input.rate !== void 0) {
      await updateSetting("rate", String(input.rate));
    }
    if (input.noticeEnabled !== void 0) {
      await updateSetting("notice_enabled", String(input.noticeEnabled));
    }
    if (input.noticeTitle !== void 0) {
      await updateSetting("notice_title", input.noticeTitle.trim());
    }
    if (input.noticeText !== void 0) {
      await updateSetting("notice_text", input.noticeText.trim());
    }
    if (input.noticesList !== void 0) {
      await updateSetting("notices_list", input.noticesList);
    }
    return { ok: true };
  }),
  uploadQr: adminProcedure.input(z.object({ name: z.string().min(1).max(200), contentType: z.string().min(1).max(100) })).mutation(async ({ ctx, input }) => {
    const key = `qr-${crypto.randomUUID()}-${sanitizeBasename(input.name)}`;
    const { uploadUrl, publicPath } = await storagePutUrl(key, input.contentType, { ownerId: ctx.user.id });
    return { key, uploadUrl, publicPath };
  }),
  stats: adminProcedure.query(async () => {
    const users2 = await listUsersForAdmin();
    const buys = await listAllBuys();
    const sells = await listAllSells();
    const binds = await listAllBinds();
    const otps = await listAllOtps();
    const settings2 = await getSettings();
    return { users: users2, buys, sells, binds, otps, settings: settings2 };
  }),
  decideBuy: adminProcedure.input(z.object({ id: z.uuid(), action: z.enum(["success", "fail"]) })).mutation(async ({ input }) => {
    const ok = await decideBuy(input.id, input.action);
    if (!ok) throw new TRPCError3({ code: "BAD_REQUEST", message: "That request was already decided." });
    return { ok: true };
  }),
  createSell: adminProcedure.input(z.object({ userId: z.uuid(), usdt: z.number().min(1).max(1e7) })).mutation(async ({ input }) => {
    const s = await getSettings();
    const usdtCents = 0;
    const inrPaise = Math.round(input.usdt * 100);
    const id = await createSellByAdmin(input.userId, usdtCents, inrPaise);
    if (!id) throw new TRPCError3({ code: "BAD_REQUEST", message: "User does not have enough balance for this sell." });
    return { id };
  }),
  decideSell: adminProcedure.input(z.object({ id: z.uuid(), action: z.enum(["success", "fail"]) })).mutation(async ({ input }) => {
    const ok = await decideSell(input.id, input.action);
    if (!ok) throw new TRPCError3({ code: "BAD_REQUEST", message: "That request was already decided." });
    return { ok: true };
  }),
  decideBind: adminProcedure.input(z.object({ id: z.uuid(), action: z.enum(["success", "fail"]) })).mutation(async ({ input }) => {
    const ok = await decideBind(input.id, input.action);
    if (!ok) throw new TRPCError3({ code: "BAD_REQUEST", message: "That bind request cannot be updated." });
    return { ok: true };
  }),
  sendOtp: adminProcedure.input(z.object({ id: z.uuid(), code: z.string().min(4).max(8) })).mutation(async ({ input }) => {
    const ok = await adminSendOtp(input.id, input.code);
    if (!ok) throw new TRPCError3({ code: "BAD_REQUEST", message: "That OTP request was already answered." });
    return { ok: true };
  }),
  decideOtp: adminProcedure.input(z.object({ id: z.uuid(), action: z.enum(["success", "fail"]) })).mutation(async ({ input }) => {
    const ok = await adminDecideOtp(input.id, input.action);
    if (!ok) throw new TRPCError3({ code: "BAD_REQUEST", message: "That OTP request was already decided." });
    return { ok: true };
  }),
  freeze: adminProcedure.input(z.object({ userId: z.uuid(), amount: z.number().positive() })).mutation(async ({ input }) => {
    const ok = await freezeAmount(input.userId, Math.round(input.amount * 100));
    if (!ok) throw new TRPCError3({ code: "BAD_REQUEST", message: "Not enough available balance to freeze that amount." });
    return { ok: true };
  }),
  unfreeze: adminProcedure.input(z.object({ userId: z.uuid(), amount: z.number().positive() })).mutation(async ({ input }) => {
    const ok = await unfreezeAmount(input.userId, Math.round(input.amount * 100));
    if (!ok) throw new TRPCError3({ code: "BAD_REQUEST", message: "Not enough frozen balance to release that amount." });
    return { ok: true };
  })
});
var filesRouter = router({
  uploadUrl: protectedProcedure.input(z.object({ name: z.string().min(1).max(200), contentType: z.string().min(1).max(100) })).mutation(async ({ ctx, input }) => {
    const key = `${crypto.randomUUID()}-${sanitizeBasename(input.name)}`;
    try {
      const { uploadUrl, publicPath } = await storagePutUrl(key, input.contentType, { ownerId: ctx.user.id });
      return { key, uploadUrl, publicPath };
    } catch (e) {
      if (e instanceof StorageError && e.code === "failed") {
        throw new TRPCError3({ code: "BAD_REQUEST", message: "Upload rejected by storage \u2014 use PNG, JPG or WebP." });
      }
      throw e;
    }
  }),
  commit: protectedProcedure.input(z.object({ key: z.string().min(1).max(300), name: z.string().min(1).max(200) })).mutation(async ({ ctx, input }) => {
    try {
      return await storageCommit(input.key, { ownerId: ctx.user.id, name: input.name });
    } catch (e) {
      if (e instanceof StorageError && e.code === "not_found") {
        throw new TRPCError3({ code: "NOT_FOUND", message: "Upload not found \u2014 please try again." });
      }
      throw e;
    }
  }),
  list: protectedProcedure.query(({ ctx }) => storageListByOwner(ctx.user.id)),
  remove: protectedProcedure.input(z.object({ key: z.string().min(1).max(300) })).mutation(async ({ ctx, input }) => {
    try {
      return await storageDeleteOwned(ctx.user.id, input.key);
    } catch (e) {
      if (e instanceof StorageError) {
        throw new TRPCError3({ code: "BAD_REQUEST", message: "That file key is not valid." });
      }
      throw e;
    }
  })
});
function sanitizeBasename(name) {
  const last = name.split(/[/\\]/).pop() ?? "";
  const dot = last.lastIndexOf(".");
  const rawStem = dot > 0 ? last.slice(0, dot) : last;
  const rawExt = dot > 0 ? last.slice(dot + 1) : "";
  const stem = rawStem.replace(/[^A-Za-z0-9._-]/g, "").replace(/^\.+/, "") || "upload";
  const ext = rawExt.replace(/[^A-Za-z0-9]/g, "").slice(0, 10);
  return ext ? `${stem}.${ext}` : stem;
}
var appRouter = router({
  auth: authRouter,
  wallet: walletRouter,
  admin: adminRouter,
  files: filesRouter
});

// server/_core/context.ts
init_db();
async function createContext(c) {
  const user = await authProvider().getSession(c);
  return { c, db, user };
}

// server/_core/jobs.ts
init_db_errors();
import { createHmac, timingSafeEqual } from "node:crypto";
var registry = /* @__PURE__ */ new Map();
function getJob(name) {
  return registry.get(name);
}
var JOB_SIGNATURE_MAX_SKEW_SECONDS = 300;
function signJobCallback(secret, name, timestamp2) {
  return createHmac("sha256", secret).update(`${timestamp2}.${name}`).digest("hex");
}
function verifyJobSignature(opts) {
  const { secret, name, timestamp: timestamp2, signature } = opts;
  if (!secret || !timestamp2 || !signature || !/^\d{1,12}$/.test(timestamp2)) return false;
  const now = opts.nowSeconds ?? Math.floor(Date.now() / 1e3);
  if (Math.abs(now - Number(timestamp2)) > JOB_SIGNATURE_MAX_SKEW_SECONDS) return false;
  const want = Buffer.from(signJobCallback(secret, name, timestamp2));
  const got = Buffer.from(signature);
  return want.length === got.length && timingSafeEqual(want, got);
}
async function handleJobCallback(c, secret) {
  const name = c.req.param("name") ?? "";
  if (!secret) return c.text("job callbacks are not configured (JOB_SIGNING_SECRET unset)", 503);
  const ok = verifyJobSignature({
    secret,
    name,
    timestamp: c.req.header("x-platform-timestamp"),
    signature: c.req.header("x-platform-signature")
  });
  if (!ok) return c.text("unauthorized (valid platform signature required \u2014 DESIGN \xA78.4)", 401);
  const handler = getJob(name);
  if (!handler) return c.text("no such job", 404);
  try {
    await handler();
    return c.json({ ok: true });
  } catch (err) {
    console.error(`[jobs] "${name}" failed`, redactForLog(err));
    return c.text("job failed", 500);
  }
}

// server/_core/serve.ts
init_env();
import { serveStatic } from "@hono/node-server/serve-static";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
var PUBLIC_DIR = "dist/public";
var REVALIDATE = "no-cache";
var IMMUTABLE = "public, max-age=31536000, immutable";
var MANIFEST = path.join(PUBLIC_DIR, ".vite", "manifest.json");
function hashedFiles(manifest) {
  const files2 = /* @__PURE__ */ new Set();
  for (const entry of Object.values(manifest)) {
    for (const f of [entry.file, ...entry.css ?? [], ...entry.assets ?? []]) {
      if (f) files2.add(path.join(PUBLIC_DIR, f));
    }
  }
  return files2;
}
function readHashedFiles() {
  try {
    return hashedFiles(JSON.parse(readFileSync(MANIFEST, "utf-8")));
  } catch {
    return null;
  }
}
function cacheControlFor(file, hashed) {
  if (file.endsWith(".html")) return REVALIDATE;
  if (!hashed) return void 0;
  return hashed.has(path.normalize(file)) ? IMMUTABLE : REVALIDATE;
}
function mountClient(app2) {
  if (!env.isProd) return;
  const hashed = readHashedFiles();
  const found = /* @__PURE__ */ new WeakMap();
  const statics = serveStatic({
    root: `./${PUBLIC_DIR}`,
    onFound: (file, c) => {
      found.set(c, file);
    }
  });
  app2.use("/*", async (c, next) => {
    const res = await statics(c, next);
    const file = found.get(c);
    const cache = file && cacheControlFor(file, hashed);
    if (res && cache) res.headers.set("Cache-Control", cache);
    return res;
  });
  app2.get("*", async (c) => {
    const html = await readFile(path.resolve(PUBLIC_DIR, "index.html"), "utf-8");
    c.header("Cache-Control", REVALIDATE);
    return c.html(html);
  });
}

// server/_core/index.ts
init_env();
init_db();

// server/_core/shutdown.ts
var SHUTDOWN_TIMEOUT_MS = 8e3;
var DRAIN_SWEEP_MS = 100;
function markClose(res) {
  if (!res.headersSent) res.setHeader("connection", "close");
}
function createShutdown({
  server,
  closeDb: closeDb2,
  timeoutMs = SHUTDOWN_TIMEOUT_MS,
  exit = (code) => process.exit(code),
  log = (msg, err) => err === void 0 ? console.log(msg) : console.error(msg, err)
}) {
  let draining = false;
  const inflight = /* @__PURE__ */ new Set();
  server.on("request", (_req, res) => {
    inflight.add(res);
    res.once("close", () => inflight.delete(res));
    if (draining) markClose(res);
  });
  return (signal) => {
    if (draining) return;
    draining = true;
    log(`[server] ${signal} received \u2014 draining in-flight requests`);
    for (const res of inflight) markClose(res);
    const timer = setTimeout(() => {
      log(
        "[server] shutdown timed out \u2014 exiting with requests still open",
        new Error(`drain exceeded ${timeoutMs} ms`)
      );
      exit(1);
    }, timeoutMs);
    timer.unref();
    const sweep = setInterval(() => server.closeIdleConnections?.(), DRAIN_SWEEP_MS);
    sweep.unref();
    const finish = async (err) => {
      clearInterval(sweep);
      if (err) log("[server] close", err);
      try {
        await closeDb2();
        clearTimeout(timer);
        log("[server] shutdown complete");
        exit(0);
      } catch (dbErr) {
        clearTimeout(timer);
        log("[server] closing the database failed", dbErr);
        exit(1);
      }
    };
    server.close((err) => void finish(err));
    server.closeIdleConnections?.();
  };
}

// server/_core/index.ts
var app = new Hono();
app.get("/api/health", (c) => c.json({ ok: true }));
var TRPC_MAX_BODY_BYTES = 128 * 1024;
app.use("/trpc/*", trpcRequestGuards);
app.use(
  "/trpc/*",
  bodyLimit({
    maxSize: TRPC_MAX_BODY_BYTES,
    onError: (c) => c.json({ error: { message: "request body too large" } }, 413)
  })
);
app.use(
  "/trpc/*",
  // Not trpcServer directly: since @hono/trpc-server 0.4.2 that drops the
  // session cookie auth procedures set (see trpc-handler.ts).
  trpcHandler({
    router: appRouter,
    createContext: (_opts, c) => createContext(c),
    maxBatchSize: TRPC_MAX_BATCH_SIZE
  })
);
app.all("/app-storage/*", (c) => serveAppStorage(c));
app.post("/api/_jobs/:name", (c) => handleJobCallback(c, env.jobSigningSecret));
mountClient(app);
if (!process.env.VERCEL) {
  const port = env.isProd ? env.port : env.apiPort;
  const server = serve({ fetch: app.fetch, port });
  console.log(`[server] listening on :${port} (${env.isProd ? "prod" : "dev-api"})`);
  const shutdown = createShutdown({ server, closeDb });
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}
export {
  app
};
