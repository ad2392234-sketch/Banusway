import { NextResponse } from "next/server";
import { staffOrThrow } from "@/lib/auth/staff";
import { handle } from "@/lib/http";
import { processMaterial } from "@/lib/rag/ingest";

// Step 2 of an upload: parse the PDF into searchable chunks.
export const maxDuration = 300;

export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const staff = await staffOrThrow();
  const { id } = await ctx.params;
  try {
    const result = await processMaterial(id, staff.instituteId);
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    // processMaterial already stored the error on the material row.
    return NextResponse.json({ error: e instanceof Error ? e.message : "Processing failed" }, { status: 422 });
  }
});
