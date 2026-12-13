import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDb } from "@/lib/supabase/admin";
import { getStudent } from "@/lib/auth/student";
import { handle } from "@/lib/http";
import { loadChapterOptions, loadInstitute } from "@/lib/institute";
import { solveDoubt, type DoubtResult } from "@/lib/ai/doubt-pipeline";
import { AiRefusalError } from "@/lib/ai/claude";
import { getUsage, remaining } from "@/lib/plans";

export const maxDuration = 120;

const Body = z
  .object({
    text: z.string().trim().max(4000).default(""),
    image: z
      .object({
        base64: z.string().min(100).max(4_000_000), // ~3 MB image; Vercel caps request bodies at 4.5 MB. The client resizes photos to ~0.5 MB.
        mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]),
      })
      .nullable()
      .optional(),
  })
  .refine((b) => b.text.length > 0 || b.image, { message: "Type a doubt or attach a photo." });

export const POST = handle(async (req: Request) => {
  const student = await getStudent();
  if (!student) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const body = Body.parse(await req.json());
  const db = adminDb();

  // Plan limit: doubts per month.
  if (remaining(await getUsage(student.instituteId), "doubt") <= 0) {
    return NextResponse.json(
      { error: "Your institute has used this month's doubt limit. Please ask your teacher in class, or try again next month." },
      { status: 429 },
    );
  }
  const institute = await loadInstitute(student.instituteId);

  // Keep the photo so teachers can see it if the doubt gets flagged.
  let imagePath: string | null = null;
  if (body.image) {
    const ext = body.image.mediaType.split("/")[1];
    imagePath = `${student.instituteId}/${student.studentId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await db.storage
      .from("doubt-images")
      .upload(imagePath, Buffer.from(body.image.base64, "base64"), { contentType: body.image.mediaType });
    if (error) throw new Error(`Image upload failed: ${error.message}`);
  }

  // A little context so follow-ups like "step 2 samajh nahi aaya" work.
  const since = new Date(Date.now() - 45 * 60 * 1000).toISOString();
  const { data: recent } = await db
    .from("doubts")
    .select("question_text, interpreted_question, ai_answer, teacher_answer")
    .eq("institute_id", student.instituteId)
    .eq("student_id", student.studentId)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(3);
  const history = (recent ?? []).reverse().map((d) => ({
    question: d.interpreted_question || d.question_text,
    answer: d.teacher_answer || d.ai_answer || "",
  }));

  let result: DoubtResult;
  try {
    result = await solveDoubt({
      instituteId: student.instituteId,
      instituteName: institute.name,
      answerStyle: institute.answer_style,
      text: body.text,
      image: body.image ?? null,
      chapters: await loadChapterOptions(student.instituteId),
      history,
    });
  } catch (e) {
    if (!(e instanceof AiRefusalError)) throw e;
    // Safety refusal: hand it to a teacher rather than failing.
    result = {
      status: "flagged",
      flagReason: "AI declined to answer",
      answer: "I'm not sure - please ask your teacher.",
      language: "english",
      interpretedQuestion: body.text,
      chapterId: null,
      citations: [],
      usage: { inputTokens: 0, outputTokens: 0, model: null },
    };
  }

  const { data: doubt, error } = await db
    .from("doubts")
    .insert({
      institute_id: student.instituteId,
      batch_id: student.batchId,
      student_id: student.studentId,
      question_text: body.text,
      image_path: imagePath,
      interpreted_question: result.interpretedQuestion,
      language: result.language,
      chapter_id: result.chapterId,
      status: result.status,
      flag_reason: result.flagReason,
      ai_answer: result.answer,
      citations: result.citations,
      model: result.usage.model,
      input_tokens: result.usage.inputTokens,
      output_tokens: result.usage.outputTokens,
    })
    .select("id, question_text, image_path, status, ai_answer, citations, teacher_answer, answered_at, created_at, language")
    .single();
  if (error || !doubt) throw new Error(error?.message ?? "Could not save doubt");

  await db.from("usage_events").insert({
    institute_id: student.instituteId,
    kind: "doubt",
    input_tokens: result.usage.inputTokens,
    output_tokens: result.usage.outputTokens,
  });

  let imageUrl: string | null = null;
  if (imagePath) {
    const { data: signed } = await db.storage.from("doubt-images").createSignedUrl(imagePath, 3600);
    imageUrl = signed?.signedUrl ?? null;
  }
  return NextResponse.json({ doubt: { ...doubt, image_url: imageUrl } });
});
