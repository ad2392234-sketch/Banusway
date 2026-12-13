import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDb } from "@/lib/supabase/admin";
import { createStudentToken, STUDENT_COOKIE, studentCookieOptions } from "@/lib/auth/student";
import { handle } from "@/lib/http";

const Body = z.object({
  code: z.string().trim().min(3).max(40),
  name: z.string().trim().min(2).max(80),
  rollNo: z.string().trim().min(1).max(30),
});

export const POST = handle(async (req: Request) => {
  const body = Body.parse(await req.json());
  const db = adminDb();

  const { data: batch } = await db
    .from("batches")
    .select("id, institute_id, name, active")
    .eq("access_code", body.code.toUpperCase())
    .maybeSingle();
  if (!batch || !batch.active) {
    return NextResponse.json({ error: "That access code is not valid. Check with your institute." }, { status: 401 });
  }

  // A roll number belongs to one student in a batch. First sign-in registers it.
  const { data: existing } = await db
    .from("students")
    .select("id, name")
    .eq("batch_id", batch.id)
    .eq("roll_no", body.rollNo)
    .maybeSingle();

  let studentId: string;
  let name = body.name;
  if (existing) {
    if (existing.name.trim().toLowerCase() !== body.name.toLowerCase()) {
      return NextResponse.json(
        { error: "This roll number is already registered with a different name. Ask your teacher to help." },
        { status: 409 },
      );
    }
    studentId = existing.id;
    name = existing.name;
    await db.from("students").update({ last_seen_at: new Date().toISOString() }).eq("id", studentId);
  } else {
    const { data: created, error } = await db
      .from("students")
      .insert({ institute_id: batch.institute_id, batch_id: batch.id, name: body.name, roll_no: body.rollNo })
      .select("id")
      .single();
    if (error || !created) throw new Error(error?.message ?? "Could not create student");
    studentId = created.id;
  }

  const token = await createStudentToken({ studentId, instituteId: batch.institute_id, batchId: batch.id, name });
  const res = NextResponse.json({ ok: true, name, batch: batch.name });
  res.cookies.set(STUDENT_COOKIE, token, studentCookieOptions);
  return res;
});
