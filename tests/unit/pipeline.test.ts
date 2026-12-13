import { beforeEach, describe, expect, it, vi } from "vitest";

const structuredCall = vi.fn();
const retrieveSources = vi.fn();
vi.mock("@/lib/ai/claude", () => ({
  structuredCall: (...a: unknown[]) => structuredCall(...a),
  imageBlock: () => ({ type: "image" }),
}));
vi.mock("@/lib/rag/retrieve", () => ({ retrieveSources: (...a: unknown[]) => retrieveSources(...a) }));

import { NOT_SURE, solveDoubt } from "@/lib/ai/doubt-pipeline";

const CH = "11111111-1111-1111-1111-111111111111";
const usage = { inputTokens: 10, outputTokens: 5, model: "claude-opus-5-5" };
const input = {
  instituteId: "inst",
  instituteName: "Vidyankur Coaching Centre, Nagpur",
  answerStyle: "Be warm.",
  text: "lift mein weight zyada kyun?",
  chapters: [{ id: CH, subject: "Physics", name: "Laws of Motion" }],
  history: [],
};
const analysis = (over: object = {}) => ({
  data: { language: "hinglish", kind: "study_doubt", question_in_english: "Why heavier in lift?", search_queries: ["apparent weight lift"], chapter_id: CH, ...over },
  usage,
});
const source = { label: "S1", type: "material", kind: "notes", materialId: "m", materialTitle: "Notes", chapterId: CH, chapterName: "Laws of Motion", subjectName: "Physics", page: 4, content: "N = m(g + a)" };

beforeEach(() => {
  structuredCall.mockReset();
  retrieveSources.mockReset();
});

describe("solveDoubt", () => {
  it("answers with citations when the material covers the doubt", async () => {
    structuredCall.mockResolvedValueOnce(analysis()).mockResolvedValueOnce({
      data: { covered: true, answer: "N = m(g + a)", sources_used: ["S1"], chapter_id: CH },
      usage,
    });
    retrieveSources.mockResolvedValue([source]);
    const r = await solveDoubt(input);
    expect(r.status).toBe("answered");
    expect(r.citations).toEqual([expect.objectContaining({ chapter: "Laws of Motion", page: 4 })]);
    expect(r.usage.inputTokens).toBe(20);
    // the answer prompt carries language and institute style
    const answerSystem = structuredCall.mock.calls[1][0].system as string;
    expect(answerSystem).toContain("Hinglish");
    expect(answerSystem).toContain("Be warm.");
  });

  it("flags instead of guessing when the material doesn't cover it", async () => {
    structuredCall.mockResolvedValueOnce(analysis()).mockResolvedValueOnce({ data: { covered: false, answer: "", sources_used: [], chapter_id: null }, usage });
    retrieveSources.mockResolvedValue([source]);
    const r = await solveDoubt(input);
    expect(r.status).toBe("flagged");
    expect(r.answer.startsWith(NOT_SURE)).toBe(true);
    expect(r.citations).toEqual([]);
  });

  it("flags an answer that cites nothing", async () => {
    structuredCall.mockResolvedValueOnce(analysis()).mockResolvedValueOnce({ data: { covered: true, answer: "Trust me", sources_used: ["S9"], chapter_id: null }, usage });
    retrieveSources.mockResolvedValue([source]);
    const r = await solveDoubt(input);
    expect(r.status).toBe("flagged");
    expect(r.flagReason).toMatch(/citation/);
  });

  it("flags without a second model call when nothing matches", async () => {
    structuredCall.mockResolvedValueOnce(analysis());
    retrieveSources.mockResolvedValue([]);
    const r = await solveDoubt(input);
    expect(r.status).toBe("flagged");
    expect(structuredCall).toHaveBeenCalledTimes(1);
  });

  it("ignores chapter ids that aren't the institute's", async () => {
    structuredCall.mockResolvedValueOnce(analysis({ chapter_id: "not-a-real-id" })).mockResolvedValueOnce({
      data: { covered: true, answer: "ok", sources_used: ["S1"], chapter_id: "also-fake" },
      usage,
    });
    retrieveSources.mockResolvedValue([source]);
    const r = await solveDoubt(input);
    expect(r.chapterId).toBe(CH); // falls back to the cited chapter
  });

  it("replies to small talk without searching or flagging", async () => {
    structuredCall.mockResolvedValueOnce(analysis({ kind: "small_talk", language: "hindi" }));
    const r = await solveDoubt({ ...input, text: "नमस्ते" });
    expect(r.status).toBe("answered");
    expect(retrieveSources).not.toHaveBeenCalled();
    expect(r.answer).toMatch(/[ऀ-ॿ]/);
  });
});
