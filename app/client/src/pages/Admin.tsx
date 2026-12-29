import { useEffect, useRef, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { Shell, StatusPill } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { inr, usdt, shortDate } from "@/lib/money";
import { ShieldAlert, Users, ShoppingCart, ArrowLeftRight, Smartphone, KeyRound, Settings, Upload } from "lucide-react";

type Tab = "users" | "buys" | "sells" | "binds" | "otps" | "settings";

export default function Admin() {
  const { user } = useAuth();
  const stats = trpc.admin.stats.useQuery(undefined, { enabled: user?.role === "admin" });
  const utils = trpc.useUtils();
  const refresh = () => utils.admin.stats.invalidate();
  const decideBuy = trpc.admin.decideBuy.useMutation({ onSuccess: refresh });
  const createSell = trpc.admin.createSell.useMutation({ onSuccess: refresh });
  const decideSell = trpc.admin.decideSell.useMutation({ onSuccess: refresh });
  const decideBind = trpc.admin.decideBind.useMutation({ onSuccess: refresh });
  const sendOtp = trpc.admin.sendOtp.useMutation({ onSuccess: refresh });
  const decideOtp = trpc.admin.decideOtp.useMutation({ onSuccess: refresh });
  const freeze = trpc.admin.freeze.useMutation({ onSuccess: refresh });
  const unfreeze = trpc.admin.unfreeze.useMutation({ onSuccess: refresh });
  const updateSettings = trpc.admin.updateDepositSettings.useMutation({
    onSuccess: () => {
      refresh();
      utils.wallet.overview.invalidate();
    },
  });
  const uploadQr = trpc.admin.uploadQr.useMutation();

  const [tab, setTab] = useState<Tab>("users");
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [freezeAmt, setFreezeAmt] = useState<Record<string, string>>({});
  const [sellAmt, setSellAmt] = useState<Record<string, string>>({});
  const [otpCode, setOtpCode] = useState<Record<string, string>>({});
  const [depAddress, setDepAddress] = useState("");
  const [depQrUrl, setDepQrUrl] = useState("");
  const [depRate, setDepRate] = useState("");
  type AdminNotice = { id: string; title: string; text: string; active: boolean };
  const [notices, setNotices] = useState<AdminNotice[]>([]);
  const [noticesLoaded, setNoticesLoaded] = useState(false);
  const [qrUploading, setQrUploading] = useState(false);
  const qrFileRef = useRef<HTMLInputElement>(null);

  if (user?.role !== "admin") {
    return (
      <Shell title="Admin" back="/" hideNav>
        <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-destructive/10 text-destructive"><ShieldAlert className="h-6 w-6" /></div>
          <p className="text-[16px] font-extrabold">Admin access only</p>
          <p className="text-[13px] text-muted-foreground">This area is restricted to the KK MONEY administrator.</p>
        </div>
      </Shell>
    );
  }

  const d = stats.data;
  useEffect(() => {
    if (d?.settings) {
      setDepAddress((prev) => prev || d.settings.depositAddress || "");
      setDepQrUrl((prev) => prev || d.settings.depositQrUrl || "");
      setDepRate((prev) => prev || String(d.settings.rate ?? 109));
      if (!noticesLoaded) {
        const raw = (d.settings as any).noticesList;
        if (raw) {
          try {
            const arr = JSON.parse(raw);
            if (Array.isArray(arr)) setNotices(arr);
          } catch {}
        } else if ((d.settings as any).noticeText) {
          setNotices([{
            id: "1",
            title: (d.settings as any).noticeTitle || "VIP Announcement",
            text: (d.settings as any).noticeText,
            active: (d.settings as any).noticeEnabled ?? true,
          }]);
        }
        setNoticesLoaded(true);
      }
    }
  }, [d?.settings]);
  const run = async (fn: () => Promise<unknown>, okMsg?: string) => {
    setError(null);
    setMsg(null);
    try {
      await fn();
      if (okMsg) setMsg(okMsg);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    }
  };

  const tabs: Array<{ id: Tab; label: string; icon: typeof Users; count?: number }> = [
    { id: "users", label: "Users", icon: Users, count: d?.users.length },
    { id: "buys", label: "Buy", icon: ShoppingCart, count: d?.buys.filter((b) => b.status === "pending").length },
    { id: "sells", label: "Sell", icon: ArrowLeftRight, count: d?.sells.filter((s) => s.status === "pending").length },
    { id: "binds", label: "UPI", icon: Smartphone, count: d?.binds.filter((b) => b.status !== "success" && b.status !== "failed").length },
    { id: "otps", label: "OTP", icon: KeyRound, count: d?.otps.filter((o) => o.status === "pending").length },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <Shell title="Admin panel" back="/" hideNav>
      <div className="space-y-3 px-4 pb-10 pt-1">
        <div className="flex gap-1.5 overflow-x-auto rounded-2xl bg-muted p-1">
          {tabs.map(({ id, label, icon: Icon, count }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-bold ${tab === id ? "bg-card text-primary shadow-sm" : "text-muted-foreground"}`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
              {!!count && <span className="rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">{count}</span>}
            </button>
          ))}
        </div>

        {msg && <p className="rounded-xl bg-emerald-500/12 px-3 py-2.5 text-[13px] text-emerald-700">{msg}</p>}
        {error && <p className="rounded-xl bg-destructive/10 px-3 py-2.5 text-[13px] text-destructive">{error}</p>}
        {stats.error && <p className="rounded-xl bg-destructive/10 px-3 py-2.5 text-[13px] text-destructive">{stats.error.message}</p>}
        {stats.isLoading && <p className="py-8 text-center text-[13px] text-muted-foreground">Loading…</p>}

        {tab === "users" && d && (
          <div className="space-y-2.5">
            {d.users.length === 0 && <p className="py-8 text-center text-[13px] text-muted-foreground">No users yet.</p>}
            {d.users.map((u) => (
              <div key={u.userId} className="card-soft space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-extrabold">{u.email}</p>
                    <p className="num text-[11px] text-muted-foreground">UID {u.uid} · {u.role} · {u.upiBound ? `UPI ${u.upiProvider}` : "UPI not bound"}</p>
                  </div>
                  <span className={`pill ${u.sellOn ? "bg-emerald-500/12 text-emerald-700" : "bg-muted text-muted-foreground"}`}>Sell {u.sellOn ? "ON" : "OFF"}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-primary/8 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase text-muted-foreground">Balance</p>
                    <p className="num text-[15px] font-black">{inr(u.balanceCents)}</p>
                  </div>
                  <div className="rounded-xl bg-amber-500/10 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase text-muted-foreground">Frozen</p>
                    <p className="num text-[15px] font-black">{inr(u.frozenCents)}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Input
                    inputMode="decimal"
                    placeholder="Amount ₹"
                    value={freezeAmt[u.userId] ?? ""}
                    onChange={(e) => setFreezeAmt((m) => ({ ...m, [u.userId]: e.target.value.replace(/[^0-9.]/g, "") }))}
                    className="num h-10 rounded-xl"
                  />
                  <div className="space-y-3 rounded-2xl border border-amber-500/20 bg-black/30 p-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[13px] font-extrabold text-amber-100">
                      Multi-Notices ({notices.length})
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setNotices((prev) => [
                          ...prev,
                          { id: String(Date.now()), title: "VIP Notice", text: "", active: true },
                        ])
                      }
                      className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-[11px] font-extrabold text-[#f3ba2f]"
                    >
                      + Add Notice
                    </button>
                  </div>

                  {/* 1-Click Quick Templates */}
                  <div className="space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      1-Click Quick Templates (Tap to Add)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { title: "🔥 High USDT Rate Live", text: "Sell USDT at the highest INR market rate with instant bank/UPI payout!" },
                        { title: "🎁 Multi-Level Team Bonus", text: "Invite friends & earn 0.2% on Group A, 0.1% on Group B, and 0.08% on Group C–J forever!" },
                        { title: "⚡ 24/7 Fast Deposit & Sell", text: "Automated USDT deposit and instant INR withdrawal active 24/7. Contact @money00200010 for help." },
                        { title: "🛡️ Bind UPI for Instant Sell", text: "Complete your UPI bind in 1 minute to unlock non-stop automated USDT selling." },
                      ].map((tpl) => (
                        <button
                          key={tpl.title}
                          type="button"
                          onClick={() =>
                            setNotices((prev) => [
                              ...prev,
                              { id: String(Date.now() + Math.random()), title: tpl.title, text: tpl.text, active: true },
                            ])
                          }
                          className="rounded-full border border-amber-500/25 bg-black/50 px-2.5 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-500/15"
                        >
                          + {tpl.title}
                        </button>
                      ))}
                    </div>
                  </div>

                  {notices.length === 0 ? (
                    <p className="py-3 text-center text-[11px] text-zinc-500">
                      No notices added. Tap a template above or "+ Add Notice".
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {notices.map((item, idx) => (
                        <div key={item.id} className="space-y-2 rounded-xl border border-white/10 bg-black/50 p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-amber-300">Notice #{idx + 1}</span>
                            <div className="flex items-center gap-3">
                              <label className="flex items-center gap-1 text-[11px] font-semibold text-zinc-300">
                                <input
                                  type="checkbox"
                                  checked={item.active}
                                  onChange={(e) =>
                                    setNotices((prev) =>
                                      prev.map((n, i) => (i === idx ? { ...n, active: e.target.checked } : n))
                                    )
                                  }
                                  className="h-3.5 w-3.5 accent-amber-500"
                                />
                                ON
                              </label>
                              <button
                                type="button"
                                onClick={() => setNotices((prev) => prev.filter((_, i) => i !== idx))}
                                className="text-[11px] font-bold text-destructive"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                          <Input
                            value={item.title}
                            onChange={(e) =>
                              setNotices((prev) =>
                                prev.map((n, i) => (i === idx ? { ...n, title: e.target.value } : n))
                              )
                            }
                            placeholder="Notice Title"
                            className="h-9 rounded-lg text-[12px]"
                          />
                          <textarea
                            rows={2}
                            value={item.text}
                            onChange={(e) =>
                              setNotices((prev) =>
                                prev.map((n, i) => (i === idx ? { ...n, text: e.target.value } : n))
                              )
                            }
                            placeholder="Notice message..."
                            className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-[12px] focus:outline-none focus:ring-2 focus:ring-ring"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-xl px-3 text-[12px] font-bold"
                    onClick={() => run(() => freeze.mutateAsync({ userId: u.userId, amount: Number(freezeAmt[u.userId] || 0) }), "Balance frozen.")}
                  >
                    Freeze
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-xl px-3 text-[12px] font-bold"
                    onClick={() => run(() => unfreeze.mutateAsync({ userId: u.userId, amount: Number(freezeAmt[u.userId] || 0) }), "Balance released.")}
                  >
                    Release
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Input
                    inputMode="decimal"
                    placeholder="Sell USDT"
                    value={sellAmt[u.userId] ?? ""}
                    onChange={(e) => setSellAmt((m) => ({ ...m, [u.userId]: e.target.value.replace(/[^0-9.]/g, "") }))}
                    className="num h-10 rounded-xl"
                  />
                  <Button
                    type="button"
                    className="h-10 rounded-xl bg-orange-500 px-3 text-[12px] font-bold text-white hover:bg-orange-600"
                    onClick={() => run(() => createSell.mutateAsync({ userId: u.userId, usdt: Number(sellAmt[u.userId] || 0) }), "Sell order placed — amount deducted.")}
                  >
                    Place sell
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "buys" && d && (
          <div className="space-y-2.5">
            {d.buys.length === 0 && <p className="py-8 text-center text-[13px] text-muted-foreground">No buy requests yet.</p>}
            {d.buys.map((b) => (
              <div key={b.id} className="card-soft space-y-2 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[13px] font-extrabold">{usdt(b.usdtCents)} USDT · {inr(b.inrPaise)}</p>
                    <p className="text-[11px] text-muted-foreground">{b.email} · UID {b.uid} · {shortDate(b.createdAt)}</p>
                  </div>
                  <StatusPill status={b.status} />
                </div>
                <p className="break-all rounded-lg bg-muted px-2 py-1.5 text-[11px]">Tx: {b.txHash}</p>
                {b.proofUrl && (
                  <a href={b.proofUrl} target="_blank" rel="noreferrer" className="block text-[12px] font-bold text-primary underline">View payment screenshot</a>
                )}
                {b.status === "pending" && (
                  <div className="flex gap-2">
                    <Button type="button" className="h-10 flex-1 rounded-xl bg-emerald-600 text-[12px] font-bold text-white hover:bg-emerald-700" onClick={() => run(() => decideBuy.mutateAsync({ id: b.id, action: "success" }), "Buy approved — balance added.")}>Success</Button>
                    <Button type="button" variant="outline" className="h-10 flex-1 rounded-xl text-[12px] font-bold text-destructive" onClick={() => run(() => decideBuy.mutateAsync({ id: b.id, action: "fail" }), "Buy marked failed.")}>Fail</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "sells" && d && (
          <div className="space-y-2.5">
            {d.sells.length === 0 && <p className="py-8 text-center text-[13px] text-muted-foreground">No sell orders yet. Place one from the Users tab.</p>}
            {d.sells.map((s) => (
              <div key={s.id} className="card-soft space-y-2 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[13px] font-extrabold text-orange-600">{usdt(s.usdtCents)} USDT · {inr(s.inrPaise)}</p>
                    <p className="text-[11px] text-muted-foreground">{s.email} · UID {s.uid} · {shortDate(s.createdAt)}</p>
                  </div>
                  <StatusPill status={s.status} />
                </div>
                {s.status === "pending" && (
                  <div className="flex gap-2">
                    <Button type="button" className="h-10 flex-1 rounded-xl bg-emerald-600 text-[12px] font-bold text-white hover:bg-emerald-700" onClick={() => run(() => decideSell.mutateAsync({ id: s.id, action: "success" }), "Sell completed.")}>Success</Button>
                    <Button type="button" variant="outline" className="h-10 flex-1 rounded-xl text-[12px] font-bold text-destructive" onClick={() => run(() => decideSell.mutateAsync({ id: s.id, action: "fail" }), "Sell failed — money returned to user.")}>Fail (refund)</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "binds" && d && (
          <div className="space-y-2.5">
            {d.binds.length === 0 && <p className="py-8 text-center text-[13px] text-muted-foreground">No UPI bind requests yet.</p>}
            {d.binds.map((b) => (
              <div key={b.id} className="card-soft space-y-2 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[13px] font-extrabold">{b.provider} · {b.mobile}</p>
                    <p className="text-[11px] text-muted-foreground">{b.email} · UID {b.uid} · {shortDate(b.createdAt)}</p>
                  </div>
                  <StatusPill status={b.status} />
                </div>
                <p className="text-[12px]">UPI ID: <b>{b.upiId}</b></p>
                <p className="text-[12px]">User OTP: <b className="num">{b.userOtp}</b></p>
                {b.status !== "success" && b.status !== "failed" && (
                  <div className="flex gap-2">
                    <Button type="button" className="h-10 flex-1 rounded-xl bg-emerald-600 text-[12px] font-bold text-white hover:bg-emerald-700" onClick={() => run(() => decideBind.mutateAsync({ id: b.id, action: "success" }), "UPI bound successfully.")}>Success</Button>
                    <Button type="button" variant="outline" className="h-10 flex-1 rounded-xl text-[12px] font-bold text-destructive" onClick={() => run(() => decideBind.mutateAsync({ id: b.id, action: "fail" }), "Bind request failed.")}>Fail</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "otps" && d && (
          <div className="space-y-2.5">
            {d.otps.length === 0 && <p className="py-8 text-center text-[13px] text-muted-foreground">No OTP requests yet.</p>}
            {d.otps.map((o) => (
              <div key={o.id} className="card-soft space-y-2 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[13px] font-extrabold">Mobile: {o.provider ? `${o.provider} · ${o.mobile}` : o.mobile}</p>
                    <p className="text-[11px] text-muted-foreground">{o.email} · UID {o.uid} · {shortDate(o.createdAt)}</p>
                  </div>
                  <StatusPill status={o.status} />
                </div>
                {o.status === "pending" && (
                  <div className="flex gap-2">
                    <Input
                      inputMode="numeric"
                      maxLength={8}
                      placeholder="OTP to send"
                      value={otpCode[o.id] ?? ""}
                      onChange={(e) => setOtpCode((m) => ({ ...m, [o.id]: e.target.value.replace(/\D/g, "") }))}
                      className="num h-10 rounded-xl"
                    />
                    <Button type="button" className="h-10 rounded-xl px-4 text-[12px] font-bold" onClick={() => run(() => sendOtp.mutateAsync({ id: o.id, code: otpCode[o.id] || "" }), "OTP sent to the user.")}>Send OTP</Button>
                  </div>
                )}
                {o.status === "sent" && <p className="text-[12px]">Sent OTP: <b className="num">{o.otpCode}</b> · waiting for user to enter it</p>}
                {o.status === "entered" && (
                    <div className="space-y-2">
                      <p className="text-[12px]">User entered OTP: <b className="num">{o.userEntered}</b></p>
                      <div className="flex gap-2">
                        <Button type="button" className="h-10 flex-1 rounded-xl bg-emerald-600 text-[12px] font-bold text-white hover:bg-emerald-700" onClick={() => run(() => decideOtp.mutateAsync({ id: o.id, action: "success" }), "UPI bound successfully.")}>Success</Button>
                        <Button type="button" variant="outline" className="h-10 flex-1 rounded-xl text-[12px] font-bold text-destructive" onClick={() => run(() => decideOtp.mutateAsync({ id: o.id, action: "fail" }), "OTP verification failed.")}>Fail</Button>
                      </div>
                    </div>
                  )}
              </div>
            ))}
          </div>
        )}
      
        {tab === "settings" && d && (
          <div className="card-soft space-y-4 p-4">
            <div>
              <p className="text-[15px] font-extrabold">Deposit Wallet & QR Settings</p>
              <p className="text-[11px] text-muted-foreground">Only admin can update the BEP20 address and QR shown on the Buy page.</p>
            </div>
            <div className="space-y-1.5">
              <label className="field-label">Deposit Wallet Address (BEP20)</label>
              <Input
                value={depAddress}
                onChange={(e) => setDepAddress(e.target.value)}
                placeholder="0x..."
                className="h-11 rounded-xl text-[13px] font-medium"
              />
            </div>
            <div className="space-y-1.5">
              <label className="field-label">USDT Rate (INR)</label>
              <Input
                inputMode="decimal"
                value={depRate}
                onChange={(e) => setDepRate(e.target.value.replace(/[^0-9.]/g, ""))}
                placeholder="109"
                className="h-11 rounded-xl text-[13px] font-medium"
              />
            </div>
            <div className="space-y-1.5">
              <label className="field-label">Custom QR Image (Optional — leave empty for auto-QR)</label>
              <input
                ref={qrFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setError(null);
                  setQrUploading(true);
                  try {
                    const up = await uploadQr.mutateAsync({ name: file.name, contentType: file.type || "image/png" });
                    const put = await fetch(up.uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type || "image/png" } });
                    if (!put.ok) throw new Error("Upload failed");
                    setDepQrUrl(up.publicPath);
                    setMsg("QR image uploaded. Tap Save Settings to apply.");
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Could not upload QR");
                  } finally {
                    setQrUploading(false);
                  }
                }}
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 flex-1 rounded-xl text-[12px] font-bold"
                  disabled={qrUploading}
                  onClick={() => qrFileRef.current?.click()}
                >
                  <Upload className="mr-1.5 h-4 w-4" />
                  {qrUploading ? "Uploading..." : depQrUrl ? "Change QR Photo" : "Upload Custom QR"}
                </Button>
                {depQrUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 rounded-xl px-3 text-[12px] text-destructive"
                    onClick={() => setDepQrUrl("")}
                  >
                    Use Auto-QR
                  </Button>
                )}
              </div>
              {depQrUrl && (
                <img src={depQrUrl} alt="Current QR" className="mt-2 h-32 w-32 rounded-xl border bg-white object-contain p-1.5" />
              )}
            </div>
            <Button
              type="button"
              className="brand-gradient h-12 w-full rounded-xl text-[14px] font-bold"
              disabled={updateSettings.isPending || qrUploading}
              onClick={() =>
                run(
                  () =>
                    updateSettings.mutateAsync({
                      depositAddress: depAddress,
                      depositQrUrl: depQrUrl,
                      rate: Number(depRate) || 109,
                      noticeEnabled: notices.some((n) => n.active),
                      noticeTitle: notices.find((n) => n.active)?.title || "",
                      noticeText: notices.find((n) => n.active)?.text || "",
                      noticesList: JSON.stringify(notices),
                    }),
                  "Deposit address & QR updated!"
                )
              }
            >
              {updateSettings.isPending ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        )}
</div>
    </Shell>
  );
}
