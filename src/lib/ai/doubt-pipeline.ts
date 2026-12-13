import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { imageBlock, structuredCall, type Usage } from "./claude";
import { retrieveSources, type Source } from "@/lib/rag/retrieve";

export const NOT_SURE = "I'm not sure - please ask your teacher.";

export type Language = "english" | "hindi" | "hinglish";

export type ChapterOption = { id: string; subject: string; name: string };

export type PriorTurn = { question: string; answer: string };

export type DoubtInput = {
  instituteId: string;
  instituteName: string;
  answerStyle: string;
  text: string;
  image?: { base64: string; mediaType: "image/jpeg" | "image/png" | "image/webp" } | null;
  chapters: ChapterOption[];
  history: PriorTurn[];
};

export type Citation =
  | { label: string; type: "material"; kind: "notes" | "question_bank"; materialTitle: string; subject: string; chapter: string; page: number }
  | { label: string; type: "teacher"; teacherName: string; chapter: string | null };

export type DoubtResult = {
  status: "answered" | "flagged";
  flagReason: string | null;
  answer: string;
  language: Language;
  interpretedQuestion: string;
  chapterId: string | null;
  citations: Citation[];
  usage: { inputTokens: number; outputTokens: number; model: string | null };
};

// ---------------------------------------------------------------------------
// Step 1: understand the doubt (text and/or photo)
// ---------------------------------------------------------------------------

const AnalysisSchema = z.object({
  language: z
    .enum(["english", "hindi", "hinglish"])
    .describe("Language the student typed in. Hinglish = Hindi written in Latin script, or Hindi/English mixed. If they only sent a photo, english."),
  kind: z
    .enum(["study_doubt", "small_talk", "unreadable_image"])
    .describe("study_doubt for any academic question; small_talk for greetings/thanks/off-topic; unreadable_image if the photo cannot be read."),
  question_in_english: z
    .string()
    .describe("The complete doubt restated in English, including all numbers and data from the photo, resolved against the recent conversation."),
  search_queries: z
    .array(z.string())
    .describe("1 to 3 short English keyword queries for searching the institute's notes (concept names, laws, formulas)."),
  chapter_id: z.string().nullable().describe("id of the best-matching chapter from the list, or null if none fits"),
});

function chapterList(chapters: ChapterOption[]): string {
  if (chapters.length === 0) return "(no chapters uploaded yet)";
  return chapters.map((c) => `${c.id} | ${c.subject} > ${c.name}`).join("\n");
}

function historyText(history: PriorTurn[]): string {
  if (history.length === 0) return "";
  return history
    .map((h, i) => `Earlier doubt ${i + 1}: ${h.question}\nEarlier answer ${i + 1}: ${h.answer.slice(0, 600)}`)
    .join("\n\n");
}

async function analyze(input: DoubtInput) {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (input.image) content.push(imageBlock(input.image.base64, input.image.mediaType));
  const history = historyText(input.history);
  content.push({
    type: "text",
    text: [
      history ? `<recent_conversation>\n${history}\n</recent_conversation>` : "",
      `<chapters>\n${chapterList(input.chapters)}\n</chapters>`,
      `<student_message>\n${input.text || "(no text, see the photo)"}\n</student_message>`,
    ]
      .filter(Boolean)
      .join("\n\n"),
  });

  return structuredCall({
    system:
      "You triage doubts that Class 11-12 JEE/NEET students send to their coaching institute's doubt desk. " +
      "Read the student's message and any photo of a question (textbook, worksheet or handwritten), work out exactly what they are asking, " +
      "and prepare search queries for the institute's study material. Do not answer the doubt.",
    content,
    schema: AnalysisSchema,
    effort: "low",
    maxTokens: 4000,
  });
}

// ---------------------------------------------------------------------------
// Step 2: answer from the institute's material, like a teacher
// ---------------------------------------------------------------------------

