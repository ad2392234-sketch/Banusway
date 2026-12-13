import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/staff";
import { adminDb } from "@/lib/supabase/admin";
import type { PracticeQuestion } from "@/lib/ai/practice-test";
import { PrintButton } from "./PrintButton";

export default async function TestDetail({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: t } = await adminDb()
    .from("practice_tests")
    .select("id, title, difficulty, questions, created_at, chapters(name, subjects(name))")
    .eq("id", id)
    .eq("institute_id", staff.instituteId)
    .maybeSingle();
  if (!t) notFound();
  const qs = t.questions as PracticeQuestion[];
  const ch = t.chapters as unknown as { name: string; subjects: { name: string } | null } | null;

  return (
    <div className="mx-auto max-w-3xl space-y-6 print:max-w-none">
      <div className="flex items-center justify-between print:hidden">
        <Link href="/admin/tests" className="text-sm text-brand-600 hover:underline">← All tests</Link>
        <PrintButton />
      </div>

      <article className="card space-y-5 print:border-0 print:shadow-none">
        <header className="border-b border-gray-200 pb-3 text-center">
          <p className="text-sm font-semibold text-gray-700">{staff.instituteName}</p>
          <h1 className="text-xl font-bold text-gray-900">{t.title}</h1>
          <p className="text-sm text-gray-600">
            {ch?.subjects?.name} › {ch?.name} · <span className="capitalize">{t.difficulty}</span> · {qs.length} questions · +4 / −1
          </p>
          <p className="mt-2 text-left text-sm text-gray-600">Name: ______________________ &nbsp; Roll no.: ________ &nbsp; Batch: ______________</p>
        </header>
        <ol className="space-y-4">
          {qs.map((q, i) => (
            <li key={i} className="break-inside-avoid">
              <p className="text-[15px] text-gray-900"><span className="font-semibold">Q{i + 1}.</span> {q.question}</p>
              <ol className="mt-1 grid gap-x-6 gap-y-0.5 pl-6 text-sm text-gray-800 sm:grid-cols-2">
                {q.options.map((o, j) => <li key={j}>({"ABCD"[j]}) {o}</li>)}
              </ol>
            </li>
          ))}
        </ol>
      </article>

      <article className="card space-y-3 print:break-before-page print:border-0 print:shadow-none">
        <h2 className="text-lg font-bold text-gray-900">Answer key</h2>
        <ol className="space-y-3 text-sm">
          {qs.map((q, i) => (
            <li key={i} className="break-inside-avoid">
              <p>
                <span className="font-semibold">Q{i + 1}: ({q.correct_option})</span>{" "}
                <span className="text-gray-500">
                  · {q.difficulty}
                  {q.origin === "variant" ? " · variant of a bank question" : ""}
                  {q.source_page ? ` · ${q.source_title ?? "Question bank"}, p. ${q.source_page}` : ""}
                </span>
              </p>
              <p className="text-gray-700">{q.solution}</p>
            </li>
          ))}
        </ol>
      </article>
    </div>
  );
}
