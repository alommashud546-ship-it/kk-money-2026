import { useState, type FormEvent } from "react";
import { Redirect } from "wouter";
import { Headphones, ShieldCheck, MailCheck } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function Brand() {
  return (
    <div className="flex flex-col items-center gap-3 pb-7 text-center">
      <div className="brand-gradient brand-glow grid h-16 w-16 place-items-center rounded-2xl text-2xl font-black text-black ring-2 ring-amber-300/40">
        <span className="inline-block h-6 w-6 rotate-45 rounded-[4px] bg-black/85" />
      </div>
      <div>
        <div className="flex items-center justify-center gap-2">
          <p className="text-[24px] font-black tracking-wider text-amber-50">KK MONEY</p>
          <span className="rounded-full bg-[#f3ba2f] px-2 py-0.5 text-[9px] font-black tracking-wider text-black">
            VIP
          </span>
        </div>
        <p className="mt-1 text-[13px] text-zinc-400">Buy &amp; sell USDT at the best INR rate</p>
      </div>
    </div>
  );
}

export default function Login() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const enter = trpc.auth.enter.useMutation();
  const [name, setName] = useState("");
  const [referralCode, setReferralCode] = useState(() => new URLSearchParams(window.location.search).get("ref") || "");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [otpToken, setOtpToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await enter.mutateAsync({
        email,
        password,
        name: name.trim() || undefined,
        referralCode: referralCode.trim() || undefined,
        otp: otpToken ? otp.trim() : undefined,
        otpToken: otpToken || undefined,
      });
      if ("needsOtp" in res && res.needsOtp && res.otpToken) {
        setOtpToken(res.otpToken);
        setOtp("");
        return;
      }
      await utils.auth.me.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not continue");
    } finally {
      setBusy(false);
    }
  }

  async function resendOtp() {
    setError(null);
    setBusy(true);
    try {
      const res = await enter.mutateAsync({
        email,
        password,
        name: name.trim() || undefined,
        referralCode: referralCode.trim() || undefined,
      });
      if ("needsOtp" in res && res.needsOtp && res.otpToken) {
        setOtpToken(res.otpToken);
        setOtp("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend OTP");
    } finally {
      setBusy(false);
    }
  }

  if (user) return <Redirect to="/" />;

  return (
    <main className="mx-auto flex min-h-screen max-w-[440px] flex-col justify-center bg-[#0a0b0d] px-5 py-10">
      <Brand />
      <form onSubmit={onSubmit} className="gold-card space-y-4 rounded-3xl p-5">
        {!otpToken ? (
          <>
            <div className="space-y-1">
              <h1 className="text-[18px] font-black tracking-tight text-amber-50">Login or create account</h1>
              <p className="text-[12.5px] text-zinc-400">
                New email? We send a 6-digit OTP to verify. Existing email? We log you in.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="name" className="field-label">
                Name <span className="font-normal text-zinc-500">(new accounts, optional)</span>
              </Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="h-12 rounded-xl border-amber-500/20 bg-black/50 text-amber-50 placeholder:text-zinc-500"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email" className="field-label">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                className="h-12 rounded-xl border-amber-500/20 bg-black/50 text-amber-50 placeholder:text-zinc-500"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="field-label">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
                placeholder="At least 8 characters"
                className="h-12 rounded-xl border-amber-500/20 bg-black/50 text-amber-50 placeholder:text-zinc-500"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="refCode" className="field-label">
                Invite Code <span className="font-normal text-zinc-500">(optional)</span>
              </Label>
              <Input
                id="refCode"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="e.g. KK1234567"
                className="h-12 rounded-xl border-amber-500/20 bg-black/50 text-amber-50 placeholder:text-zinc-500"
              />
            </div>
          </>
        ) : (
          <>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-amber-400">
                <MailCheck className="h-5 w-5" />
                <h1 className="text-[18px] font-black tracking-tight text-amber-50">Verify your email</h1>
              </div>
              <p className="text-[12.5px] text-zinc-400">
                We sent a 6-digit verification code to <span className="font-semibold text-amber-200">{email}</span>
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="otp" className="field-label">6-Digit OTP</Label>
              <Input
                id="otp"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                required
                placeholder="123456"
                className="h-12 rounded-xl border-amber-500/30 bg-black/50 text-center text-xl font-bold tracking-[0.4em] text-amber-50 placeholder:tracking-normal placeholder:text-zinc-500"
              />
            </div>
            <div className="flex items-center justify-between text-[12px]">
              <button
                type="button"
                onClick={() => { setOtpToken(null); setOtp(""); setError(null); }}
                className="text-zinc-400 underline hover:text-amber-200"
              >
                Change email
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={resendOtp}
                className="font-semibold text-amber-400 hover:underline disabled:opacity-50"
              >
                Resend OTP
              </button>
            </div>
          </>
        )}

        {error && (
          <p className="rounded-xl border border-red-500/30 bg-red-500/15 px-3 py-2.5 text-[13px] text-red-300">
            {error}
          </p>
        )}

        <Button
          type="submit"
          className="brand-gradient brand-glow h-12 w-full rounded-xl text-[15px] font-extrabold text-black hover:opacity-95"
          disabled={busy || (Boolean(otpToken) && otp.length !== 6)}
        >
          {busy ? "Please wait..." : otpToken ? "Verify & Create Account" : "Continue to Wallet"}
        </Button>

        <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-zinc-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span>256-bit Encrypted · Instant UPI &amp; BEP20</span>
        </div>
      </form>
      <div className="mt-6 flex justify-center">
        <a
          href="https://t.me"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-amber-500/25 bg-card px-4 py-2 text-[12px] font-semibold text-[#f3ba2f] transition hover:bg-amber-500/10"
        >
          <Headphones className="h-3.5 w-3.5" />
          <span>Customer Support: @money00200010</span>
        </a>
      </div>
    </main>
  );
}

export { Brand };
