import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Home, ReceiptText, ArrowLeftRight, Gift, User, ShieldCheck } from "lucide-react";
import { useAuth } from "@/_core/useAuth";

export function TopBar({ title, back, right }: { title?: string; back?: string; right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-amber-500/15 bg-[#0a0b0d]/90 px-4 py-3 backdrop-blur-md">
      {back ? (
        <Link to={back} className="grid h-9 w-9 place-items-center rounded-full border border-amber-500/25 bg-card text-amber-400 shadow-sm">
          <span aria-hidden className="text-xl leading-none">‹</span>
        </Link>
      ) : (
        <span className="h-9 w-9" />
      )}
      {title && <h1 className="text-[17px] font-bold tracking-tight text-amber-50">{title}</h1>}
      <div className="flex min-w-9 items-center justify-end">{right ?? <span className="h-9 w-9" />}</div>
    </header>
  );
}

const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/sell", label: "Trade", icon: ArrowLeftRight },
  { to: "/orders", label: "History", icon: ReceiptText },
  { to: "/invite", label: "Invite", icon: Gift },
  { to: "/my", label: "Account", icon: User },
];

export function BottomNav() {
  const [loc] = useLocation();
  const { user } = useAuth();
  const isAdmin = (user as { role?: string } | null)?.role === "admin";
  const items = isAdmin ? [...NAV, { to: "/admin", label: "Admin", icon: ShieldCheck }] : NAV;
  return (
    <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-[440px] -translate-x-1/2 border-t border-amber-500/20 bg-[#0d0f13]/95 px-2 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl">
      <ul className="flex items-stretch justify-around" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
        {items.map(({ to, label, icon: Icon }) => {
          const active = to === "/" ? loc === "/" : loc === to || loc.startsWith(to + "/");
          return (
            <li key={to} className="flex-1">
              <Link
                to={to}
                className={`flex flex-col items-center gap-1 rounded-xl py-1 text-[11px] font-semibold transition-colors ${
                  active ? "text-[#f3ba2f]" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function Shell({ children, title, back, right, hideNav }: { children: ReactNode; title?: string; back?: string; right?: ReactNode; hideNav?: boolean }) {
  return (
    <div className="app-shell relative">
      {(title || back || right) && <TopBar title={title} back={back} right={right} />}
      {children}
      {!hideNav && <BottomNav />}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const cls =
    status === "success"
      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
      : status === "failed"
      ? "bg-red-500/15 text-red-400 border border-red-500/30"
      : status === "pending_otp" || status === "pending"
      ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
      : "bg-primary/15 text-primary border border-primary/30";
  const label =
    status === "pending_otp"
      ? "OTP pending"
      : status === "pending"
      ? "Pending"
      : status === "success"
      ? "Success"
      : status === "failed"
      ? "Failed"
      : status;
  return <span className={`pill ${cls}`}>{label}</span>;
}

export function EmptyState({ icon, title, hint, action }: { icon?: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-amber-500/25 bg-card/60 px-5 py-8 text-center">
      {icon && <div className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-500/15 text-[#f3ba2f]">{icon}</div>}
      <p className="text-[15px] font-bold text-amber-50">{title}</p>
      {hint && <p className="max-w-[280px] text-[13px] text-zinc-400">{hint}</p>}
      {action}
    </div>
  );
}
