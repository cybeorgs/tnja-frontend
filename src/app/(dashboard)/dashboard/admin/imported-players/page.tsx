"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, CreditCard, KeyRound, Loader2, Mail, MailX, RefreshCw, Search, Send, UserCheck, Users } from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9000/api";
const auth = (): Record<string, string> => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

interface Job {
  running: boolean;
  startedAt: string | null;
  finishedAt: string | null;
  sent: number;
  failed: number;
  stoppedReason: string | null;
  failures: { name: string; email: string; error: string }[];
}
interface Summary {
  total: number;
  emailable: number;
  sent: number;
  pending: number;
  profileCompleted: number;
  paid: number;
  noEmail: { id: string; fullName: string; username: string; mobile: string | null; club: string | null; district: string | null }[];
  job: Job;
}

/**
 * Super Admin / CEO: imported players get their own username and password by email. New imports are
 * emailed automatically; this page shows progress and sends to anyone not yet emailed.
 */
export default function ImportedPlayersPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(
    () =>
      fetch(`${API_BASE}/admin/imported-players/credentials`, { headers: auth() })
        .then(async (res) => {
          const body = await res.json();
          if (!res.ok) throw new Error(body.error || "Could not load imported players");
          setSummary(body);
          setError("");
        })
        .catch((err: Error) => setError(err.message)),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  // While emails are going out, refresh the counts every few seconds.
  const running = summary?.job.running;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(load, 4000);
    return () => clearInterval(timer);
  }, [running, load]);

  const sendAll = async () => {
    setStarting(true);
    try {
      const res = await fetch(`${API_BASE}/admin/imported-players/credentials/send`, { method: "POST", headers: auth() });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not start sending");
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setStarting(false);
    }
  };

  if (!summary) {
    return error ? (
      <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-600 max-w-xl">
        <AlertCircle size={16} /> {error}
      </div>
    ) : (
      <div className="flex justify-center py-24"><Loader2 className="w-8 h-8 text-[#FF7400] animate-spin" /></div>
    );
  }

  const { job } = summary;
  const pct = summary.emailable ? Math.round((summary.sent / summary.emailable) * 100) : 0;
  const q = query.trim().toLowerCase();
  const noEmail = q
    ? summary.noEmail.filter((p) => [p.fullName, p.username, p.mobile, p.club, p.district].some((v) => v?.toLowerCase().includes(q)))
    : summary.noEmail;

  const tiles = [
    { label: "Imported players", value: summary.total, icon: <Users size={18} />, tone: "text-slate-600 bg-slate-100" },
    { label: "Login emailed", value: summary.sent, icon: <Mail size={18} />, tone: "text-blue-600 bg-blue-50" },
    { label: "Profile completed", value: summary.profileCompleted, icon: <UserCheck size={18} />, tone: "text-violet-600 bg-violet-50" },
    { label: "Membership paid", value: summary.paid, icon: <CreditCard size={18} />, tone: "text-emerald-600 bg-emerald-50" },
  ];

  return (
    <div className="max-w-6xl space-y-6 pb-12">
      <header>
        <h1 className="text-3xl font-black text-slate-900">Imported Players</h1>
        <p className="text-slate-500 mt-1 max-w-3xl">
          Players added by an import get their own username and password by email. After logging in they check their
          details, verify their mobile number by OTP and Aadhaar through DigiLocker, and pay the membership fee before their dashboard opens.
        </p>
      </header>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-600">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl border border-slate-200 bg-white p-5">
            <span className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${t.tone}`}>{t.icon}</span>
            <p className="mt-3 text-3xl font-black text-slate-900 tabular-nums">{t.value}</p>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mt-1">{t.label}</p>
          </div>
        ))}
      </div>

      {/* Sending */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <h2 className="font-bold text-slate-800 flex items-center gap-2"><KeyRound size={18} className="text-[#FF7400]" /> Login emails</h2>
            <p className="text-sm text-slate-500 mt-1">
              {summary.sent} of {summary.emailable} players with an email address have been sent their login.
              {summary.pending > 0 && !job.running && <> <strong className="text-slate-700">{summary.pending}</strong> still to send.</>}
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button onClick={load} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50" aria-label="Refresh">
              <RefreshCw size={16} />
            </button>
            <button onClick={sendAll} disabled={job.running || starting || summary.pending === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#FF7400] px-4 py-2 text-sm font-bold text-white hover:bg-[#E56900] disabled:opacity-50">
              {job.running || starting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              {job.running ? "Sending…" : summary.pending === 0 ? "All sent" : `Send to ${summary.pending} players`}
            </button>
          </div>
        </div>

        <div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-[#FF7400] transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">{pct}%</p>
        </div>

        {(job.running || job.finishedAt) && (
          <p className="text-sm text-slate-600">
            {job.running ? "This run so far: " : "Last run: "}
            <strong className="text-emerald-700">{job.sent} sent</strong>
            {job.failed > 0 && <>, <strong className="text-red-600">{job.failed} failed</strong></>}
            {job.finishedAt && !job.running && <span className="text-slate-400"> · finished {new Date(job.finishedAt).toLocaleString("en-IN")}</span>}
          </p>
        )}
        {job.stoppedReason && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <AlertCircle size={16} className="mt-0.5 shrink-0" /> {job.stoppedReason}
          </div>
        )}
        {job.failures.length > 0 && (
          <details className="rounded-xl border border-slate-200 p-3 text-sm">
            <summary className="cursor-pointer font-bold text-slate-700">Failed emails ({job.failures.length})</summary>
            <ul className="mt-2 space-y-1.5">
              {job.failures.map((f, i) => (
                <li key={i} className="text-slate-600"><strong>{f.name}</strong> · {f.email} — <span className="text-red-600">{f.error}</span></li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-slate-500">These players keep their old login. Correct the email on their profile, then send again.</p>
          </details>
        )}
        {!job.running && summary.pending === 0 && summary.emailable > 0 && (
          <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2 size={16} /> Every player with an email address has their login.</p>
        )}
      </section>

      {/* No email */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-bold text-slate-800 flex items-center gap-2"><MailX size={18} className="text-slate-400" /> No email address ({summary.noEmail.length})</h2>
            <p className="text-sm text-slate-500 mt-1">The import had no email for these players, so they can&apos;t be sent a login. Add their email from Users, then send again.</p>
          </div>
          {summary.noEmail.length > 0 && (
            <div className="relative sm:w-64">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, club, district"
                className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF7400]/40" />
            </div>
          )}
        </div>
        {summary.noEmail.length === 0 ? (
          <p className="text-sm text-slate-500">Every imported player has an email address.</p>
        ) : (
          <div className="overflow-x-auto max-h-[480px] overflow-y-auto rounded-xl border border-slate-100">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Player</th>
                  <th className="px-4 py-2.5">Username</th>
                  <th className="px-4 py-2.5">Mobile</th>
                  <th className="px-4 py-2.5">Club</th>
                  <th className="px-4 py-2.5">District</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {noEmail.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-semibold text-slate-800">{p.fullName}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">{p.username}</td>
                    <td className="px-4 py-2.5 text-slate-600">{p.mobile ?? "—"}</td>
                    <td className="px-4 py-2.5 text-slate-600">{p.club ?? "—"}</td>
                    <td className="px-4 py-2.5 text-slate-600">{p.district ?? "—"}</td>
                  </tr>
                ))}
                {noEmail.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-400">No players match “{query}”.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
