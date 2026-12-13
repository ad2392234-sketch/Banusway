import { describe, expect, it } from "vitest";
import { chunkPages, stripRepeatedLines } from "@/lib/rag/chunker";

const header = "Physics | Chapter 5: Laws of Motion";
const page = (n: number, body: string) => ({ page: n, text: `${header}\nVidyankur Coaching Centre\n${body}\nPage ${n}` });

describe("chunker", () => {
  it("removes running headers and page footers", () => {
    const pages = [1, 2, 3, 4].map((n) => page(n, `Unique content about topic number ${n}, with enough words to keep.`));
    const out = stripRepeatedLines(pages);
    for (const p of out) {
      expect(p.text).not.toContain(header);
      expect(p.text).not.toMatch(/Page \d/);
      expect(p.text).toContain("Unique content");
    }
  });

  it("never lets a chunk cross a page, so citations keep exact pages", () => {
    const long = Array.from({ length: 60 }, (_, i) => `Sentence ${i} explains friction and normal reaction in detail.`).join(" ");
    const chunks = chunkPages([page(1, long), page(2, "Short page two about impulse and momentum."), page(3, long)]);
    expect(chunks.length).toBeGreaterThan(3);
    expect(chunks.filter((c) => c.page === 2)).toHaveLength(1);
    for (const c of chunks) expect(c.content.length).toBeLessThan(2000);
    expect(new Set(chunks.map((c) => c.page))).toEqual(new Set([1, 2, 3]));
  });

  it("skips empty pages", () => {
    expect(chunkPages([{ page: 1, text: "   " }])).toHaveLength(0);
  });
});
