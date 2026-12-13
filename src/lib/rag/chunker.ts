// Splits page texts into overlapping chunks. Chunks never cross a page boundary,
// so every chunk can be cited with an exact page number.

export type PageText = { page: number; text: string };
export type Chunk = { page: number; content: string };

const TARGET = 1100; // characters per chunk
const OVERLAP = 180;

export function normalize(text: string): string {
  return text
    .replace(/\r/g, "")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Removes running headers/footers: short lines that repeat on most pages
 * (institute name, chapter title, "Page 3"). They add noise to every chunk.
 */
export function stripRepeatedLines(pages: PageText[]): PageText[] {
  if (pages.length < 3) return pages;
  // Short lines ("Page 3", "3 | Physics") match ignoring numbers; longer lines must repeat exactly.
  const key = (line: string) => {
    const t = line.trim().toLowerCase();
    return t.length <= 30 ? t.replace(/\d+/g, "#") : t;
  };
  const counts = new Map<string, number>();
  for (const p of pages) {
    for (const k of new Set(normalize(p.text).split("\n").map(key))) {
      if (k && k.length <= 160) counts.set(k, (counts.get(k) ?? 0) + 1);
    }
  }
  const threshold = Math.max(3, Math.ceil(pages.length * 0.6));
  const repeated = new Set([...counts].filter(([, n]) => n >= threshold).map(([k]) => k));
  if (repeated.size === 0) return pages;
  return pages.map((p) => ({
    page: p.page,
    text: normalize(p.text)
      .split("\n")
      .filter((line) => !repeated.has(key(line)))
      .join("\n"),
  }));
}

/** Last ~OVERLAP characters of a chunk, starting on a word boundary. */
function tail(text: string): string {
  const start = Math.max(0, text.length - OVERLAP);
  const space = text.indexOf(" ", start);
  return space === -1 ? text.slice(start) : text.slice(space + 1);
}

export function chunkPages(pages: PageText[]): Chunk[] {
  const chunks: Chunk[] = [];
  for (const { page, text } of stripRepeatedLines(pages)) {
    const clean = normalize(text);
    if (clean.length < 20) continue;
    if (clean.length <= TARGET * 1.3) {
      chunks.push({ page, content: clean });
      continue;
    }
    // Prefer to cut on paragraph, then sentence boundaries.
    const parts = clean.split(/\n\n|(?<=[.?!])\s+(?=[A-Z0-9(])/);
    let current = "";
    for (const part of parts) {
      if (current && current.length + part.length + 1 > TARGET) {
        chunks.push({ page, content: current.trim() });
        current = tail(current) + " " + part;
      } else {
        current = current ? `${current}\n${part}` : part;
      }
      // A single huge paragraph: hard-split it.
      while (current.length > TARGET * 1.6) {
        chunks.push({ page, content: current.slice(0, TARGET).trim() });
        current = current.slice(TARGET - OVERLAP);
      }
    }
    if (current.trim().length >= 20) chunks.push({ page, content: current.trim() });
  }
  return chunks;
}
