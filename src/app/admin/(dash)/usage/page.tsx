import { requireStaff } from "@/lib/auth/staff";
import { adminDb } from "@/lib/supabase/admin";
import { getUsage, type Plan } from "@/lib/plans";

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = Math.min(100, (used / Math.max(1, limit)) * 100);
  const state = pct >= 100 ? { bar: "bg-red-600", text: "Limit reached", cls: "text-red-700" } : pct >= 80 ? { bar: "bg-amber-500", text: "Nearly used up", cls: "text-amber-700" } : { bar: "bg-[#257de0]", text: "", cls: "" };
  return (
    <div className="card">
      <div className="flex items-baseline justify-between">
        <p className="text-sm text-gray-600">{label}</p>
        {state.text && <p className={`text-xs font-semibold ${state.cls}`}>⚠ {state.text}</p>}
      </div>
      <p className="mt-1 text-3xl font-bold text-gray-900 tabular-nums">
        {used.toLocaleString("en-IN")} <span className="text-base font-medium text-gray-500">of {limit.toLocaleString("en-IN")}</span>
      </p>
      <div className="mt-3 h-2 rounded-full bg-gray-100" role="meter" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used} aria-label={label}>
        <div className={`h-2 rounded-full ${state.bar}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default async function UsagePage() {
  const staff = await requireStaff({ ownerOnly: true });
  const db = adminDb();
  const usage = await getUsage(staff.instituteId);
  const since = usage.periodStart.toISOString();
  const [{ data: plans }, { data: doubts }, { data: batches }] = await Promise.all([
    db.from("plans").select("*").order("price_inr_per_month"),
    db.from("doubts").select("batch_id, status").eq("institute_id", staff.instituteId).gte("created_at", since).limit(100000),
    db.from("batches").select("id, name").eq("institute_id", staff.instituteId),
  ]);
  const perBatch = (batches ?? []).map((b) => {
    const rows = (doubts ?? []).filter((d) => d.batch_id === b.id);
    return { name: b.name, total: rows.length, flagged: rows.filter((d) => d.status !== "answered").length };
  }).sort((a, b) => b.total - a.total);
  const daysLeft = Math.ceil((usage.periodEnd.getTime() - Date.now()) / 86400000);
  const fmtDate = (d: Date) => d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Usage and plan</h1>
        <p className="text-sm text-gray-600">
          {usage.plan.name} plan · current period {fmtDate(usage.periodStart)} to {fmtDate(new Date(usage.periodEnd.getTime() - 1))} ({daysLeft} days left). Limits reset on the 1st of every month.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Meter label="Doubts answered this month" used={usage.doubts} limit={usage.plan.monthly_doubt_limit} />
        <Meter label="Practice tests this month" used={usage.tests} limit={usage.plan.monthly_test_limit} />
        <div className="card">
          <p className="text-sm text-gray-600">AI tokens this month</p>
          <p className="mt-1 text-3xl font-bold text-gray-900 tabular-nums">{((usage.inputTokens + usage.outputTokens) / 1000).toFixed(1)}k</p>
          <p className="mt-2 text-xs text-gray-500">{usage.inputTokens.toLocaleString("en-IN")} in · {usage.outputTokens.toLocaleString("en-IN")} out</p>
        </div>
      </div>

      <section className="card p-0">
        <h2 className="border-b border-gray-100 px-5 py-3 font-semibold text-gray-900">Doubts by batch this month</h2>
        <table className="w-full text-left text-sm">
          <thead className="text-gray-600"><tr><th className="px-5 py-2 font-medium">Batch</th><th className="px-5 py-2 text-right font-medium">Doubts</th><th className="px-5 py-2 text-right font-medium">Sent to teachers</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {perBatch.map((b) => (
              <tr key={b.name}><td className="px-5 py-2">{b.name}</td><td className="px-5 py-2 text-right tabular-nums">{b.total}</td><td className="px-5 py-2 text-right tabular-nums">{b.flagged}</td></tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-3 font-semibold text-gray-900">Plans</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {((plans ?? []) as Plan[]).map((p) => (
            <div key={p.id} className={`card ${p.id === usage.plan.id ? "border-brand-500 ring-2 ring-brand-100" : ""}`}>
              <p className="font-semibold text-gray-900">{p.name} {p.id === usage.plan.id && <span className="badge ml-1 bg-brand-50 text-brand-700">Current</span>}</p>
              <p className="mt-1 text-2xl font-bold text-gray-900">{p.price_inr_per_month ? `₹${p.price_inr_per_month.toLocaleString("en-IN")}` : "Free"}<span className="text-sm font-medium text-gray-500">{p.price_inr_per_month ? " / month" : ""}</span></p>
              <ul className="mt-2 space-y-0.5 text-sm text-gray-700">
                <li>{p.monthly_doubt_limit.toLocaleString("en-IN")} doubts / month</li>
                <li>{p.monthly_test_limit.toLocaleString("en-IN")} practice tests / month</li>
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-gray-600">To change plan, contact DoubtDesk support. (Online payments are not part of this MVP.)</p>
      </section>
    </div>
  );
}
