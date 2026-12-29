import { useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { Check, Copy, Upload, ShieldAlert, Sparkles } from "lucide-react";
import qrcode from "qrcode-generator";
import { trpc } from "@/_core/trpc";
import { Shell } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { inr, usdt } from "@/lib/money";

function QrCode({ value, size = 160 }: { value: string; size?: number }) {
  const d = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 1, scalable: true });
  }, [value]);
  return (
    <div
      className="shrink-0 rounded-2xl border-2 border-amber-400/50 bg-white p-2 shadow-lg"
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: d }}
    />
  );
}

export default function Buy() {
  const overview = trpc.wallet.overview.useQuery();
  const utils = trpc.useUtils();
  const create = trpc.wallet.buyCreate.useMutation({
    onSuccess: () => utils.wallet.overview.invalidate(),
  });
  const uploadProof = trpc.wallet.uploadProof.useMutation();

  const [amount, setAmount] = useState("");
  const [txHash, setTxHash] = useState("");
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const rate = overview.data?.settings.rate ?? 109;
  const address = overview.data?.settings.depositAddress ?? "0xDE891A7d47c00e2a1830fFe34bB0C443381eb731";
  const customQrUrl = overview.data?.settings.depositQrUrl || "";
  const n = Number(amount || 0);
  const validAmount = Number.isFinite(n) && n >= 50;
  const inrTotal = validAmount ? Math.round(n * rate * 100) : 0;

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const up = await uploadProof.mutateAsync({ name: file.name, contentType: file.type || "image/png" });
      const put = await fetch(up.uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "image/png" },
      });
      if (!put.ok) throw new Error("upload failed");
      setProofUrl(up.publicPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload the screenshot");
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!validAmount) {
      setError("Minimum buy amount is 50 USDT.");
      return;
    }
    if (txHash.trim().length < 10) {
      setError("Enter the transaction hash from your wallet.");
      return;
    }
    try {
      await create.mutateAsync({ usdt: n, txHash: txHash.trim(), proofUrl: proofUrl ?? undefined });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit the buy request");
    }
  }

  if (done) {
    return (
      <Shell title="Buy USDT" back="/" hideNav>
        <div className="space-y-4 px-4 pt-8 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-emerald-400/40 bg-emerald-500/15 text-emerald-400">
            <Check className="h-8 w-8" strokeWidth={2.6} />
          </div>
          <h2 className="text-[20px] font-black text-amber-50">Buy request submitted</h2>
          <p className="text-[13px] text-zinc-400">
            Your request for <b className="text-amber-300">{usdt(Math.round(n * 100))} USDT</b> is pending admin approval. The INR amount is added to your wallet once approved.
          </p>
          <div className="flex gap-2.5 pt-2">
            <Link to="/orders" className="flex-1">
              <Button variant="outline" className="h-11 w-full rounded-xl border-amber-500/30 bg-card text-amber-50">
                View orders
              </Button>
            </Link>
            <Button
              className="brand-gradient h-11 flex-1 rounded-xl font-extrabold text-black"
              onClick={() => {
                setDone(false);
                setAmount("");
                setTxHash("");
                setProofUrl(null);
              }}
            >
              Buy more
            </Button>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell title="Buy USDT" back="/" hideNav>
      <form onSubmit={onSubmit} className="space-y-4 px-4 pb-10 pt-3">
        {/* Rate Card */}
        <div className="gold-card flex items-center justify-between rounded-2xl p-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Platform Rate</p>
            <p className="num mt-0.5 text-[24px] font-black text-white">
              ₹{Number(rate).toFixed(2)}{" "}
              <span className="text-[12px] font-semibold text-amber-300">/ USDT</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Network</p>
            <span className="mt-1 inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/15 px-2.5 py-1 text-[12px] font-extrabold text-[#f3ba2f]">
              <Sparkles className="h-3 w-3" /> BEP20 / BNB
            </span>
          </div>
        </div>

        {/* Address + QR */}
        <div className="card-soft space-y-3 p-4">
          <p className="text-[14px] font-extrabold text-amber-50">Send USDT to this address (BEP20)</p>
          <div className="flex items-center gap-3.5">
            {customQrUrl ? (
              <img
                src={customQrUrl}
                alt="Deposit QR"
                className="h-[160px] w-[160px] shrink-0 rounded-2xl border-2 border-amber-400/50 bg-white object-contain p-2"
              />
            ) : (
              <QrCode value={address} />
            )}
            <div className="min-w-0 flex-1 space-y-2.5">
              <p className="break-all rounded-xl border border-amber-500/20 bg-black/50 px-2.5 py-2 text-[11.5px] font-semibold leading-snug text-amber-100">
                {address}
              </p>
              <button
                type="button"
                onClick={copyAddress}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 py-2 text-[12px] font-bold text-[#f3ba2f] transition hover:bg-amber-500/25"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy address"}
              </button>
              <p className="flex items-start gap-1 text-[11px] text-amber-300/90">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#f3ba2f]" />
                Only send USDT on BEP20. Other networks are lost.
              </p>
            </div>
          </div>
        </div>

        {/* Amount */}
        <div className="card-soft space-y-3 p-4">
          <label className="field-label" htmlFor="buy-amount">
            Buy amount (USDT) · Min 50
          </label>
          <Input
            id="buy-amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
            placeholder="50"
            className="num h-12 rounded-xl border-amber-500/20 bg-black/50 text-[18px] font-bold text-white"
          />
          <div className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5">
            <span className="text-[12px] font-semibold text-zinc-300">You receive in wallet</span>
            <span className="num text-[17px] font-black text-emerald-400">{validAmount ? inr(inrTotal) : "—"}</span>
          </div>
        </div>

        {/* Proof */}
        <div className="card-soft space-y-3 p-4">
          <label className="field-label" htmlFor="buy-tx">Transaction hash</label>
          <Input
            id="buy-tx"
            value={txHash}
            onChange={(e) => setTxHash(e.target.value)}
            placeholder="0x..."
            className="h-12 rounded-xl border-amber-500/20 bg-black/50 text-[13px] font-medium text-amber-50"
          />
          <label className="field-label">Payment screenshot</label>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickFile} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center gap-1.5 rounded-xl border-2 border-dashed border-amber-500/30 bg-black/40 px-4 py-5 text-[12px] font-semibold text-zinc-300 transition hover:border-amber-400/60"
          >
            <Upload className="h-5 w-5 text-[#f3ba2f]" />
            {uploading ? "Uploading..." : proofUrl ? "Screenshot attached ✓" : "Tap to upload screenshot"}
          </button>
          {proofUrl && (
            <p className="text-[11px] font-medium text-emerald-400">
              Screenshot uploaded. It will be sent with the request.
            </p>
          )}
        </div>

        {error && (
          <p className="rounded-xl border border-red-500/30 bg-red-500/15 px-3 py-2.5 text-[13px] text-red-300">
            {error}
          </p>
        )}

        <Button
          type="submit"
          className="emerald-btn h-13 w-full rounded-xl py-3.5 text-[15px] font-extrabold text-white"
          disabled={create.isPending || uploading}
        >
          {create.isPending ? "Submitting..." : "Confirm Buy Request"}
        </Button>

        <p className="text-center text-[11px] text-zinc-400">
          Your request goes to the admin for approval. Money is added at ₹{rate} per USDT after success.
        </p>
      </form>
    </Shell>
  );
}
