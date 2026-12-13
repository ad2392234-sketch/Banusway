import Link from "next/link";
import { requireStaff } from "@/lib/auth/staff";
import { adminDb } from "@/lib/supabase/admin";
import { weeklyTopics } from "@/lib/insights";
import { TopicChart } from "@/components/TopicChart";

export default async function Overview() {
  const staff = await requireStaff();
  const db = adminDb();
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const scoped = (t: string) => db.from(t).select("id", { count: "exact", head: true }).eq("institute_id", staff.instituteId);

  const [topics, students, doubtsWeek, flagged, materials, batches] = await Promise.all([
    weeklyTopics(staff.instituteId),
    scoped("students"),
    scoped("doubts").gte("created_at", weekAgo),
    scoped("doubts").eq("status", "flagged"),
    scoped("materials").eq("status", "ready"),
    scoped("batches"),
  ]);

  const stats = [
    { label: "Doubts this week", value: doubtsWeek.count ?? 0 },
    { label: "Waiting for a teacher", value: flagged.count ?? 0, href: "/admin/doubts", alert: (flagged.count ?? 0) > 0 },
    { label: "Students signed up", value: students.count ?? 0 },
    { label: "PDFs ready", value: materials.count ?? 0, href: "/admin/materials" },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Welcome, {staff.fullName.split(" ")[0]}</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => {
          const body = (
            <div className={`card h-full ${s.alert ? "border-amber-300 bg-amber-50" : ""}`}>
              <p className="text-sm text-gray-600">{s.label}</p>
              <p className="mt-1 text-3xl font-bold text-gray-900 tabular-nums">{s.value}</p>
            </div>
          );
          return s.href ? <Link key={s.label} href={s.href}>{body}</Link> : <div key={s.label}>{body}</div>;
        })}
      </div>

      <section className="card">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold text-gray-900">Most asked topics this week</h2>
          <Link href="/admin/insights" className="text-sm text-brand-600 hover:underline">All insights</Link>
        </div>
        <div className="mt-2"><TopicChart rows={topics.slice(0, 5)} /></div>
      </section>

      {((materials.count ?? 0) === 0 || (batches.count ?? 0) === 0) && (
        <div className="card">
          <h2 className="font-semibold text-gray-900">Get started</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-gray-700">
            <li><Link href="/admin/materials" className="text-brand-600 hover:underline">Add subjects and chapters, then upload chapter PDFs</Link></li>
            <li><Link href="/admin/batches" className="text-brand-600 hover:underline">Create a batch and share its access code with students</Link></li>
            <li><Link href="/admin/settings" className="text-brand-600 hover:underline">Describe your teachers&apos; answer style</Link></li>
          </ol>
        </div>
      )}
    </div>
  );
}
