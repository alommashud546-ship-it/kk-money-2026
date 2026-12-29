import { useEffect, useState } from "react";
import { Link } from "wouter";
import {
  ArrowUpRight,
  ArrowDownLeft,
  Headphones,
  Bell,
  Landmark,
  History,
  UserCheck,
  Zap,
  CheckCircle2,
  AlertCircle,
  Snowflake,
  Activity,
  Megaphone,
  X,
} from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { Shell, StatusPill } from "@/components/Shell";
import { inr, usdt, shortDate } from "@/lib/money";

export default function Home() {
  const { user } = useAuth();
  const overview = trpc.wallet.overview.useQuery();
  const data = overview.data;
  const p = data?.profile;
  const rate = data?.settings?.rate ?? 109;
  type NoticeItem = { id: string; title: string; text: string; active: boolean };
  const rawList = (data?.settings as any)?.noticesList || "";
  const parsedNotices: NoticeItem[] = (() => {
    if (rawList) {
      try {
        const arr = JSON.parse(rawList);
        if (Array.isArray(arr)) return arr.filter((n: any) => n && n.active && (n.title || n.text));
      } catch {}
    }
    const en = (data?.settings as any)?.noticeEnabled ?? false;
    const t = (data?.settings as any)?.noticeTitle || "VIP Announcement";
    const m = (data?.settings as any)?.noticeText || "";
    return en && m ? [{ id: "default", title: t, text: m, active: true }] : [];
  })();

  const [noticeIdx, setNoticeIdx] = useState(0);
  const [showNoticeModal, setShowNoticeModal] = useState(false);

  useEffect(() => {
    if (parsedNotices.length <= 1) return;
    const timer = setInterval(() => {
      setNoticeIdx((prev) => (prev + 1) % parsedNotices.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [parsedNotices.length]);

  useEffect(() => {
    if (parsedNotices.length === 0) return;
    const sig = parsedNotices.map((n) => n.title + ":" + n.text).join("|");
    const key = "kk_notices_seen_" + btoa(encodeURIComponent(sig)).slice(0, 28);
    if (!sessionStorage.getItem(key)) {
      setShowNoticeModal(true);
      sessionStorage.setItem(key, "1");
    }
  }, [parsedNotices.length, rawList]);

  const currentNotice = parsedNotices[noticeIdx % Math.max(1, parsedNotices.length)];
  const upis = (data as { upis?: { upiId?: string; isDefault?: boolean }[] } | undefined)?.upis ?? [];
  const activeUpi = upis.find((u) => u.isDefault) || upis[0];

  const last = [...(data?.buys ?? []), ...(data?.sells ?? [])]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4);

  if (overview.isLoading) {
    return (
      <Shell hideNav>
        <div className="space-y-3 p-4">
          <div className="h-12 animate-pulse rounded-2xl bg-card" />
          <div className="h-44 animate-pulse rounded-3xl bg-card" />
          <div className="h-16 animate-pulse rounded-2xl bg-card" />
          <div className="h-24 animate-pulse rounded-2xl bg-card" />
        </div>
      </Shell>
    );
  }

  if (overview.isError) {
    return (
      <Shell hideNav>
        <div className="p-6 text-center">
          <p className="text-[15px] font-bold text-amber-50">Could not load your wallet</p>
          <p className="mt-1 text-[13px] text-zinc-400">{overview.error.message}</p>
          <button
            onClick={() => overview.refetch()}
            className="mt-4 rounded-xl bg-[#f3ba2f] px-5 py-2.5 text-[13px] font-bold text-black"
          >
            Try again
          </button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-4 px-4 pt-3">
        {/* Top Header */}
        <header className="flex items-center justify-between">
          <Link to="/my" className="relative flex items-center gap-2">
            <div className="brand-gradient grid h-9 w-9 place-items-center rounded-full text-[14px] font-black text-black ring-2 ring-amber-400/40">
              {(user?.name || user?.email || "K").charAt(0).toUpperCase()}
            </div>
            <span className="absolute -bottom-1 left-0.5 rounded-full bg-[#f3ba2f] px-1.5 py-[1px] text-[8px] font-black tracking-wider text-black">
              VIP
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="inline-block h-3.5 w-3.5 rotate-45 rounded-[3px] bg-gradient-to-tr from-amber-500 to-yellow-300 shadow-[0_0_12px_rgba(243,186,47,0.7)]" />
            <span className="text-[17px] font-black tracking-wider text-amber-50">KK MONEY</span>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="https://t.me"
              target="_blank"
              rel="noreferrer"
              aria-label="Customer Support"
              className="grid h-9 w-9 place-items-center rounded-full border border-amber-500/25 bg-card text-[#f3ba2f] transition hover:bg-amber-500/15"
            >
              <Headphones className="h-4 w-4" />
            </a>
            <Link
              to="/orders"
              aria-label="Notifications"
              className="grid h-9 w-9 place-items-center rounded-full border border-amber-500/20 bg-card text-zinc-300 transition hover:text-amber-300"
            >
              <Bell className="h-4 w-4" />
            </Link>
          </div>
        </header>

        {/* VIP Notice Banner */}
        {currentNotice && (
          <button
            type="button"
            onClick={() => setShowNoticeModal(true)}
            className="gold-card flex w-full items-center gap-3 rounded-2xl border border-amber-500/35 px-3.5 py-2.5 text-left transition active:scale-[0.99]"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-[#f3ba2f]">
              <Megaphone className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate text-[11px] font-extrabold text-[#f3ba2f]">{currentNotice.title}</p>
                {parsedNotices.length > 1 && (
                  <span className="rounded bg-amber-500/15 px-1.5 py-[1px] text-[9px] font-bold text-amber-300">
                    {(noticeIdx % parsedNotices.length) + 1}/{parsedNotices.length}
                  </span>
                )}
              </div>
              <p className="truncate text-[12px] text-amber-50/90">{currentNotice.text}</p>
            </div>
            <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-[#f3ba2f]">
              All ({parsedNotices.length})
            </span>
          </button>
        )}

        {/* Total INR Balance Card */}
        <section className="gold-card relative overflow-hidden rounded-3xl p-5">
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-amber-400/10 blur-2xl" />
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold tracking-wide text-zinc-400">Total INR Balance</p>
            <span className="num text-[11px] font-semibold text-zinc-500">UID: {p?.uid ?? "—"}</span>
          </div>

          <div className="mt-1.5 flex items-baseline gap-2">
            <p className="num text-[34px] font-black tracking-tight text-white">
              {inr(p?.balanceCents ?? 0)}
            </p>
            <span className="text-[13px] font-bold text-amber-300/90">INR</span>
          </div>

          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-400">
            <span>⇄ 1 USDT = ₹{Number(rate).toFixed(2)} INR</span>
            <span className="text-emerald-300">(+0.42%)</span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-black/35 px-3 py-2.5">
              <div className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Snowflake className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-zinc-300">Frozen</p>
                <p className="num text-[12px] font-bold text-emerald-400">{inr(p?.frozenCents ?? 0)}</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-black/35 px-3 py-2.5">
              <div className="grid h-8 w-8 place-items-center rounded-xl bg-amber-500/15 text-[#f3ba2f]">
                <Zap className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-zinc-300">Sell Status</p>
                <p className={`text-[12px] font-bold ${p?.sellOn ? "text-emerald-400" : "text-amber-400"}`}>
                  {p?.sellOn ? "Active (ON)" : "Paused (OFF)"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Primary Buy / Sell Action Buttons */}
        <section className="grid grid-cols-2 gap-3">
          <Link
            to="/buy"
            className="emerald-btn flex flex-col items-center justify-center gap-1 rounded-2xl py-3.5 text-white transition active:scale-[0.98]"
          >
            <ArrowUpRight className="h-5 w-5 text-emerald-200" strokeWidth={2.5} />
            <span className="text-[15px] font-extrabold tracking-wide">Buy USDT</span>
          </Link>

          <Link
            to="/sell"
            className="gold-btn flex flex-col items-center justify-center gap-1 rounded-2xl py-3.5 text-amber-50 transition active:scale-[0.98]"
          >
            <ArrowDownLeft className="h-5 w-5 text-[#f3ba2f]" strokeWidth={2.5} />
            <span className="text-[15px] font-extrabold tracking-wide">Sell USDT</span>
          </Link>
        </section>

        {/* 4 Quick Actions */}
        <section className="grid grid-cols-4 gap-2.5 pt-1">
          <Link to="/buy" className="flex flex-col items-center gap-1.5 text-center">
            <span className="card-soft grid h-12 w-12 place-items-center text-[#f3ba2f] transition hover:border-amber-400/50">
              <Zap className="h-5 w-5" />
            </span>
            <span className="text-[11px] font-semibold leading-tight text-zinc-300">UPI Fast Deposit</span>
          </Link>

          <Link to="/sell#upi" className="flex flex-col items-center gap-1.5 text-center">
            <span className="card-soft grid h-12 w-12 place-items-center text-[#f3ba2f] transition hover:border-amber-400/50">
              <Landmark className="h-5 w-5" />
            </span>
            <span className="text-[11px] font-semibold leading-tight text-zinc-300">Bank / +UPI</span>
          </Link>

          <Link to="/orders" className="flex flex-col items-center gap-1.5 text-center">
            <span className="card-soft grid h-12 w-12 place-items-center text-[#f3ba2f] transition hover:border-amber-400/50">
              <History className="h-5 w-5" />
            </span>
            <span className="text-[11px] font-semibold leading-tight text-zinc-300">Order History</span>
          </Link>

          <Link to="/my" className="flex flex-col items-center gap-1.5 text-center">
            <span className="card-soft grid h-12 w-12 place-items-center text-[#f3ba2f] transition hover:border-amber-400/50">
              <UserCheck className="h-5 w-5" />
            </span>
            <span className="text-[11px] font-semibold leading-tight text-zinc-300">My Profile</span>
          </Link>
        </section>

        {/* UPI Bind Status Card */}
        <section className="card-soft p-4">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-bold text-amber-50">UPI Bind Status</p>
            <Link to="/sell#upi" className="text-[12px] font-semibold text-[#f3ba2f] hover:underline">
              Manage / Change
            </Link>
          </div>

          {activeUpi?.upiId ? (
            <div className="mt-2 space-y-1">
              <div className="flex items-center gap-1.5 text-[12px] font-bold text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <span>UPI Linked (Active)</span>
              </div>
              <p className="num text-[13px] font-medium text-zinc-300">{activeUpi.upiId}</p>
            </div>
          ) : (
            <div className="mt-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-amber-400">
                <AlertCircle className="h-4 w-4" />
                <span>No UPI linked yet</span>
              </div>
              <Link to="/sell#upi" className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-[#f3ba2f]">
                + Bind UPI
              </Link>
            </div>
          )}
        </section>

        {/* Live USDT Price Card */}
        <section className="card-soft flex items-center justify-between p-4">
          <div>
            <p className="text-[12px] font-medium text-zinc-400">Live USDT Price</p>
            <p className="num mt-0.5 text-[24px] font-black text-white">₹{Number(rate).toFixed(2)}</p>
            <p className="mt-0.5 text-[10px] font-medium text-zinc-500">Min buy 50 USDT · BEP20 / BNB Chain</p>
          </div>

          <svg viewBox="0 0 120 44" className="h-11 w-28 overflow-visible">
            <g strokeWidth="2.5" strokeLinecap="round">
              <line x1="8" y1="34" x2="8" y2="26" stroke="#10b981" />
              <line x1="18" y1="36" x2="18" y2="28" stroke="#ef4444" />
              <line x1="28" y1="30" x2="28" y2="20" stroke="#10b981" />
              <line x1="38" y1="26" x2="38" y2="17" stroke="#10b981" />
              <line x1="48" y1="28" x2="48" y2="21" stroke="#ef4444" />
              <line x1="58" y1="23" x2="58" y2="14" stroke="#10b981" />
              <line x1="68" y1="20" x2="68" y2="11" stroke="#10b981" />
              <line x1="78" y1="22" x2="78" y2="15" stroke="#ef4444" />
              <line x1="88" y1="17" x2="88" y2="8" stroke="#10b981" />
              <line x1="98" y1="14" x2="98" y2="6" stroke="#10b981" />
              <line x1="108" y1="12" x2="108" y2="4" stroke="#f3ba2f" />
            </g>
          </svg>
        </section>

        {/* Recent Activity */}
        <section className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-extrabold text-amber-50">Recent Activity</h2>
            <Link to="/orders" className="text-[12px] font-semibold text-[#f3ba2f]">
              See all
            </Link>
          </div>

          {last.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-amber-500/25 bg-card/60 px-5 py-6 text-center">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-amber-500/15 text-[#f3ba2f]">
                <Activity className="h-4 w-4" />
              </div>
              <p className="text-[13px] font-bold text-amber-50">No orders yet</p>
              <p className="text-[11px] text-zinc-400">Your USDT buy and sell requests will appear here.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {last.map((o) => (
                <div key={o.id} className="card-soft flex items-center justify-between px-4 py-3">
                  <div>
                    <p className="text-[13px] font-bold text-amber-50">
                      {"txHash" in o ? "Buy" : "Sell"} · {usdt(o.usdtCents)} USDT
                    </p>
                    <p className="text-[11px] text-zinc-400">{shortDate(o.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className={`num text-[13px] font-extrabold ${"txHash" in o ? "text-emerald-400" : "text-[#f3ba2f]"}`}>
                      {inr(o.inrPaise)}
                    </p>
                    <StatusPill status={o.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* VIP Announcement Popup */}
      {showNoticeModal && parsedNotices.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-5 backdrop-blur-sm">
          <div className="gold-card relative w-full max-w-[380px] rounded-3xl border border-amber-500/40 p-5 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowNoticeModal(false)}
              aria-label="Close notice"
              className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full bg-white/5 text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-amber-500/15 text-[#f3ba2f]">
              <Megaphone className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-center text-[17px] font-black text-amber-50">
              VIP Announcements ({parsedNotices.length})
            </h3>
            <div className="mt-3 max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {parsedNotices.map((n, i) => (
                <div key={n.id || i} className="rounded-2xl border border-amber-500/20 bg-black/55 p-3">
                  <p className="text-[12px] font-extrabold text-[#f3ba2f]">{n.title}</p>
                  <p className="mt-1 whitespace-pre-line text-[12px] leading-relaxed text-zinc-200">{n.text}</p>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowNoticeModal(false)}
              className="brand-gradient brand-glow mt-4 h-11 w-full rounded-xl text-[14px] font-extrabold text-black"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Floating Customer Support Pill */}
      <a
        href="https://t.me"
        target="_blank"
        rel="noreferrer"
        className="fixed bottom-24 right-[max(16px,calc((100vw-440px)/2+16px))] z-30 flex items-center gap-2 rounded-full border border-amber-400/45 bg-[#14171f]/95 px-3.5 py-2.5 text-[12px] font-bold text-[#f3ba2f] shadow-[0_10px_25px_rgba(0,0,0,0.8)] backdrop-blur-md transition hover:scale-105"
      >
        <Headphones className="h-4 w-4" />
        <span>Support</span>
      </a>
    </Shell>
  );
}