const AnswerSchema = z.object({
  covered: z
    .boolean()
    .describe("true only if the sources contain the concepts, laws or formulas needed to answer correctly"),
  answer: z.string().describe("The full answer for the student in Markdown (empty if covered is false)"),
  sources_used: z.array(z.string()).describe("Labels of the sources the answer relies on, e.g. [\"S1\", \"T1\"]"),
  chapter_id: z.string().nullable().describe("id of the chapter this doubt belongs to, from the chapter list, or null"),
});

const LANGUAGE_RULES: Record<Language, string> = {
  english: "Write in simple English.",
  hindi: "Write in Hindi (Devanagari script). Keep standard technical terms and symbols in English where students normally use them (e.g. Newton's second law, F = ma).",
  hinglish:
    "Write in Hinglish: Hindi in Latin script mixed with English, the way a teacher talks in class in Nagpur or Kota (e.g. \"Yahan friction opposite direction mein act karega\"). Keep formulas and technical terms in English.",
};

function sourcesText(sources: Source[]): string {
  return sources
    .map((s) =>
      s.type === "material"
        ? `<source label="${s.label}" type="${s.kind === "notes" ? "notes" : "question bank"}" subject="${s.subjectName}" chapter="${s.chapterName}" page="${s.page}">\n${s.content}\n</source>`
        : `<source label="${s.label}" type="verified teacher answer" teacher="${s.teacherName}">\nStudent question: ${s.question}\nTeacher's answer: ${s.content}\n</source>`,
    )
    .join("\n\n");
}

function answerSystemPrompt(input: DoubtInput, language: Language): string {
  return `You are the doubt-solving assistant of ${input.instituteName}, a coaching institute that prepares Class 11-12 students for JEE Main and NEET. Students message you at any hour, often late at night before a test, and you answer the way their own teachers would in class.

How to answer:
- Base the answer only on the sources provided (the institute's notes, question bank and verified teacher answers). You may do the arithmetic and algebra needed to apply a law or formula that appears in the sources, but do not bring in concepts, formulas or facts the sources don't contain.
- If the sources don't cover what the student needs, set covered to false and leave the answer empty. A teacher will pick it up. Never guess; a wrong answer the night before a test does real harm.
- If a verified teacher answer (label T…) matches the doubt, follow it closely: it is how the institute's teachers want this explained.
- Explain step by step like a teacher at the board: start with the concept involved, list what is given, solve in numbered steps with units, state the final answer clearly, and end with one short tip or common mistake to avoid when it helps.
- Keep it as short as a good explanation allows. Use Markdown: short paragraphs, numbered steps, **bold** for the final answer. Write formulas in plain text (F = ma, v^2 = u^2 + 2as), not LaTeX.
- Mention sources inline like (Notes, p. 3) where you use them, and list every label you relied on in sources_used.
- ${LANGUAGE_RULES[language]}
${input.answerStyle.trim() ? `\nThe institute's teachers describe their teaching style like this; match it:\n${input.answerStyle.trim()}\n` : ""}`;
}

async function answer(input: DoubtInput, language: Language, interpreted: string, sources: Source[]) {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (input.image) content.push(imageBlock(input.image.base64, input.image.mediaType));
  const history = historyText(input.history);
  content.push({
    type: "text",
    text: [
      `<sources>\n${sourcesText(sources)}\n</sources>`,
      `<chapters>\n${chapterList(input.chapters)}\n</chapters>`,
      history ? `<recent_conversation>\n${history}\n</recent_conversation>` : "",
      `<student_message>\n${input.text || "(photo only)"}\n</student_message>`,
      `<doubt_understood_as>\n${interpreted}\n</doubt_understood_as>`,
    ]
      .filter(Boolean)
      .join("\n\n"),
  });

  return structuredCall({
    system: answerSystemPrompt(input, language),
    content,
    schema: AnswerSchema,
    effort: "medium",
  });
}

// ---------------------------------------------------------------------------
// Fixed replies (no model call needed)
// ---------------------------------------------------------------------------

const FLAG_FOLLOW_UP: Record<Language, string> = {
  english: "I've sent your doubt to your teachers. Their reply will appear here.",
  hindi: "मैंने आपका डाउट आपके टीचर्स को भेज दिया है। उनका जवाब यहीं दिखेगा।",
  hinglish: "Maine tumhara doubt teachers ko bhej diya hai. Unka reply yahin dikhega.",
};

