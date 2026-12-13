import { NextResponse } from "next/server";
import { adminDb } from "@/lib/supabase/admin";
import { getStudent } from "@/lib/auth/student";
import { handle } from "@/lib/http";

export const GET = handle(async () => {
  const student = await getStudent();
  if (!student) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const db = adminDb();
  const { data, error } = await db
    .from("doubts")
    .select("id, question_text, image_path, status, ai_answer, citations, teacher_answer, answered_at, created_at, language")
    .eq("institute_id", student.instituteId)
    .eq("student_id", student.studentId)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw new Error(error.message);

  // Short-lived links so students can see their own photos again.
  const paths = (data ?? []).map((d) => d.image_path).filter(Boolean) as string[];
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await db.storage.from("doubt-images").createSignedUrls(paths, 60 * 60);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }

  const { data: batch } = await db
    .from("batches")
    .select("name, institutes(name)")
    .eq("id", student.batchId)
    .eq("institute_id", student.instituteId)
    .maybeSingle();

  return NextResponse.json({
    student: {
      name: student.name,
      batch: batch?.name ?? "",
      institute: (batch?.institutes as unknown as { name: string } | null)?.name ?? "",
    },
    doubts: (data ?? []).reverse().map((d) => ({ ...d, image_url: d.image_path ? urls.get(d.image_path) ?? null : null })),
  });
});
