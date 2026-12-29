import { useEffect, useState } from "react";
import { Smartphone, Wallet2, CheckCircle2, Plus } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { Shell, StatusPill } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { inr, usdt, shortDate } from "@/lib/money";

const PROVIDERS = ["PhonePe", "Navi", "Mobikwik", "Paytm Business", "BharatPay Business"];

export default function Sell() {
  const overview = trpc.wallet.overview.useQuery();
  const utils = trpc.useUtils();
  const invalidate = () => utils.wallet.overview.invalidate();

  const toggle = trpc.wallet.toggleSellOn.useMutation({ onSuccess: invalidate });
  const setSellUpi = trpc.wallet.setSellUpi.useMutation({ onSuccess: invalidate });
  const otpRequest = trpc.wallet.otpRequest.useMutation({ onSuccess: invalidate });
  const otpEnter = trpc.wallet.otpEnter.useMutation({ onSuccess: invalidate });
  const bindSubmit = trpc.wallet.bindSubmit.useMutation({ onSuccess: invalidate });

  const p = overview.data?.profile;
  const otps = overview.data?.otps ?? [];
  const binds = overview.data?.binds ?? [];
  const boundOtps = overview.data?.boundOtps ?? [];
  const sells = overview.data?.sells ?? [];

  const [addingMore, setAddingMore] = useState(false);
  const [provider, setProvider] = useState(PROVIDERS[0]);
  const [mobile, setMobile] = useState("");
  const [enteredOtp, setEnteredOtp] = useState<Record<string, string>>({});
  const [sellUpi, setSellUpiInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (p?.sellUpiId) setSellUpiInput(p.sellUpiId);
  }, [p?.sellUpiId]);

  const pendingBind = binds.find((b) => b.status === "pending_otp" || b.status === "otp_sent");
  const latestOtp = otps[0];

  async function onRequestOtp() {
    setError(null);
    setMsg(null);
    if (!/^[0-9]{10}$/.test(mobile)) {
      setError("Enter a 10-digit mobile number.");
      return;
    }
    try {
      await otpRequest.mutateAsync({ provider, mobile });
      setAddingMore(false);
      setMsg("OTP request sent. Wait for the OTP, then enter it below.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not request OTP");
    }
  }

  async function onEnterOtp(id: string) {
    setError(null);
    const code = (enteredOtp[id] ?? "").trim();
    if (code.length < 4) {
      setError("Enter the OTP you received.");
      return;
    }
    try {
      await otpEnter.mutateAsync({ id, otp: code });
      setMsg("OTP saved. Now submit your UPI details to bind.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save OTP");
    }
  }

  async function onToggle() {
    setError(null);
    try {
      await toggle.mutateAsync({ on: !p?.sellOn });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change Sell status");
    }
  }

  async function onSaveSellUpi() {
    setError(null);
    if (sellUpi.trim().length < 4) return setError("Enter a valid UPI ID.");
    try {
      await setSellUpi.mutateAsync({ upiId: sellUpi.trim() });
      setMsg("Sell UPI saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the UPI ID");
    }
  }

  return (
    <Shell title="Sell USDT" back="/" hideNav>
      <div className="space-y-4 px-4 pb-10 pt-3">
        {/* Sell On/Off */}
        <section className="gold-card flex items-center justify-between rounded-2xl p-4">
          <div className="pr-3">
            <div className="flex items-center gap-2">
              <p className="text-[15px] font-extrabold text-amber-50">Sell Mode</p>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${
                  p?.sellOn
                    ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                    : "bg-zinc-800 text-zinc-400 border border-zinc-700"
                }`}
              >
                {p?.sellOn ? "ON" : "OFF"}
              </span>
            </div>
            <p className="mt-1 text-[12px] text-zinc-400">
              {p?.upiBound
                ? "Your UPI is bound. Toggle ON to accept sell orders."
                : "Bind your UPI first to enable selling."}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggle}
            aria-label="Toggle Sell On"
            className={`relative h-8 w-14 shrink-0 rounded-full border transition-colors ${
              p?.sellOn
                ? "border-emerald-400/50 bg-emerald-500"
                : "border-amber-500/25 bg-black/60"
            }`}
          >
            <span
              className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${
                p?.sellOn ? "left-7" : "left-1"
              }`}
            />
          </button>
        </section>

        {/* UPI Bind */}
        <section id="upi" className="card-soft space-y-3.5 p-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-[#f3ba2f]">
              <Smartphone className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-[14px] font-extrabold text-amber-50">Bind UPI</p>
              <p className="text-[12px] text-zinc-400">
                {p?.upiBound
                  ? boundOtps.length > 0
                    ? `Bound: ${boundOtps[0].provider} · ${boundOtps[0].mobile}`
                    : `Bound: ${p.upiProvider || "UPI"} · ${p.upiMobile || p.upiId || ""}`
                  : "Choose a provider and verify your mobile."}
              </p>
            </div>
          </div>

          {p?.upiBound && (
            <div className="space-y-2">
              {boundOtps.length > 0 && (
                <div className="space-y-1.5">
                  {boundOtps.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between rounded-xl border border-amber-500/20 bg-black/50 px-3 py-2.5 text-[12px]"
                    >
                      <span className="font-bold text-amber-50">
                        {b.provider} · <span className="num text-zinc-300">{b.mobile}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Bound
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {!addingMore && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 w-full rounded-xl border-amber-500/30 bg-amber-500/10 text-[12px] font-bold text-[#f3ba2f] hover:bg-amber-500/20"
                  onClick={() => setAddingMore(true)}
                >
                  <Plus className="mr-1 h-3.5 w-3.5" /> Bind another UPI
                </Button>
              )}
            </div>
          )}

          {(!p?.upiBound || addingMore) && (
            <>
              <div className="grid grid-cols-2 gap-2">
                {PROVIDERS.map((pr) => (
                  <button
                    key={pr}
                    type="button"
                    onClick={() => setProvider(pr)}
                    className={`rounded-xl border px-3 py-2.5 text-[12px] font-bold transition ${
                      provider === pr
                        ? "border-[#f3ba2f] bg-amber-500/20 text-[#f3ba2f]"
                        : "border-amber-500/15 bg-black/40 text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {pr}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <label className="field-label" htmlFor="sell-mobile">Mobile number</label>
                <Input
                  id="sell-mobile"
                  inputMode="numeric"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
                  placeholder="10-digit mobile"
                  className="num h-12 rounded-xl border-amber-500/20 bg-black/50 text-white"
                />
                <Button
                  type="button"
                  className="brand-gradient h-11 w-full rounded-xl text-[13px] font-extrabold text-black"
                  onClick={onRequestOtp}
                  disabled={otpRequest.isPending}
                >
                  {otpRequest.isPending ? "Requesting..." : "Request OTP"}
                </Button>
              </div>

              {latestOtp && (
                <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                  <p className="text-[12px] font-bold text-[#f3ba2f]">
                    OTP request for {latestOtp.mobile} ·{" "}
                    {latestOtp.status === "sent" ? "OTP received" : "requesting OTP"}
                  </p>
                  {latestOtp.status === "sent" && (
                    <div className="flex gap-2">
                      <Input
                        inputMode="numeric"
                        maxLength={8}
                        value={enteredOtp[latestOtp.id] ?? ""}
                        onChange={(e) =>
                          setEnteredOtp((m) => ({
                            ...m,
                            [latestOtp.id]: e.target.value.replace(/\D/g, ""),
                          }))
                        }
                        placeholder="Enter OTP"
                        className="num h-11 rounded-xl border-amber-500/25 bg-black/60 text-white"
                      />
                      <Button
                        type="button"
                        className="brand-gradient h-11 rounded-xl px-4 font-extrabold text-black"
                        onClick={() => onEnterOtp(latestOtp.id)}
                        disabled={otpEnter.isPending}
                      >
                        Save
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        {/* Separate Sell UPI */}
        <section className="card-soft space-y-3 p-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-[#f3ba2f]">
              <Wallet2 className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-[14px] font-extrabold text-amber-50">Sell UPI (separate)</p>
              <p className="text-[12px] text-zinc-400">A separate UPI ID used for sell payouts.</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Input
              value={sellUpi}
              onChange={(e) => setSellUpiInput(e.target.value)}
              placeholder="name@bank"
              className="h-11 rounded-xl border-amber-500/20 bg-black/50 text-amber-50"
            />
            <Button
              type="button"
              className="h-11 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 font-bold text-[#f3ba2f] hover:bg-amber-500/25"
              onClick={onSaveSellUpi}
              disabled={setSellUpi.isPending}
            >
              Save
            </Button>
          </div>
        </section>

        {msg && (
          <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-2.5 text-[13px] text-emerald-300">
            {msg}
          </p>
        )}
        {error && (
          <p className="rounded-xl border border-red-500/30 bg-red-500/15 px-3 py-2.5 text-[13px] text-red-300">
            {error}
          </p>
        )}

        {/* Sell Orders */}
        <section className="space-y-2.5">
          <h2 className="text-[15px] font-extrabold text-amber-50">Sell orders</h2>
          {sells.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-amber-500/25 bg-card/60 px-5 py-6 text-center">
              <p className="text-[14px] font-bold text-amber-50">No sell orders yet</p>
              <p className="mt-1 text-[12px] text-zinc-400">
                When a sell order is placed for you, it appears here.
              </p>
            </div>
          ) : (
            sells.map((s) => (
              <div key={s.id} className="card-soft flex items-center justify-between px-4 py-3">
                <div>
                  <p className="text-[13px] font-bold text-amber-50">{usdt(s.usdtCents)} USDT</p>
                  <p className="text-[11px] text-zinc-400">{shortDate(s.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className="num text-[15px] font-black text-[#f3ba2f]">{inr(s.inrPaise)}</p>
                  <StatusPill status={s.status} />
                </div>
              </div>
            ))
          )}
        </section>
      </div>
    </Shell>
  );
}