const SMALL_TALK: Record<Language, string> = {
  english: "Hi! Send me any doubt from your chapters: type it, or upload a photo of the question.",
  hindi: "नमस्ते! अपने किसी भी चैप्टर का डाउट भेजो: टाइप करो या सवाल की फोटो अपलोड करो।",
  hinglish: "Hi! Apne kisi bhi chapter ka doubt bhejo: type karo ya question ki photo upload karo.",
};

const UNREADABLE: Record<Language, string> = {
  english: "I couldn't read the photo clearly. Please retake it in good light, with the whole question in the frame, or type the question.",
  hindi: "फोटो साफ़ नहीं पढ़ पाया। कृपया अच्छी रोशनी में पूरा सवाल फ्रेम में रखकर दोबारा फोटो लो, या सवाल टाइप करो।",
  hinglish: "Photo clearly read nahi ho payi. Achhi light mein poora question frame mein rakh ke dobara photo lo, ya question type kar do.",
};

export function notSureMessage(language: Language): string {
  return `${NOT_SURE}\n\n${FLAG_FOLLOW_UP[language]}`;
}

function addUsage(total: { inputTokens: number; outputTokens: number; model: string | null }, u: Usage) {
  total.inputTokens += u.inputTokens;
  total.outputTokens += u.outputTokens;
  total.model = u.model;
}

function toCitation(s: Source): Citation {
  return s.type === "material"
    ? { label: s.label, type: "material", kind: s.kind, materialTitle: s.materialTitle, subject: s.subjectName, chapter: s.chapterName, page: s.page }
    : { label: s.label, type: "teacher", teacherName: s.teacherName, chapter: s.chapterName };
}

// ---------------------------------------------------------------------------
// The full pipeline
// ---------------------------------------------------------------------------

export async function solveDoubt(input: DoubtInput): Promise<DoubtResult> {
  const usage = { inputTokens: 0, outputTokens: 0, model: null as string | null };
  const validChapter = (id: string | null | undefined) => (id && input.chapters.some((c) => c.id === id) ? id : null);

  const { data: a, usage: u1 } = await analyze(input);
  addUsage(usage, u1);
  const language = a.language;
  const base = { language, interpretedQuestion: a.question_in_english, usage };

  if (a.kind === "small_talk") {
    return { ...base, status: "answered", flagReason: null, answer: SMALL_TALK[language], chapterId: null, citations: [] };
  }
  if (a.kind === "unreadable_image") {
    return { ...base, status: "answered", flagReason: null, answer: UNREADABLE[language], chapterId: null, citations: [] };
  }

  const sources = await retrieveSources({
    instituteId: input.instituteId,
    queries: [...a.search_queries, a.question_in_english],
    limit: 8,
  });
  const chapterGuess = validChapter(a.chapter_id) ?? (sources.find((s) => s.type === "material")?.chapterId ?? null);

  if (sources.length === 0) {
    return { ...base, status: "flagged", flagReason: "No matching material found", answer: notSureMessage(language), chapterId: chapterGuess, citations: [] };
  }

  const { data: r, usage: u2 } = await answer(input, language, a.question_in_english, sources);
  addUsage(usage, u2);

  const byLabel = new Map(sources.map((s) => [s.label, s]));
  const used = [...new Set(r.sources_used)].map((l) => byLabel.get(l.trim())).filter((s): s is Source => Boolean(s));
  const chapterId = validChapter(r.chapter_id) ?? chapterGuess;

  if (!r.covered || !r.answer.trim()) {
    return { ...base, status: "flagged", flagReason: "Not covered by the institute's material", answer: notSureMessage(language), chapterId, citations: [] };
  }
  if (used.length === 0) {
    // Every answer must be traceable to the institute's material.
    return { ...base, status: "flagged", flagReason: "AI answer had no citation", answer: notSureMessage(language), chapterId, citations: [] };
  }

  return { ...base, status: "answered", flagReason: null, answer: r.answer.trim(), chapterId, citations: used.map(toCitation) };
}
