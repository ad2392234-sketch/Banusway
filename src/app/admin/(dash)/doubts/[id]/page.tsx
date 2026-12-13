import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/staff";
import { adminDb } from "@/lib/supabase/admin";
import { loadChapterOptions } from "@/lib/institute";
import { istTime, STATUS_LABEL } from "@/lib/format";
import { Markdown } from "@/components/Markdown";
import { answerDoubt } from "../../../actions";
import { ActionForm } from "@/components/ActionForm";
import type { Citation } from "@/lib/ai/doubt-pipeline";

export default async function DoubtDetail({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = adminDb();
  const { data: d } = await db
    .from("doubts")
    .select("*, students(name, roll_no), batches(name)")
    .eq("id", id)
    .eq("institute_id", staff.instituteId)
    .maybeSingle();
  if (!d) notFound();

  const [chapters, imageRes, answeredByRes, history] = await Promise.all([
    loadChapterOptions(staff.instituteId),
    d.image_path ? db.storage.from("doubt-images").createSignedUrl(d.image_path, 3600) : Promise.resolve({ data: null }),
    d.answered_by ? db.from("staff").select("full_name").eq("user_id", d.answered_by).maybeSingle() : Promise.resolve({ data: null }),
    db.from("doubts").select("id, question_text, status, created_at").eq("institute_id", staff.instituteId).eq("student_id", d.student_id).neq("id", id).order("created_at", { ascending: false }).limit(5),
  ]);
  const st = STATUS_LABEL[d.status];
  const citations = (d.citations ?? []) as Citation[];
  const student = d.students as { name: string; roll_no: string } | null;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <Link href="/admin/doubts" className="text-sm text-brand-600 hover:underline">← All doubts</Link>
        <div className="card space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
            <span className={`badge ${st.cls}`}>{st.label}</span>
            <span className="font-medium text-gray-900">{student?.name}</span>
            <span>Roll {student?.roll_no}</span>
            <span>· {(d.batches as { name: string } | null)?.name}</span>
            <span className="ml-auto">{istTime(d.created_at)}</span>
          </div>
          {d.flag_reason && d.status === "flagged" && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Flagged: {d.flag_reason}</p>}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Student asked</p>
            {imageRes.data?.signedUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <a href={imageRes.data.signedUrl} target="_blank"><img src={imageRes.data.signedUrl} alt="Question photo" className="mt-2 max-h-80 rounded-lg ring-1 ring-gray-200" /></a>
            )}
            {d.question_text && <p className="mt-1 whitespace-pre-wrap text-gray-900">{d.question_text}</p>}
          </div>
          {d.interpreted_question && d.interpreted_question !== d.question_text && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">AI understood it as</p>
              <p className="mt-1 text-sm text-gray-700">{d.interpreted_question}</p>
            </div>
          )}
          <p className="text-xs text-gray-500">Language: {d.language ?? "-"} · Model: {d.model ?? "-"} · Tokens: {d.input_tokens} in / {d.output_tokens} out</p>
        </div>

        {d.ai_answer && (
          <div className="card">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">AI reply</p>
            <Markdown>{d.ai_answer}</Markdown>
            {citations.length > 0 && (
              <ul className="mt-2 space-y-0.5 border-t border-gray-100 pt-2 text-xs text-gray-600">
                {citations.map((c) => (
                  <li key={c.label}>
                    {c.type === "material" ? `${c.subject} › ${c.chapter} · ${c.materialTitle}, p. ${c.page}` : `Teacher's saved answer (${c.teacherName})`}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {d.teacher_answer && (
          <div className="card border-emerald-200 bg-emerald-50/40">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Teacher&apos;s reply {answeredByRes.data ? `· ${answeredByRes.data.full_name}` : ""} {d.answered_at ? `· ${istTime(d.answered_at)}` : ""}
            </p>
            <Markdown>{d.teacher_answer}</Markdown>
          </div>
        )}

        <div className="card">
          <h2 className="font-semibold text-gray-900">{d.teacher_answer ? "Update your reply" : "Reply as teacher"}</h2>
          <p className="mb-3 text-sm text-gray-600">The student sees this in their chat. Markdown works (**bold**, numbered lists).</p>
          <ActionForm action={answerDoubt} submitLabel="Send reply" pendingLabel="Sending..." className="space-y-3" resetOnSuccess={false}>
            <input type="hidden" name="doubtId" value={d.id} />
            <textarea name="answer" rows={9} className="input font-mono text-[13px]" defaultValue={d.teacher_answer ?? ""} placeholder={"Concept: ...\n1. ...\n2. ...\n**Answer: ...**"} required />
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Chapter</label>
                <select name="chapterId" defaultValue={d.chapter_id ?? ""} className="input">
                  <option value="">Unclassified</option>
                  {chapters.map((c) => <option key={c.id} value={c.id}>{c.subject} › {c.name}</option>)}
                </select>
              </div>
              <label className="flex items-center gap-2 self-end pb-2 text-sm text-gray-700">
                <input type="checkbox" name="saveForReuse" defaultChecked className="h-4 w-4" />
                Reuse this answer for similar doubts
              </label>
            </div>
          </ActionForm>
        </div>
      </div>

      <aside className="space-y-4">
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-900">Recent doubts from {student?.name?.split(" ")[0]}</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {(history.data ?? []).map((h) => (
              <li key={h.id}>
                <Link href={`/admin/doubts/${h.id}`} className="line-clamp-2 text-gray-700 hover:text-brand-700">{h.question_text || "(photo)"}</Link>
                <span className="text-xs text-gray-500">{STATUS_LABEL[h.status].label} · {istTime(h.created_at)}</span>
              </li>
            ))}
            {(history.data ?? []).length === 0 && <li className="text-gray-500">No other doubts.</li>}
          </ul>
        </div>
      </aside>
    </div>
  );
}
