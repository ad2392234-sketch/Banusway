import { requireStaff } from "@/lib/auth/staff";
import { adminDb } from "@/lib/supabase/admin";
import { weeklyTopics } from "@/lib/insights";
import { TopicChart } from "@/components/TopicChart";

export default async function InsightsPage() {
  const staff = await requireStaff();
  const db = adminDb();
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const [rows, langRes] = await Promise.all([
    weeklyTopics(staff.instituteId),
    db.from("doubts").select("language, created_at").eq("institute_id", staff.instituteId).gte("created_at", since),
  ]);
  const doubts = langRes.data ?? [];
  const total = doubts.length;
  const flagged = rows.reduce((n, r) => n + r.flagged, 0);
  // Late night = 10 pm to 6 am IST, when no teacher is available.
  const lateNight = doubts.filter((d) => {
    const h = Number(new Date(d.created_at).toLocaleString("en-US", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false })) % 24;
    return h >= 22 || h < 6;
  }).length;
  const langs = ["english", "hinglish", "hindi"].map((l) => ({ l, n: doubts.filter((d) => d.language === l).length }));

  const tiles = [
    { label: "Doubts in the last 7 days", value: String(total) },
    { label: "Answered by AI from your notes", value: total ? `${Math.round(((total - flagged) / total) * 100)}%` : "-" },
    { label: "Asked between 10 pm and 6 am", value: String(lateNight) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Insights</h1>
        <p className="text-sm text-gray-600">Where students are struggling, so classes and revision can focus there.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {tiles.map((t) => (
          <div key={t.label} className="card">
            <p className="text-sm text-gray-600">{t.label}</p>
            <p className="mt-1 text-3xl font-bold text-gray-900 tabular-nums">{t.value}</p>
          </div>
        ))}
      </div>
      <section className="card">
        <h2 className="font-semibold text-gray-900">Most asked topics this week</h2>
        <p className="mb-3 text-sm text-gray-600">Doubts per chapter in the last 7 days. Click a chapter to read its doubts.</p>
        <TopicChart rows={rows} />
      </section>
      <section className="card">
        <h2 className="font-semibold text-gray-900">Languages students used</h2>
        <p className="mt-2 text-sm text-gray-700">
          {langs.map((x, i) => (
            <span key={x.l}>{i > 0 && " · "}<span className="capitalize">{x.l}</span> <span className="font-semibold tabular-nums">{x.n}</span></span>
          ))}
        </p>
      </section>
    </div>
  );
}
