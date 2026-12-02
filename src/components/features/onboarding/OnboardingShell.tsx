"use client";

import Image from "next/image";
import { Check, LogOut } from "lucide-react";
import { TNJA_LOGO, TNJA_LOGO_HEIGHT, TNJA_LOGO_WIDTH } from "@/constants/brand";
import { logoutToLogin } from "@/lib/membershipPayment";

const STEPS = ["Your details", "Membership fee", "Dashboard"];

/**
 * Full-screen frame for the steps a player must finish before the dashboard opens
 * (imported players: complete profile → pay; everyone unpaid: pay). Only Log out leaves it.
 */
export default function OnboardingShell({ step, showSteps = true, children }: {
  /** 0 = details, 1 = payment */
  step: number;
  /** Players who registered themselves only have the payment step, so the stepper is hidden for them */
  showSteps?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-white flex flex-col">
      <header className="flex items-center justify-between gap-3 px-4 sm:px-8 py-4 bg-white border-b border-slate-200">
        <div className="flex items-center gap-3 min-w-0">
          <Image src={TNJA_LOGO} alt="TNJA" width={TNJA_LOGO_WIDTH} height={TNJA_LOGO_HEIGHT} className="h-10 w-auto shrink-0" priority />
          <div className="leading-tight min-w-0">
            <p className="text-xs sm:text-sm font-black text-slate-900 truncate">TAMIL NADU JUDO</p>
            <p className="text-[10px] sm:text-xs font-bold text-[#FF7400] truncate">ASSOCIATION 329/2017</p>
          </div>
        </div>
        <button onClick={logoutToLogin}
          className="shrink-0 inline-flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg border border-slate-200 text-slate-600 text-sm font-bold hover:bg-slate-50">
          <LogOut size={16} /> Log out
        </button>
      </header>

      {showSteps && (
        <ol className="flex items-center justify-center gap-2 sm:gap-3 px-4 pt-8" aria-label="Steps">
          {STEPS.map((label, i) => {
            const done = i < step;
            const current = i === step;
            return (
              <li key={label} className="flex items-center gap-2 sm:gap-3" aria-current={current ? "step" : undefined}>
                {i > 0 && <span className={`h-px w-6 sm:w-12 ${done || current ? "bg-[#FF7400]" : "bg-slate-300"}`} />}
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${done ? "bg-emerald-500 text-white" : current ? "bg-[#FF7400] text-white" : "bg-slate-200 text-slate-500"}`}>
                  {done ? <Check size={14} strokeWidth={3} /> : i + 1}
                </span>
                <span className={`hidden sm:inline text-sm font-bold ${current ? "text-slate-900" : "text-slate-400"}`}>{label}</span>
              </li>
            );
          })}
        </ol>
      )}

      <main className="flex-1 flex justify-center px-4 py-8">{children}</main>
    </div>
  );
}
