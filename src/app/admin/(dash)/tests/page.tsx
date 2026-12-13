import Link from "next/link";
import { requireStaff } from "@/lib/auth/staff";
import { adminDb } from "@/lib/supabase/admin";
import { loadChapterOptions } from "@/lib/institute";
import { getUsage } from "@/lib/plans";
import { istTime } from "@/lib/format";
import { TestGenerator } from "./TestGenerator";

export default async function TestsPage() {
  const staff = await requireStaff();
  const db = adminDb();
  const [chapters, usage, { data: tests }, { data: banks }] = await Promise.all([
    loadChapterOptions(staff.instituteId),
    getUsage(staff.instituteId),
    db.from("practice_tests").select("id, title, difficulty, questions, created_at, chapters(name)").eq("institute_id", staff.instituteId).order("created_at", { ascending: false }).limit(50),
    db.from("materials").select("chapter_id").eq("institute_id", staff.instituteId).eq("kind", "question_bank").eq("status", "ready"),
  ]);
  const withBank = new Set((banks ?? []).map((b) => b.chapter_id));
  const left = Math.max(0, usage.plan.monthly_test_limit - usage.tests);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Practice tests</h1>
        <p className="text-sm text-gray-600">Built from your uploaded question banks, with an answer key. {left} of {usage.plan.monthly_test_limit} tests left this month.</p>
      </div>
      <div className="card">
        <h2 className="mb-3 font-semibold text-gray-900">Generate a test</h2>
        <TestGenerator chapters={chapters.map((c) => ({ id: c.id, label: `${c.subject} › ${c.name}`, hasBank: withBank.has(c.id) }))} disabled={left === 0} />
      </div>
      <div className="card p-0">
        <h2 className="border-b border-gray-100 px-5 py-3 font-semibold text-gray-900">Generated tests</h2>
        {(tests ?? []).length === 0 && <p className="p-5 text-sm text-gray-500">No tests yet.</p>}
        <ul className="divide-y divide-gray-100">
          {(tests ?? []).map((t) => (
            <li key={t.id}>
              <Link href={`/admin/tests/${t.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm hover:bg-gray-50">
                <span className="font-medium text-gray-900">{t.title}</span>
                <span className="text-gray-500">{(t.chapters as unknown as { name: string } | null)?.name}</span>
                <span className="badge bg-gray-100 capitalize text-gray-700">{t.difficulty}</span>
                <span className="text-gray-500">{(t.questions as unknown[]).length} questions</span>
                <span className="ml-auto text-gray-500">{istTime(t.created_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
