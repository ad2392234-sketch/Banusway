import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDb } from "@/lib/supabase/admin";
import { staffOrThrow } from "@/lib/auth/staff";
import { handle } from "@/lib/http";
import { generatePracticeTest, NoQuestionBankError } from "@/lib/ai/practice-test";
import { getUsage, remaining } from "@/lib/plans";
import { loadChapterOptions } from "@/lib/institute";

export const maxDuration = 300;

const Body = z.object({
  chapterId: z.string().uuid(),
  difficulty: z.enum(["easy", "medium", "hard", "mixed"]),
  count: z.coerce.number().int().min(3).max(30),
});

export const POST = handle(async (req: Request) => {
  const staff = await staffOrThrow();
  const body = Body.parse(await req.json());

  if (remaining(await getUsage(staff.instituteId), "practice_test") <= 0) {
    return NextResponse.json({ error: "This month's practice-test limit for your plan is used up. See the Usage page." }, { status: 429 });
  }
  const chapter = (await loadChapterOptions(staff.instituteId)).find((c) => c.id === body.chapterId);
  if (!chapter) return NextResponse.json({ error: "Chapter not found" }, { status: 404 });

  let result;
  try {
    result = await generatePracticeTest({
      instituteId: staff.instituteId,
      chapterId: chapter.id,
      chapterLabel: `${chapter.subject} > ${chapter.name}`,
      difficulty: body.difficulty,
      count: body.count,
    });
  } catch (e) {
    if (e instanceof NoQuestionBankError) return NextResponse.json({ error: e.message }, { status: 422 });
    throw e;
  }

  const db = adminDb();
  const { data, error } = await db
    .from("practice_tests")
    .insert({
      institute_id: staff.instituteId,
      chapter_id: chapter.id,
      title: result.title,
      difficulty: body.difficulty,
      questions: result.questions,
      created_by: staff.userId,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not save the test");
  await db.from("usage_events").insert({
    institute_id: staff.instituteId,
    kind: "practice_test",
    input_tokens: result.usage.inputTokens,
    output_tokens: result.usage.outputTokens,
  });
  return NextResponse.json({ id: data.id });
});
