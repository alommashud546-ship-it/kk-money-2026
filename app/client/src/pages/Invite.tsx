import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { Shell } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { inr } from "@/lib/money";
import { Check, Copy, Gift, Share2, Users } from "lucide-react";

export default function Invite() {
  const stats = trpc.wallet.inviteStats.useQuery();
  const [copied, setCopied] = useState<"link" | "code" | null>(null);

  const uid = stats.data?.uid || "";
  const inviteLink = uid ? `${window.location.origin}/login?ref=${uid}` : "";

  async function copyText(text: string, type: "link" | "code") {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  }

  async function shareInvite() {
    if (!inviteLink) return;
    const text = `Join KK MONEY VIP & earn on every USDT trade! Use my invite code ${uid}: ${inviteLink}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "KK MONEY Invite", text, url: inviteLink });
        return;
      } catch {}
    }
    copyText(text, "link");
  }

  const totalMembers =
    (stats.data?.groupACount ?? 0) +
    (stats.data?.groupBCount ?? 0) +
    (stats.data?.groupCCount ?? 0);

  return (
    <Shell title="Invite & Earn">
      <div className="space-y-4 px-4 pb-24 pt-2">
        <section className="gold-card relative overflow-hidden rounded-3xl p-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-[#f3ba2f]">
              <Gift className="h-3.5 w-3.5" /> Multi-Level Team Reward
            </span>
            <h2 className="mt-2.5 text-[20px] font-black tracking-tight text-amber-50">
              Invite Friends, Earn Forever
            </h2>
            <p className="mt-1 text-[12px] text-zinc-400">
              Earn automatic commission on every trade across your team network.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-amber-500/25 bg-black/50 p-2.5 text-center">
              <p className="text-[10px] font-semibold text-zinc-400">Group A</p>
              <p className="num mt-0.5 text-[18px] font-black text-[#f3ba2f]">0.2%</p>
              <p className="text-[10px] text-zinc-500">Direct</p>
            </div>
            <div className="rounded-2xl border border-amber-500/25 bg-black/50 p-2.5 text-center">
              <p className="text-[10px] font-semibold text-zinc-400">Group B</p>
              <p className="num mt-0.5 text-[18px] font-black text-emerald-400">0.1%</p>
              <p className="text-[10px] text-zinc-500">Level 2</p>
            </div>
            <div className="rounded-2xl border border-amber-500/25 bg-black/50 p-2.5 text-center">
              <p className="text-[10px] font-semibold text-zinc-400">Group C–J</p>
              <p className="num mt-0.5 text-[18px] font-black text-sky-400">0.08%</p>
              <p className="text-[10px] text-zinc-500">Level 3+</p>
            </div>
          </div>
        </section>

        <section className="gold-card space-y-3 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-zinc-400">Your Invite Code</span>
            <button
              type="button"
              onClick={() => copyText(uid, "code")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-2.5 py-1 text-[12px] font-bold text-[#f3ba2f]"
            >
              <span className="num">{uid || "..."}</span>
              {copied === "code" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </div>

          <div className="rounded-xl border border-amber-500/20 bg-black/50 px-3 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Referral Link</p>
            <p className="mt-0.5 truncate text-[12px] text-amber-100">{inviteLink || "Loading..."}</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-xl border-amber-500/30 font-bold text-amber-100"
              onClick={() => copyText(inviteLink, "link")}
            >
              {copied === "link" ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              {copied === "link" ? "Copied!" : "Copy Link"}
            </Button>
            <Button
              type="button"
              className="brand-gradient brand-glow h-11 rounded-xl font-extrabold text-black"
              onClick={shareInvite}
            >
              <Share2 className="h-4 w-4" /> Share Now
            </Button>
          </div>
        </section>

        <section className="gold-card rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-zinc-400">Total Commission Earned</span>
            <span className="num text-[18px] font-black text-emerald-400">
              {inr(stats.data?.commissionCents ?? 0)}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-amber-500/10 pt-3 text-center">
            <div>
              <p className="text-[11px] text-zinc-400">Group A</p>
              <p className="num mt-0.5 text-[15px] font-black text-amber-50">{stats.data?.groupACount ?? 0}</p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-400">Group B</p>
              <p className="num mt-0.5 text-[15px] font-black text-amber-50">{stats.data?.groupBCount ?? 0}</p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-400">Group C+</p>
              <p className="num mt-0.5 text-[15px] font-black text-amber-50">{stats.data?.groupCCount ?? 0}</p>
            </div>
          </div>
        </section>

        <section className="gold-card rounded-2xl p-4">
          <div className="flex items-center justify-between pb-3">
            <h3 className="flex items-center gap-2 text-[14px] font-bold text-amber-50">
              <Users className="h-4 w-4 text-[#f3ba2f]" /> My Team Members
            </h3>
            <span className="text-[11px] text-zinc-400">{totalMembers} Total</span>
          </div>

          {!stats.data?.members?.length ? (
            <p className="py-6 text-center text-[12px] text-zinc-500">
              No team members yet. Share your link to start earning!
            </p>
          ) : (
            <div className="divide-y divide-amber-500/10">
              {stats.data.members.map((m) => (
                <div key={m.uid} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-[13px] font-bold text-amber-50">{m.email}</p>
                    <p className="num text-[11px] text-zinc-400">UID: {m.uid}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    m.level.startsWith("Group A")
                      ? "bg-amber-500/15 text-[#f3ba2f]"
                      : m.level.startsWith("Group B")
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-sky-500/15 text-sky-400"
                  }`}>
                    {m.level}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </Shell>
  );
}
