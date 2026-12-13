import "server-only";
import { adminDb } from "@/lib/supabase/admin";
import type { ChapterOption } from "@/lib/ai/doubt-pipeline";

export async function loadInstitute(instituteId: string) {
  const { data, error } = await adminDb()
    .from("institutes")
    .select("id, name, slug, city, plan_id, answer_style")
    .eq("id", instituteId)
    .single();
  if (error || !data) throw new Error("Institute not found");
  return data;
}

export async function loadChapterOptions(instituteId: string): Promise<ChapterOption[]> {
  const { data } = await adminDb()
    .from("chapters")
    .select("id, name, position, subjects(name)")
    .eq("institute_id", instituteId)
    .order("position");
  return (data ?? []).map((c) => ({ id: c.id, name: c.name, subject: (c.subjects as unknown as { name: string } | null)?.name ?? "" }));
}
