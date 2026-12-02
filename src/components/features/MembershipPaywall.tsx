"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, CreditCard, IdCard, Loader2, ShieldCheck, Trophy } from "lucide-react";
import { payMembershipFee } from "@/lib/membershipPayment";
import OnboardingShell from "./onboarding/OnboardingShell";

/**
 * Full-screen page shown instead of the dashboard to a player whose membership fee is unpaid.
 * Nothing else in the dashboard is reachable until the fee is paid.
 */
export default function MembershipPaywall({ name, fee, playerId, imported = false, onPaid }: {
  name: string;
  fee: number;
  playerId?: string;
  /** Imported players reach this after completing their profile, so they see the step indicator */
  imported?: boolean;
  /** Called when the payment is received but awaiting bank confirmation, so the caller can re-check */
  onPaid: () => void;
}) {
  const [paying, setPaying] = useState(false);
  const [notice, setNotice] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const firstName = name.split(" ")[0] || name;

  const pay = async () => {
    setPaying(true);
    setNotice(null);
    await payMembershipFee({
      onPending: (text) => { setNotice({ text, type: "success" }); onPaid(); },
      onError: (text) => setNotice({ text, type: "error" }),
    });
    setPaying(false);
  };

  const benefits = [
    { icon: <IdCard size={18} />, text: "Your permanent TNJA Player ID" },
    { icon: <Trophy size={18} />, text: "Register for district, zonal and state tournaments" },
    { icon: <ShieldCheck size={18} />, text: "Access to your dashboard, match history and rankings" },
  ];

  return (
    <OnboardingShell step={1} showSteps={imported}>
      <div className="w-full max-w-lg self-start sm:self-center bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-900/5 p-6 sm:p-10">
        <div className="w-14 h-14 rounded-2xl bg-orange-50 text-[#FF7400] flex items-center justify-center mb-6">
          <CreditCard size={28} />
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900">Complete your membership</h1>
        <p className="text-slate-500 mt-2">
          {imported
            ? <>Thanks {firstName}, your details are saved. Pay the membership fee to activate your account.</>
            : <>Hi {firstName}, your application is approved. Pay the membership fee to activate your account.</>}
        </p>
        {playerId && (
          <p className="text-sm text-slate-500 mt-3">
            {imported ? "Username" : "Temporary ID"}: <span className="font-mono font-semibold text-slate-700">{playerId}</span>
          </p>
        )}

        <div className="mt-6 flex items-baseline justify-between rounded-2xl bg-slate-50 border border-slate-200 px-5 py-4">
          <span className="text-sm font-bold text-slate-500 uppercase tracking-wide">Membership fee</span>
          <span className="text-3xl font-black text-slate-900">₹{fee}</span>
        </div>

        <ul className="mt-6 space-y-3">
          {benefits.map((b) => (
            <li key={b.text} className="flex items-center gap-3 text-sm text-slate-700">
              <span className="w-8 h-8 shrink-0 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">{b.icon}</span>
              {b.text}
            </li>
          ))}
        </ul>

        {notice && (
          <div className={`mt-6 flex items-start gap-2 p-3 rounded-lg border text-sm font-semibold ${notice.type === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-red-50 border-red-200 text-red-600"}`}>
            {notice.type === "success" ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <AlertCircle size={16} className="mt-0.5 shrink-0" />}
            <span>{notice.text}</span>
          </div>
        )}

        <button onClick={pay} disabled={paying}
          className="mt-8 w-full py-4 bg-[#FF7400] hover:bg-[#E56900] text-white rounded-xl font-bold text-lg shadow-lg shadow-orange-500/20 flex items-center justify-center gap-2 disabled:opacity-70 transition-colors">
          {paying ? <><Loader2 size={20} className="animate-spin" /> Processing…</> : <><CreditCard size={20} /> Pay ₹{fee} now</>}
        </button>
        <p className="text-xs text-slate-400 text-center mt-3">Secure payment by Razorpay. A receipt is emailed to you once the payment is confirmed.</p>
      </div>
    </OnboardingShell>
  );
}
