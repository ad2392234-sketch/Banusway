import { requireStaff } from "@/lib/auth/staff";
import { adminDb } from "@/lib/supabase/admin";
import { Markdown } from "@/components/Markdown";
import { deleteTeacherAnswer } from "../../actions";
import { istTime } from "@/lib/format";

export default async function KnowledgePage() {
  const staff = await requireStaff();
  const { data } = await adminDb()
    .from("teacher_answers")
    .select("id, question, answer, teacher_name, created_at, chapters(name)")
    .eq("institute_id", staff.instituteId)
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Saved teacher answers</h1>
        <p className="text-sm text-gray-600">The AI looks these up first for similar doubts and follows them closely. Remove any you don&apos;t want reused.</p>
      </div>
      {(data ?? []).length === 0 && <p className="card text-sm text-gray-500">None yet. Answer a flagged doubt and keep &quot;Reuse this answer&quot; ticked.</p>}
      {(data ?? []).map((t) => (
        <div key={t.id} className="card space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
            <span>{(t.chapters as unknown as { name: string } | null)?.name ?? "Unclassified"}</span>
            <span>· {t.teacher_name}</span>
            <span>· {istTime(t.created_at)}</span>
            <form action={deleteTeacherAnswer} className="ml-auto">
              <input type="hidden" name="id" value={t.id} />
              <button className="text-gray-400 hover:text-red-700">Remove</button>
            </form>
          </div>
          <p className="text-sm font-medium text-gray-900">{t.question}</p>
          <div className="rounded-lg bg-gray-50 p-3"><Markdown>{t.answer}</Markdown></div>
        </div>
      ))}
    </div>
  );
}
