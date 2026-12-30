// ── AGENT-OWNED: tRPC API surface for KK MONEY ──
import crypto from "node:crypto";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure, adminProcedure } from "./_core/trpc";
import { authProvider, registerLocalUser, AuthError, EmailTakenError } from "./_core/auth";
import { storageCommit, storageDeleteOwned, storageListByOwner, storagePutUrl, StorageError } from "./_core/storage";
import { openSessionForEmail } from "./session";
import { sendEmail } from "./_core/email";
import * as q from "./db";


function signOtpToken(email: string, otp: string, expiresAt: number): string {
  const secret = process.env.JWT_SECRET || process.env.SMTP_PASS || "kk-money-otp-secret";
  const payload = `${email.toLowerCase()}:${otp}:${expiresAt}`;
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return `${expiresAt}.${sig}`;
}

function verifyOtpToken(email: string, otp: string, token: string): boolean {
  const [expStr, sig] = token.split(".");
  const expiresAt = Number(expStr);
  if (!expiresAt || !sig || Date.now() > expiresAt) return false;
  const expected = signOtpToken(email, otp, expiresAt);
  return expected === token;
}

const authRouter = router({
  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user) return null;
    const profile = await q.ensureProfile(ctx.user.id, ctx.user.email);
    await q.ensureAdmin(ctx.user.id, ctx.user.email);
    return { ...ctx.user, uid: profile.uid, emailVerified: profile.emailVerified };
  }),

  signup: publicProcedure
    .input(
      z.object({
        email: z.email().max(254),
        password: z.string().min(8).max(128),
        name: z.string().max(80).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const user = await registerLocalUser(input.email, input.password, input.name);
        await q.ensureProfile(user.id, user.email);
        await q.applyReferralCode(user.id, input.referralCode);
        await q.ensureAdmin(user.id, user.email);
        await q.markEmailVerified(user.id);
        const session = await openSessionForEmail(ctx.c, user.email);
        await q.ensureAdmin(session.id, session.email);
        return { ...session, emailSent: false };
      } catch (e: unknown) {
        if (e instanceof EmailTakenError) throw new TRPCError({ code: "CONFLICT", message: e.message });
        throw e;
      }
    }),

  /** One combined form: log in if the account exists, otherwise register it. */
  enter: publicProcedure
    .input(
      z.object({
        email: z.email().max(254),
        password: z.string().min(8).max(128),
        name: z.string().max(80).optional(),
        referralCode: z.string().max(30).optional(),
        otp: z.string().length(6).optional(),
        otpToken: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const email = input.email.toLowerCase();
      const exists = await q.accountExists(email);
      if (exists) {
        try {
          const session = await authProvider().login(ctx.c, email, input.password);
          await q.ensureProfile(session.id, session.email);
          await q.ensureAdmin(session.id, session.email);
          return { ...session, created: false, needsOtp: false as const };
        } catch (e) {
          if (e instanceof AuthError) throw new TRPCError({ code: "UNAUTHORIZED", message: e.message });
          throw e;
        }
      }

      // New account: send OTP if not yet provided
      if (!input.otp || !input.otpToken) {
        const otp = String(Math.floor(100000 + Math.random() * 900000));
        const expiresAt = Date.now() + 10 * 60 * 1000;
        const otpToken = signOtpToken(email, otp, expiresAt);
        await sendEmail({
          to: email,
          subject: "KK MONEY - Your Verification Code",
          html: `<div style="font-family:sans-serif;max-width:420px;margin:auto;padding:20px;border:1px solid #eee;border-radius:12px;">
            <h2 style="color:#d97706;margin-bottom:8px;">KK MONEY Verification</h2>
            <p style="color:#333;font-size:14px;">Use the 6-digit OTP below to complete your registration:</p>
            <div style="font-size:28px;font-weight:bold;letter-spacing:6px;background:#fef3c7;color:#92400e;padding:12px;text-align:center;border-radius:8px;margin:16px 0;">${otp}</div>
            <p style="color:#666;font-size:12px;">This code expires in 10 minutes. Do not share it with anyone.</p>
          </div>`,
        });
        return { needsOtp: true as const, otpToken, created: false };
      }

      // Verify OTP
      if (!verifyOtpToken(email, input.otp.trim(), input.otpToken)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid or expired OTP. Please try again." });
      }

      try {
        const user = await registerLocalUser(email, input.password, input.name);
        await q.ensureProfile(user.id, user.email);
        if (input.referralCode) {
          await q.applyReferralCode(user.id, input.referralCode);
        }
        await q.ensureAdmin(user.id, user.email);
        await q.markEmailVerified(user.id);
        const session = await openSessionForEmail(ctx.c, user.email);
        await q.ensureAdmin(session.id, session.email);
        return { ...session, created: true, needsOtp: false as const };
      } catch (e: unknown) {
        if (e instanceof EmailTakenError) throw new TRPCError({ code: "CONFLICT", message: e.message });
        throw e;
      }
    }),

  login: publicProcedure
    .input(z.object({ email: z.email().max(254), password: z.string().max(128) }))
    .mutation(async ({ ctx, input }) => {
      try {
        const session = await authProvider().login(ctx.c, input.email, input.password);
        await q.ensureProfile(session.id, session.email);
        await q.ensureAdmin(session.id, session.email);
        return session;
      } catch (e) {
        if (e instanceof AuthError) throw new TRPCError({ code: "UNAUTHORIZED", message: e.message });
        throw e;
      }
    }),

  logout: publicProcedure.mutation(async ({ ctx }) => {
    await authProvider().logout(ctx.c);
    return { ok: true };
  }),
});

