import { requireStaff } from "@/lib/auth/staff";
import { adminDb } from "@/lib/supabase/admin";
import { createChapter, createSubject, deleteMaterial } from "../../actions";
import { ActionForm } from "@/components/ActionForm";
import { UploadForm } from "./UploadForm";
import { RetryButton } from "./RetryButton";
import { embeddingsEnabled } from "@/lib/rag/embeddings";

type MaterialRow = { id: string; chapter_id: string; kind: string; title: string; status: string; error: string | null; page_count: number | null; chunk_count: number; created_at: string };

const STATUS_STYLE: Record<string, string> = {
  ready: "bg-emerald-50 text-emerald-700",
  processing: "bg-blue-50 text-blue-700",
  uploading: "bg-gray-100 text-gray-600",
  failed: "bg-red-50 text-red-700",
};

export default async function MaterialsPage() {
  const staff = await requireStaff();
  const db = adminDb();
  const [{ data: subjects }, { data: chapters }, { data: materials }] = await Promise.all([
    db.from("subjects").select("id, name").eq("institute_id", staff.instituteId).order("name"),
    db.from("chapters").select("id, name, subject_id, position").eq("institute_id", staff.instituteId).order("position"),
    db.from("materials").select("id, chapter_id, kind, title, status, error, page_count, chunk_count, created_at").eq("institute_id", staff.instituteId).order("created_at"),
  ]);

  const chapterOptions = (chapters ?? []).map((c) => ({
    id: c.id,
    label: `${subjects?.find((s) => s.id === c.subject_id)?.name ?? ""} › ${c.name}`,
  }));
  const bySubject = (subjects ?? []).map((s) => ({
    ...s,
    chapters: (chapters ?? []).filter((c) => c.subject_id === s.id).map((c) => ({
      ...c,
      materials: ((materials ?? []) as MaterialRow[]).filter((m) => m.chapter_id === c.id),
    })),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Study material</h1>
        <p className="text-sm text-gray-600">
          Organised as subject › chapter. Answers are generated only from what you upload here.
          {!embeddingsEnabled() && " Search mode: keyword (add a VOYAGE_API_KEY for semantic search)."}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="mb-3 font-semibold text-gray-900">Upload a PDF</h2>
          {chapterOptions.length === 0 ? (
            <p className="text-sm text-gray-600">Add a subject and a chapter first.</p>
          ) : (
            <UploadForm chapters={chapterOptions} />
          )}
        </div>
        <div className="space-y-4">
          <div className="card">
            <h2 className="mb-3 font-semibold text-gray-900">Add subject</h2>
            <ActionForm action={createSubject} submitLabel="Add subject" className="space-y-3">
              <input name="name" className="input" placeholder="e.g. Physics" required />
            </ActionForm>
          </div>
          <div className="card">
            <h2 className="mb-3 font-semibold text-gray-900">Add chapter</h2>
            <ActionForm action={createChapter} submitLabel="Add chapter" className="space-y-3">
              <select name="subjectId" className="input" required defaultValue="">
                <option value="" disabled>Subject</option>
                {(subjects ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <input name="name" className="input" placeholder="e.g. Laws of Motion" required />
            </ActionForm>
          </div>
        </div>
      </div>

      {bySubject.map((s) => (
        <section key={s.id} className="card">
          <h2 className="text-lg font-semibold text-gray-900">{s.name}</h2>
          {s.chapters.length === 0 && <p className="mt-2 text-sm text-gray-500">No chapters yet.</p>}
          <div className="mt-3 divide-y divide-gray-100">
            {s.chapters.map((c) => (
              <div key={c.id} className="py-3">
                <p className="font-medium text-gray-800">{c.name}</p>
                {c.materials.length === 0 ? (
                  <p className="text-sm text-gray-500">No PDFs uploaded.</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {c.materials.map((m) => (
                      <li key={m.id} className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="badge bg-gray-100 text-gray-700">{m.kind === "notes" ? "Notes" : "Question bank"}</span>
                        <span className="text-gray-800">{m.title}</span>
                        <span className={`badge ${STATUS_STYLE[m.status]}`}>{m.status}</span>
                        {m.status === "ready" && <span className="text-gray-500">{m.page_count} pages · {m.chunk_count} chunks</span>}
                        {m.error && <span className="text-red-700">{m.error}</span>}
                        {(m.status === "failed" || m.status === "uploading") && <RetryButton materialId={m.id} />}
                        <form action={deleteMaterial} className="ml-auto">
                          <input type="hidden" name="id" value={m.id} />
                          <button className="text-xs text-gray-400 hover:text-red-700">Delete</button>
                        </form>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
