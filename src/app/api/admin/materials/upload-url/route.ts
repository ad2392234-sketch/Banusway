import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDb } from "@/lib/supabase/admin";
import { staffOrThrow } from "@/lib/auth/staff";
import { handle } from "@/lib/http";

// Step 1 of an upload: create the material row and a signed upload URL. The
// browser then uploads the PDF straight to Supabase Storage, which avoids the
// ~4.5 MB request-body limit of Vercel functions.

const Body = z.object({
  chapterId: z.string().uuid(),
  kind: z.enum(["notes", "question_bank"]),
  title: z.string().trim().min(2).max(160),
  fileName: z.string().trim().min(1).max(200),
});

export const POST = handle(async (req: Request) => {
  const staff = await staffOrThrow();
  const body = Body.parse(await req.json());
  const db = adminDb();

  const { data: chapter } = await db
    .from("chapters")
    .select("id")
    .eq("id", body.chapterId)
    .eq("institute_id", staff.instituteId)
    .maybeSingle();
  if (!chapter) return NextResponse.json({ error: "Chapter not found" }, { status: 404 });

  const safeName = body.fileName.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80);
  const storagePath = `${staff.instituteId}/${body.chapterId}/${crypto.randomUUID()}-${safeName}`;

  const { data: material, error } = await db
    .from("materials")
    .insert({
      institute_id: staff.instituteId,
      chapter_id: body.chapterId,
      kind: body.kind,
      title: body.title,
      storage_path: storagePath,
      status: "uploading",
      uploaded_by: staff.userId,
    })
    .select("id")
    .single();
  if (error || !material) throw new Error(error?.message ?? "Could not create material");

  const { data: signed, error: signError } = await db.storage.from("materials").createSignedUploadUrl(storagePath);
  if (signError || !signed) throw new Error(signError?.message ?? "Could not create upload URL");

  return NextResponse.json({ materialId: material.id, path: storagePath, token: signed.token });
});
