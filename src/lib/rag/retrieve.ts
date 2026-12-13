import "server-only";
import { adminDb } from "@/lib/supabase/admin";
import { embed, toPgVector } from "./embeddings";

export type Source =
  | {
      label: string; // S1, S2...
      type: "material";
      kind: "notes" | "question_bank";
      materialId: string;
      materialTitle: string;
      chapterId: string;
      chapterName: string;
      subjectName: string;
      page: number;
      content: string;
    }
  | {
      label: string; // T1, T2...
      type: "teacher";
      teacherAnswerId: string;
      chapterId: string | null;
      chapterName: string | null;
      teacherName: string;
      question: string;
      content: string;
    };

type ChunkRow = { id: number; material_id: string; chapter_id: string; kind: "notes" | "question_bank"; page_number: number; content: string; score: number };
type TeacherRow = { id: string; chapter_id: string | null; question: string; answer: string; teacher_name: string | null; score: number };

/**
 * Hybrid search over the institute's own material and saved teacher answers.
 * Several query phrasings are searched and merged, so a Hinglish doubt that
 * Claude rewrote into English queries still finds the right notes.
 */
export async function retrieveSources(opts: {
  instituteId: string;
  queries: string[];
  kinds?: ("notes" | "question_bank")[];
  chapterId?: string | null;
  limit?: number;
  includeTeacherAnswers?: boolean;
}): Promise<Source[]> {
  const db = adminDb();
  const queries = opts.queries.map((q) => q.trim()).filter(Boolean).slice(0, 4);
  if (queries.length === 0) return [];
  const limit = opts.limit ?? 8;

  const vectors = await embed(queries, "query").catch((e) => {
    console.error("Query embedding failed; using keyword search only", e);
    return null;
  });

  const chunkResults = await Promise.all(
    queries.map((q, i) =>
      db.rpc("match_chunks", {
        p_institute_id: opts.instituteId,
        p_query: q,
        p_embedding: toPgVector(vectors?.[i]),
        p_kinds: opts.kinds ?? ["notes", "question_bank"],
        p_chapter_id: opts.chapterId ?? null,
        p_limit: limit,
      }),
    ),
  );

  // Merge result lists with reciprocal-rank fusion.
  const fused = new Map<number, { row: ChunkRow; score: number }>();
  for (const res of chunkResults) {
    if (res.error) throw new Error(`Search failed: ${res.error.message}`);
    (res.data as ChunkRow[]).forEach((row, rank) => {
      const prev = fused.get(row.id);
      const s = 1 / (30 + rank);
      fused.set(row.id, { row, score: (prev?.score ?? 0) + s });
    });
  }
  const topChunks = [...fused.values()].sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.row);

  let teacherRows: TeacherRow[] = [];
  if (opts.includeTeacherAnswers !== false) {
    const res = await db.rpc("match_teacher_answers", {
      p_institute_id: opts.instituteId,
      p_query: queries.join(" "),
      p_embedding: toPgVector(vectors?.[0]),
      p_limit: 3,
    });
    if (res.error) throw new Error(`Teacher answer search failed: ${res.error.message}`);
    teacherRows = res.data as TeacherRow[];
  }

  // Look up names for citations.
  const chapterIds = [...new Set([...topChunks.map((c) => c.chapter_id), ...teacherRows.map((t) => t.chapter_id).filter(Boolean)])] as string[];
  const materialIds = [...new Set(topChunks.map((c) => c.material_id))];
  const [chaptersRes, materialsRes] = await Promise.all([
    chapterIds.length
      ? db.from("chapters").select("id, name, subjects(name)").in("id", chapterIds).eq("institute_id", opts.instituteId)
      : Promise.resolve({ data: [] as { id: string; name: string; subjects: unknown }[] }),
    materialIds.length
      ? db.from("materials").select("id, title").in("id", materialIds).eq("institute_id", opts.instituteId)
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
  ]);
  const chapters = new Map(
    (chaptersRes.data ?? []).map((c) => [c.id, { name: c.name, subject: (c.subjects as { name: string } | null)?.name ?? "" }]),
  );
  const materials = new Map((materialsRes.data ?? []).map((m) => [m.id, m.title]));

  const sources: Source[] = topChunks.map((c, i) => ({
    label: `S${i + 1}`,
    type: "material",
    kind: c.kind,
    materialId: c.material_id,
    materialTitle: materials.get(c.material_id) ?? "Material",
    chapterId: c.chapter_id,
    chapterName: chapters.get(c.chapter_id)?.name ?? "",
    subjectName: chapters.get(c.chapter_id)?.subject ?? "",
    page: c.page_number,
    content: c.content,
  }));
  teacherRows.forEach((t, i) =>
    sources.push({
      label: `T${i + 1}`,
      type: "teacher",
      teacherAnswerId: t.id,
      chapterId: t.chapter_id,
      chapterName: t.chapter_id ? chapters.get(t.chapter_id)?.name ?? null : null,
      teacherName: t.teacher_name ?? "Teacher",
      question: t.question,
      content: t.answer,
    }),
  );
  return sources;
}
