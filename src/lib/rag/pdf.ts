import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import { z } from "zod";
import { structuredCall, type Usage } from "@/lib/ai/claude";
import type { PageText } from "./chunker";

/** Extracts the text layer of each page. */
export async function extractPdfPages(bytes: Uint8Array): Promise<{ pages: PageText[]; totalPages: number }> {
  const pdf = await getDocumentProxy(bytes);
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  const pages = (text as string[]).map((t, i) => ({ page: i + 1, text: t ?? "" }));
  return { pages, totalPages };
}

/** True when the PDF is probably a scan (little or no selectable text). */
export function looksScanned(pages: PageText[]): boolean {
  if (pages.length === 0) return true;
  const total = pages.reduce((n, p) => n + p.text.trim().length, 0);
  return total / pages.length < 80;
}

const TranscriptSchema = z.object({
  pages: z.array(
    z.object({
      page: z.number().int().describe("1-based page number in the PDF"),
      text: z.string().describe("Full transcription of the page"),
    }),
  ),
});

/**
 * Fallback for scanned notes: Claude reads the PDF pages directly and
 * transcribes them (text, equations in plain notation, and short descriptions
 * of diagrams). Limited to PDFs Claude can read in one request (100 pages).
 */
export async function transcribeScannedPdf(bytes: Uint8Array): Promise<{ pages: PageText[]; usage: Usage }> {
  const base64 = Buffer.from(bytes).toString("base64");
  const { data, usage } = await structuredCall({
    system:
      "You transcribe scanned coaching-institute study material (JEE/NEET notes and question papers) into text for a search index. " +
      "Transcribe every page faithfully, in reading order. Write equations in plain text (e.g. F = ma, v^2 = u^2 + 2as). " +
      "For a diagram, write one line: [Diagram: short description]. Keep the original language (English or Hindi).",
    content: [
      { type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } },
      { type: "text", text: "Transcribe each page of this PDF. Return one entry per page with its page number." },
    ],
    schema: TranscriptSchema,
    effort: "low",
    maxTokens: 32000,
  });
  return { pages: data.pages.map((p) => ({ page: p.page, text: p.text })), usage };
}
