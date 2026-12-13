import "server-only";
import { z } from "zod";
import { structuredCall, type Usage } from "./claude";
import { adminDb } from "@/lib/supabase/admin";

export type Difficulty = "easy" | "medium" | "hard" | "mixed";

const TestSchema = z.object({
  title: z.string(),
  questions: z.array(
    z.object({
      question: z.string().describe("Full question text, plain text formulas (v^2, m/s^2)"),
      options: z.array(z.string()).describe("Exactly four options, without the (A)/(B) prefixes"),
      correct_option: z.enum(["A", "B", "C", "D"]),
      solution: z.string().describe("Short step-by-step solution for the answer key"),
      difficulty: z.enum(["easy", "medium", "hard"]),
      origin: z.enum(["bank", "variant"]).describe("bank = taken from the question bank; variant = bank question with changed numbers"),
      source_label: z.string().describe("Label of the source the question came from, e.g. Q1"),
    }),
  ),
});

export type PracticeQuestion = z.infer<typeof TestSchema>["questions"][number] & { source_page: number | null; source_title: string | null };

export class NoQuestionBankError extends Error {}

/**
 * Builds a practice test for one chapter from the institute's question bank.
 * Questions are taken from the bank; when the bank runs short at the requested
 * difficulty, Claude may write a variant of a bank question with new numbers,
 * marked as such, and recomputes its answer.
 */
export async function generatePracticeTest(opts: {
  instituteId: string;
  chapterId: string;
  chapterLabel: string;
  difficulty: Difficulty;
  count: number;
}): Promise<{ title: string; questions: PracticeQuestion[]; usage: Usage }> {
  const db = adminDb();
  const { data: chunks, error } = await db
    .from("chunks")
    .select("id, page_number, content, materials(title)")
    .eq("institute_id", opts.instituteId)
    .eq("chapter_id", opts.chapterId)
    .eq("kind", "question_bank")
    .order("material_id")
    .order("page_number")
    .order("id")
    .limit(80);
  if (error) throw new Error(error.message);
  if (!chunks || chunks.length === 0) {
    throw new NoQuestionBankError("No question bank is uploaded for this chapter yet. Upload one under Study material (type: Question bank).");
  }

  const sources = chunks.map((c, i) => ({
    label: `P${i + 1}`,
    page: c.page_number as number,
    title: (c.materials as unknown as { title: string } | null)?.title ?? "Question bank",
    content: c.content as string,
  }));
  const sourceText = sources
    .map((s) => `<source label="${s.label}" material="${s.title}" page="${s.page}">\n${s.content}\n</source>`)
    .join("\n\n");

  const { data, usage } = await structuredCall({
    system:
      "You assemble practice tests for a JEE/NEET coaching institute from its own question bank. " +
      "Prefer questions exactly as they appear in the bank. Only if the bank has too few suitable questions, write a variant of a bank question " +
      "(same concept, new numbers), mark origin as variant, and recompute the answer carefully. Never introduce concepts the bank doesn't cover. " +
      "Every question must have exactly four options and one correct answer; check each answer key entry by solving the question. " +
      "For source_label give the label of the source block (P1, P2, ...) the question came from.",
    content: [
      {
        type: "text",
        text: [
          `<question_bank>\n${sourceText}\n</question_bank>`,
          `Chapter: ${opts.chapterLabel}`,
          `Difficulty: ${opts.difficulty === "mixed" ? "a mix of easy, medium and hard, roughly in that order" : opts.difficulty}`,
          `Number of questions: ${opts.count}`,
          "Do not repeat a question. Give the test a short title.",
        ].join("\n\n"),
      },
    ],
    schema: TestSchema,
    effort: "medium",
    maxTokens: 32000,
  });

  const byLabel = new Map(sources.map((s) => [s.label, s]));
  const questions = data.questions
    .filter((q) => q.options.length === 4)
    .slice(0, opts.count)
    .map((q) => {
      const src = byLabel.get(q.source_label.trim());
      return { ...q, options: q.options.map((o) => o.replace(/^\(?[A-D][).]\s*/, "")), source_page: src?.page ?? null, source_title: src?.title ?? null };
    });
  if (questions.length === 0) throw new Error("Could not build a test from this question bank. Try fewer questions or another difficulty.");
  return { title: data.title, questions, usage };
}