// ── User wallet ──
const walletRouter = router({
  overview: protectedProcedure.query(async ({ ctx }) => {
    const profile = await q.ensureProfile(ctx.user.id, ctx.user.email);
    const s = await q.getSettings();
    const buys = await q.listBuys(ctx.user.id);
    const sells = await q.listSells(ctx.user.id);
    const otps = await q.listMyOtps(ctx.user.id);
    const binds = await q.listMyBinds(ctx.user.id);
    const month = new Date();
    month.setDate(1);
    month.setHours(0, 0, 0, 0);
    const inMonth = (d: Date | null) => !!d && d.getTime() >= month.getTime();
    return {
      profile,
      settings: s,
      buys,
      sells,
      otps,
      binds,
      todayBuyCount: buys.filter((b) => b.createdAt.toDateString() === new Date().toDateString()).length,
      monthSuccessCount: buys.filter((b) => b.status === "success" && inMonth(b.createdAt)).length,
    };
  }),

  buyCreate: protectedProcedure
    .input(
      z.object({
        usdt: z.number().min(50).max(100000),
        txHash: z.string().min(10).max(120),
        proofUrl: z.string().max(500).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await q.ensureProfile(ctx.user.id, ctx.user.email);
      const s = await q.getSettings();
      const inrPaise = Math.round(input.usdt * 100);
      const usdtCents = 0;
      const row = await q.createBuy({
        userId: ctx.user.id,
        usdtCents,
        inrPaise,
        txHash: input.txHash.trim(),
        proofUrl: input.proofUrl ?? null,
      });
      return row;
    }),

  toggleSellOn: protectedProcedure
    .input(z.object({ on: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const profile = await q.ensureProfile(ctx.user.id, ctx.user.email);
      if (input.on && !profile.upiBound) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Bind your UPI first, then turn Selling On." });
      }
      return q.setSellOn(ctx.user.id, input.on);
    }),

  setSellUpi: protectedProcedure
    .input(z.object({ upiId: z.string().min(4).max(120) }))
    .mutation(async ({ ctx, input }) => q.setSellUpi(ctx.user.id, input.upiId.trim())),

  otpRequest: protectedProcedure
    .input(z.object({ provider: z.string().min(2).max(40).default("PhonePe"), mobile: z.string().regex(/^[0-9]{10}$/, "Enter a 10-digit mobile number") }))
    .mutation(async ({ ctx, input }) => q.requestOtp(ctx.user.id, input.provider, input.mobile)),

  otpEnter: protectedProcedure
    .input(z.object({ id: z.uuid(), otp: z.string().min(4).max(8) }))
    .mutation(async ({ ctx, input }) => {
      const ok = await q.enterOtp(ctx.user.id, input.id, input.otp);
      if (!ok) throw new TRPCError({ code: "BAD_REQUEST", message: "That OTP request is no longer awaiting an OTP." });
      return { ok: true };
    }),

  bindSubmit: protectedProcedure
    .input(
      z.object({
        provider: z.string().max(40),
        mobile: z.string().regex(/^[0-9]{10}$/),
        upiId: z.string().min(4).max(120),
        userOtp: z.string().min(4).max(8),
      }),
    )
    .mutation(async ({ ctx, input }) => q.submitBind({ userId: ctx.user.id, ...input })),

  inviteStats: protectedProcedure.query(async ({ ctx }) => {
    await q.ensureProfile(ctx.user.id, ctx.user.email);
    return q.getInviteStats(ctx.user.id);
  }),

  uploadProof: protectedProcedure
    .input(z.object({ name: z.string().min(1).max(200), contentType: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) => {
      const key = `${crypto.randomUUID()}-${sanitizeBasename(input.name)}`;
      const { uploadUrl, publicPath } = await storagePutUrl(key, input.contentType, { ownerId: ctx.user.id });
      return { key, uploadUrl, publicPath };
    }),
});

// ── Admin ──
const adminRouter = router({
  updateDepositSettings: adminProcedure
    .input(
      z.object({
        depositAddress: z.string().min(10).max(200),
        depositQrUrl: z.string().max(500).optional(),
        rate: z.number().min(1).max(10000).optional(),
        noticeEnabled: z.boolean().optional(),
        noticeTitle: z.string().max(120).optional(),
        noticeText: z.string().max(1000).optional(),
        noticesList: z.string().max(15000).optional(),
      })
    )
    .mutation(async ({ input }) => {
      await q.updateSetting("deposit_address", input.depositAddress.trim());
      await q.updateSetting("deposit_qr_url", (input.depositQrUrl ?? "").trim());
      if (input.rate !== undefined) {
        await q.updateSetting("rate", String(input.rate));
      }
      if (input.noticeEnabled !== undefined) {
        await q.updateSetting("notice_enabled", String(input.noticeEnabled));
      }
      if (input.noticeTitle !== undefined) {
        await q.updateSetting("notice_title", input.noticeTitle.trim());
      }
      if (input.noticeText !== undefined) {
        await q.updateSetting("notice_text", input.noticeText.trim());
      }
      if (input.noticesList !== undefined) {
        await q.updateSetting("notices_list", input.noticesList);
      }
      return { ok: true };
    }),
  uploadQr: adminProcedure
    .input(z.object({ name: z.string().min(1).max(200), contentType: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) => {
      const key = `qr-${crypto.randomUUID()}-${sanitizeBasename(input.name)}`;
      const { uploadUrl, publicPath } = await storagePutUrl(key, input.contentType, { ownerId: ctx.user.id });
      return { key, uploadUrl, publicPath };
    }),
  stats: adminProcedure.query(async () => {
    const users = await q.listUsersForAdmin();
    const buys = await q.listAllBuys();
    const sells = await q.listAllSells();
    const binds = await q.listAllBinds();
    const otps = await q.listAllOtps();
    const settings = await q.getSettings();
    return { users, buys, sells, binds, otps, settings };
  }),

  decideBuy: adminProcedure
    .input(z.object({ id: z.uuid(), action: z.enum(["success", "fail"]) }))
    .mutation(async ({ input }) => {
      const ok = await q.decideBuy(input.id, input.action);
      if (!ok) throw new TRPCError({ code: "BAD_REQUEST", message: "That request was already decided." });
      return { ok: true };
    }),

  createSell: adminProcedure
    .input(z.object({ userId: z.uuid(), usdt: z.number().min(1).max(10000000) }))
    .mutation(async ({ input }) => {
      const s = await q.getSettings();
      const usdtCents = 0;
      const inrPaise = Math.round(input.usdt * 100);
      const id = await q.createSellByAdmin(input.userId, usdtCents, inrPaise);
      if (!id) throw new TRPCError({ code: "BAD_REQUEST", message: "User does not have enough balance for this sell." });
      return { id };
    }),

  decideSell: adminProcedure
    .input(z.object({ id: z.uuid(), action: z.enum(["success", "fail"]) }))
    .mutation(async ({ input }) => {
      const ok = await q.decideSell(input.id, input.action);
      if (!ok) throw new TRPCError({ code: "BAD_REQUEST", message: "That request was already decided." });
      return { ok: true };
    }),

  decideBind: adminProcedure
    .input(z.object({ id: z.uuid(), action: z.enum(["success", "fail"]) }))
    .mutation(async ({ input }) => {
      const ok = await q.decideBind(input.id, input.action);
      if (!ok) throw new TRPCError({ code: "BAD_REQUEST", message: "That bind request cannot be updated." });
      return { ok: true };
    }),

  sendOtp: adminProcedure
    .input(z.object({ id: z.uuid(), code: z.string().min(4).max(8) }))
    .mutation(async ({ input }) => {
      const ok = await q.adminSendOtp(input.id, input.code);
      if (!ok) throw new TRPCError({ code: "BAD_REQUEST", message: "That OTP request was already answered." });
      return { ok: true };
    }),

  decideOtp: adminProcedure
    .input(z.object({ id: z.uuid(), action: z.enum(["success", "fail"]) }))
    .mutation(async ({ input }) => {
      const ok = await q.adminDecideOtp(input.id, input.action);
      if (!ok) throw new TRPCError({ code: "BAD_REQUEST", message: "That OTP request was already decided." });
      return { ok: true };
    }),

  freeze: adminProcedure
    .input(z.object({ userId: z.uuid(), amount: z.number().positive() }))
    .mutation(async ({ input }) => {
      const ok = await q.freezeAmount(input.userId, Math.round(input.amount * 100));
      if (!ok) throw new TRPCError({ code: "BAD_REQUEST", message: "Not enough available balance to freeze that amount." });
      return { ok: true };
    }),

  unfreeze: adminProcedure
    .input(z.object({ userId: z.uuid(), amount: z.number().positive() }))
    .mutation(async ({ input }) => {
      const ok = await q.unfreezeAmount(input.userId, Math.round(input.amount * 100));
      if (!ok) throw new TRPCError({ code: "BAD_REQUEST", message: "Not enough frozen balance to release that amount." });
      return { ok: true };
    }),
});

const filesRouter = router({
  uploadUrl: protectedProcedure
    .input(z.object({ name: z.string().min(1).max(200), contentType: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) => {
      const key = `${crypto.randomUUID()}-${sanitizeBasename(input.name)}`;
      try {
        const { uploadUrl, publicPath } = await storagePutUrl(key, input.contentType, { ownerId: ctx.user.id });
        return { key, uploadUrl, publicPath };
      } catch (e) {
        if (e instanceof StorageError && e.code === "failed") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Upload rejected by storage — use PNG, JPG or WebP." });
        }
        throw e;
      }
    }),
  commit: protectedProcedure
    .input(z.object({ key: z.string().min(1).max(300), name: z.string().min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await storageCommit(input.key, { ownerId: ctx.user.id, name: input.name });
      } catch (e) {
        if (e instanceof StorageError && e.code === "not_found") {
          throw new TRPCError({ code: "NOT_FOUND", message: "Upload not found — please try again." });
        }
        throw e;
      }
    }),
  list: protectedProcedure.query(({ ctx }) => storageListByOwner(ctx.user.id)),
  remove: protectedProcedure
    .input(z.object({ key: z.string().min(1).max(300) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await storageDeleteOwned(ctx.user.id, input.key);
      } catch (e) {
        if (e instanceof StorageError) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "That file key is not valid." });
        }
        throw e;
      }
    }),
});

export function sanitizeBasename(name: string): string {
  const last = name.split(/[/\\]/).pop() ?? "";
  const dot = last.lastIndexOf(".");
  const rawStem = dot > 0 ? last.slice(0, dot) : last;
  const rawExt = dot > 0 ? last.slice(dot + 1) : "";
  const stem = rawStem.replace(/[^A-Za-z0-9._-]/g, "").replace(/^\.+/, "") || "upload";
  const ext = rawExt.replace(/[^A-Za-z0-9]/g, "").slice(0, 10);
  return ext ? `${stem}.${ext}` : stem;
}

export const appRouter = router({
  auth: authRouter,
  wallet: walletRouter,
  admin: adminRouter,
  files: filesRouter,
});
export type AppRouter = typeof appRouter;
