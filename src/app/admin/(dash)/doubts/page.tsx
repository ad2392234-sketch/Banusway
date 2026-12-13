import Link from "next/link";
import { requireStaff } from "@/lib/auth/staff";
import { adminDb } from "@/lib/supabase/admin";
import { loadChapterOptions } from "@/lib/institute";
import { safeSearch, STATUS_LABEL, istTime } from "@/lib/format";

const PAGE_SIZE = 40;

type Row = {
  id: string;
  question_text: string;
  interpreted_question: string | null;
  image_path: string | null;
  status: string;
  flag_reason: string | null;
  created_at: string;
  language: string | null;
  chapter_id: string | null;
  students: { name: string; roll_no: string } | null;
  batches: { name: string } | null;
};

export default async function DoubtsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const staff = await requireStaff();
  const sp = await searchParams;
  const status = sp.status ?? "flagged";
  const chapter = sp.chapter ?? "";
  const batch = sp.batch ?? "";
  const student = safeSearch(sp.student ?? "");
  const text = safeSearch(sp.q ?? "");
  const page = Math.max(1, Number(sp.page ?? 1) || 1);

  const db = adminDb();
  const [chapters, { data: batches }] = await Promise.all([
    loadChapterOptions(staff.instituteId),
    db.from("batches").select("id, name").eq("institute_id", staff.instituteId).order("created_at"),
  ]);

  let query = db
    .from("doubts")
    .select(`id, question_text, interpreted_question, image_path, status, flag_reason, created_at, language, chapter_id, students${student ? "!inner" : ""}(name, roll_no), batches(name)`, { count: "exact" })
    .eq("institute_id", staff.instituteId)
    .order("created_at", { ascending: status === "flagged" }) // oldest flagged first: they have waited longest
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (status !== "all") query = query.eq("status", status);
  if (chapter === "none") query = query.is("chapter_id", null);
  else if (chapter) query = query.eq("chapter_id", chapter);
  if (batch) query = query.eq("batch_id", batch);
  if (student) query = query.or(`name.ilike.%${student}%,roll_no.ilike.%${student}%`, { referencedTable: "students" });
  if (text) query = query.or(`question_text.ilike.%${text}%,interpreted_question.ilike.%${text}%`);

  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Row[];
  const chapterName = new Map(chapters.map((c) => [c.id, `${c.subject} › ${c.name}`]));
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const qs = (over: Record<string, string | number>) => {
    const p = new URLSearchParams({ status, chapter, batch, student: sp.student ?? "", q: sp.q ?? "", page: String(page), ...Object.fromEntries(Object.entries(over).map(([k, v]) => [k, String(v)])) });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    return `?${p}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Student doubts</h1>
          <p className="text-sm text-gray-600">Answer flagged doubts here. Your answers are reused when a similar doubt comes in.</p>
        </div>
        <div className="flex gap-1 rounded-lg bg-gray-100 p-1 text-sm">
          {[["flagged", "Needs teacher"], ["all", "All"], ["answered", "AI answered"], ["teacher_answered", "Teacher answered"]].map(([v, label]) => (
            <Link key={v} href={qs({ status: v, page: 1 })} className={`rounded-md px-3 py-1.5 font-medium ${status === v ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}>
              {label}
            </Link>
          ))}
        </div>
      </div>

      <form className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5" method="get">
        <input type="hidden" name="status" value={status} />
        <select name="chapter" defaultValue={chapter} className="input">
          <option value="">All chapters</option>
          {chapters.map((c) => <option key={c.id} value={c.id}>{c.subject} › {c.name}</option>)}
          <option value="none">Unclassified</option>
        </select>
        <select name="batch" defaultValue={batch} className="input">
          <option value="">All batches</option>
          {(batches ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <input name="student" defaultValue={sp.student ?? ""} className="input" placeholder="Student name or roll no." />
        <input name="q" defaultValue={sp.q ?? ""} className="input" placeholder="Words in the question" />
        <div className="flex gap-2">
          <button className="btn-primary flex-1">Search</button>
          <Link href={`?status=${status}`} className="btn-secondary">Clear</Link>
        </div>
      </form>

      <p className="text-sm text-gray-600">{count ?? 0} doubt{count === 1 ? "" : "s"}</p>

      <div className="card divide-y divide-gray-100 p-0">
        {rows.length === 0 && <p className="p-6 text-center text-sm text-gray-500">{status === "flagged" ? "No doubts are waiting for a teacher." : "No doubts match these filters."}</p>}
        {rows.map((d) => {
          const st = STATUS_LABEL[d.status];
          return (
            <Link key={d.id} href={`/admin/doubts/${d.id}`} className="block px-4 py-3 hover:bg-gray-50">
              <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                <span className={`badge ${st.cls}`}>{st.label}</span>
                <span className="font-medium text-gray-700">{d.students?.name}</span>
                <span>Roll {d.students?.roll_no}</span>
                <span>· {d.batches?.name}</span>
                <span>· {d.chapter_id ? chapterName.get(d.chapter_id) : "Unclassified"}</span>
                {d.image_path && <span className="badge bg-gray-100 text-gray-600">photo</span>}
                <span className="ml-auto">{istTime(d.created_at)}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-gray-900">{d.question_text || d.interpreted_question || "(photo only)"}</p>
              {d.status === "flagged" && d.flag_reason && <p className="mt-0.5 text-xs text-amber-700">{d.flag_reason}</p>}
            </Link>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          {page > 1 && <Link className="btn-secondary" href={qs({ page: page - 1 })}>Previous</Link>}
          <span className="text-gray-600">Page {page} of {totalPages}</span>
          {page < totalPages && <Link className="btn-secondary" href={qs({ page: page + 1 })}>Next</Link>}
        </div>
      )}
    </div>
  );
}
