import "server-only";
import { adminDb } from "@/lib/supabase/admin";
import { chunkPages, type PageText } from "./chunker";
import { embed, toPgVector } from "./embeddings";
import { extractPdfPages, looksScanned, transcribeScannedPdf } from "./pdf";

const MAX_SCANNED_PAGES = 100;

/**
 * Turns an uploaded PDF into searchable chunks:
 * download -> extract text per page (or Claude transcription for scans) ->
 * chunk (never across pages, so citations keep exact page numbers) ->
 * optional embeddings -> insert.
 */
export async function processMaterial(materialId: string, instituteId: string): Promise<{ chunks: number; pages: number }> {
  const db = adminDb();
  const { data: material, error } = await db
    .from("materials")
    .select("id, institute_id, chapter_id, kind, storage_path")
    .eq("id", materialId)
    .eq("institute_id", instituteId)
    .single();
  if (error || !material) throw new Error("Material not found");

  await db.from("materials").update({ status: "processing", error: null }).eq("id", materialId);

  try {
    const { data: file, error: dlError } = await db.storage.from("materials").download(material.storage_path);
    if (dlError || !file) throw new Error(`Could not read the uploaded file: ${dlError?.message ?? "missing"}`);
    const bytes = new Uint8Array(await file.arrayBuffer());

    const extracted = await extractPdfPages(bytes.slice());
    const totalPages = extracted.totalPages;
    let pages = extracted.pages;
    if (looksScanned(pages)) {
      if (totalPages > MAX_SCANNED_PAGES) {
        throw new Error(
          `This PDF looks scanned (no selectable text) and has ${totalPages} pages. Split it into parts of up to ${MAX_SCANNED_PAGES} pages.`,
        );
      }
      const result = await transcribeScannedPdf(bytes);
      pages = result.pages as PageText[];
      await db.from("usage_events").insert({
        institute_id: instituteId,
        kind: "ingest",
        input_tokens: result.usage.inputTokens,
        output_tokens: result.usage.outputTokens,
      });
    }

    const chunks = chunkPages(pages);
    if (chunks.length === 0) throw new Error("No readable text was found in this PDF.");

    const vectors = await embed(
      chunks.map((c) => c.content),
      "document",
    );

    // Re-processing replaces earlier chunks of this material.
    await db.from("chunks").delete().eq("material_id", materialId);
    const rows = chunks.map((c, i) => ({
      institute_id: instituteId,
      material_id: materialId,
      chapter_id: material.chapter_id,
      kind: material.kind,
      page_number: c.page,
      content: c.content,
      embedding: toPgVector(vectors?.[i]),
    }));
    for (let i = 0; i < rows.length; i += 200) {
      const { error: insError } = await db.from("chunks").insert(rows.slice(i, i + 200));
      if (insError) throw new Error(`Saving chunks failed: ${insError.message}`);
    }

    await db
      .from("materials")
      .update({ status: "ready", page_count: totalPages, chunk_count: rows.length, error: null })
      .eq("id", materialId);
    return { chunks: rows.length, pages: totalPages };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await db.from("materials").update({ status: "failed", error: message }).eq("id", materialId);
    throw e;
  }
}
