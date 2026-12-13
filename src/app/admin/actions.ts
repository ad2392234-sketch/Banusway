"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authClient } from "@/lib/supabase/server";
import { adminDb } from "@/lib/supabase/admin";
import { staffOrThrow, HttpError } from "@/lib/auth/staff";

export type ActionState = { error?: string; ok?: string } | undefined;

function fail(e: unknown): ActionState {
  if (e instanceof z.ZodError) return { error: e.issues.map((i) => i.message).join(". ") };
  if (e instanceof HttpError) return { error: e.message };
  console.error(e);
  return { error: e instanceof Error ? e.message : "Something went wrong" };
}

function str(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export async function signIn(_: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await authClient();
  const { error } = await supabase.auth.signInWithPassword({ email: str(form, "email"), password: str(form, "password") });
  if (error) return { error: "Wrong email or password." };
  redirect("/admin");
}

export async function signOut() {
  const supabase = await authClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

const SignupSchema = z.object({
  instituteName: z.string().min(3, "Institute name is too short").max(120),
  city: z.string().max(80),
  fullName: z.string().min(2, "Enter your name").max(80),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40);
}

/** Registers a new institute (tenant) and its owner account. */
export async function signUpInstitute(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const input = SignupSchema.parse({
      instituteName: str(form, "instituteName"),
      city: str(form, "city"),
      fullName: str(form, "fullName"),
      email: str(form, "email"),
      password: str(form, "password"),
    });
    const db = adminDb();
    const { data: created, error } = await db.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: { full_name: input.fullName },
    });
    if (error || !created.user) return { error: error?.message ?? "Could not create the account" };

    const slug = `${slugify(input.instituteName)}-${Math.random().toString(36).slice(2, 6)}`;
    const { data: inst, error: instError } = await db
      .from("institutes")
      .insert({ name: input.instituteName, city: input.city || null, slug })
      .select("id")
      .single();
    if (instError || !inst) {
      await db.auth.admin.deleteUser(created.user.id);
      return { error: instError?.message ?? "Could not create the institute" };
    }
    await db.from("staff").insert({ user_id: created.user.id, institute_id: inst.id, full_name: input.fullName, role: "owner" });

    const supabase = await authClient();
    await supabase.auth.signInWithPassword({ email: input.email, password: input.password });
  } catch (e) {
    return fail(e);
  }
  redirect("/admin");
}

// ---------------------------------------------------------------------------
// Subjects and chapters
// ---------------------------------------------------------------------------

export async function createSubject(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const staff = await staffOrThrow();
    const name = z.string().min(2, "Subject name is too short").max(60).parse(str(form, "name"));
    const { error } = await adminDb().from("subjects").insert({ institute_id: staff.instituteId, name });
    if (error) return { error: error.code === "23505" ? "That subject already exists." : error.message };
    revalidatePath("/admin/materials");
    return { ok: `Added ${name}` };
  } catch (e) {
    return fail(e);
  }
}

export async function createChapter(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const staff = await staffOrThrow();
    const subjectId = z.string().uuid("Pick a subject").parse(str(form, "subjectId"));
    const name = z.string().min(2, "Chapter name is too short").max(120).parse(str(form, "name"));
    const db = adminDb();
    const { data: subject } = await db.from("subjects").select("id").eq("id", subjectId).eq("institute_id", staff.instituteId).maybeSingle();
    if (!subject) return { error: "Subject not found" };
    const { count } = await db.from("chapters").select("id", { count: "exact", head: true }).eq("subject_id", subjectId);
    const { error } = await db.from("chapters").insert({ institute_id: staff.instituteId, subject_id: subjectId, name, position: count ?? 0 });
    if (error) return { error: error.code === "23505" ? "That chapter already exists." : error.message };
    revalidatePath("/admin/materials");
    return { ok: `Added ${name}` };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteMaterial(form: FormData) {
  const staff = await staffOrThrow();
  const id = z.string().uuid().parse(str(form, "id"));
  const db = adminDb();
  const { data: m } = await db.from("materials").select("storage_path").eq("id", id).eq("institute_id", staff.instituteId).maybeSingle();
  if (!m) return;
  await db.storage.from("materials").remove([m.storage_path]);
  await db.from("materials").delete().eq("id", id).eq("institute_id", staff.instituteId);
  revalidatePath("/admin/materials");
}

// ---------------------------------------------------------------------------
// Batches
// ---------------------------------------------------------------------------

function newAccessCode(prefix: string) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
  let suffix = "";
  for (const b of crypto.getRandomValues(new Uint8Array(6))) suffix += alphabet[b % alphabet.length];
  return `${prefix}-${suffix}`;
}

export async function createBatch(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const staff = await staffOrThrow({ ownerOnly: true });
    const name = z.string().min(2, "Batch name is too short").max(80).parse(str(form, "name"));
    const course = z.enum(["JEE", "NEET", "Other"]).parse(str(form, "course") || "JEE");
    const classLevel = str(form, "classLevel") || null;
    const prefix = staff.instituteName.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "DD";
    const { error } = await adminDb()
      .from("batches")
      .insert({ institute_id: staff.instituteId, name, course, class_level: classLevel, access_code: newAccessCode(prefix) });
    if (error) return { error: error.code === "23505" ? "A batch with that name already exists." : error.message };
    revalidatePath("/admin/batches");
    return { ok: `Created ${name}` };
  } catch (e) {
    return fail(e);
  }
}

export async function setBatchActive(form: FormData) {
  const staff = await staffOrThrow({ ownerOnly: true });
  const id = z.string().uuid().parse(str(form, "id"));
  await adminDb().from("batches").update({ active: str(form, "active") === "true" }).eq("id", id).eq("institute_id", staff.instituteId);
  revalidatePath("/admin/batches");
}

export async function rotateAccessCode(form: FormData) {
  const staff = await staffOrThrow({ ownerOnly: true });
  const id = z.string().uuid().parse(str(form, "id"));
  const prefix = staff.instituteName.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "DD";
  await adminDb().from("batches").update({ access_code: newAccessCode(prefix) }).eq("id", id).eq("institute_id", staff.instituteId);
  revalidatePath("/admin/batches");
}

// ---------------------------------------------------------------------------
// Settings and teachers
// ---------------------------------------------------------------------------

export async function updateAnswerStyle(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const staff = await staffOrThrow({ ownerOnly: true });
    const style = z.string().max(2000, "Keep the style under 2000 characters").parse(str(form, "answerStyle"));
    const { error } = await adminDb().from("institutes").update({ answer_style: style }).eq("id", staff.instituteId);
    if (error) return { error: error.message };
    revalidatePath("/admin/settings");
    return { ok: "Saved. New answers will follow this style." };
  } catch (e) {
    return fail(e);
  }
}

const TeacherSchema = z.object({
  fullName: z.string().min(2, "Enter the teacher's name").max(80),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Temporary password must be at least 8 characters"),
  subject: z.string().max(60),
});

export async function addTeacher(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const staff = await staffOrThrow({ ownerOnly: true });
    const input = TeacherSchema.parse({
      fullName: str(form, "fullName"),
      email: str(form, "email"),
      password: str(form, "password"),
      subject: str(form, "subject"),
    });
    const db = adminDb();
    const { data, error } = await db.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: { full_name: input.fullName },
    });
    if (error || !data.user) return { error: error?.message ?? "Could not create the teacher account" };
    const { error: staffError } = await db
      .from("staff")
      .insert({ user_id: data.user.id, institute_id: staff.instituteId, full_name: input.fullName, role: "teacher", subject: input.subject || null });
    if (staffError) {
      await db.auth.admin.deleteUser(data.user.id);
      return { error: staffError.message };
    }
    revalidatePath("/admin/settings");
    return { ok: `${input.fullName} can now sign in with ${input.email}` };
  } catch (e) {
    return fail(e);
  }
}

// ---------------------------------------------------------------------------
// Phase 2: teachers answer doubts; answers are saved for reuse
// ---------------------------------------------------------------------------

export async function answerDoubt(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const staff = await staffOrThrow();
    const doubtId = z.string().uuid().parse(str(form, "doubtId"));
    const answer = z.string().min(5, "Write a slightly longer answer").max(6000).parse(str(form, "answer"));
    const chapterRaw = str(form, "chapterId");
    const saveForReuse = form.get("saveForReuse") === "on";
    const db = adminDb();

    const { data: doubt } = await db
      .from("doubts")
      .select("id, question_text, interpreted_question, chapter_id")
      .eq("id", doubtId)
      .eq("institute_id", staff.instituteId)
      .maybeSingle();
    if (!doubt) return { error: "Doubt not found" };

    let chapterId: string | null = doubt.chapter_id;
    if (chapterRaw) {
      const { data: ch } = await db.from("chapters").select("id").eq("id", chapterRaw).eq("institute_id", staff.instituteId).maybeSingle();
      if (!ch) return { error: "Chapter not found" };
      chapterId = ch.id;
    }

    const { error } = await db
      .from("doubts")
      .update({ teacher_answer: answer, status: "teacher_answered", answered_by: staff.userId, answered_at: new Date().toISOString(), chapter_id: chapterId })
      .eq("id", doubtId)
      .eq("institute_id", staff.instituteId);
    if (error) return { error: error.message };

    if (saveForReuse) {
      const question = doubt.interpreted_question || doubt.question_text || "(photo question)";
      const { embed, toPgVector } = await import("@/lib/rag/embeddings");
      const vec = await embed([`${question}\n${answer}`], "document").catch(() => null);
      await db.from("teacher_answers").delete().eq("doubt_id", doubtId).eq("institute_id", staff.instituteId);
      const { error: kbError } = await db.from("teacher_answers").insert({
        institute_id: staff.instituteId,
        chapter_id: chapterId,
        doubt_id: doubtId,
        question,
        answer,
        teacher_id: staff.userId,
        teacher_name: staff.fullName,
        embedding: toPgVector(vec?.[0]),
      });
      if (kbError) return { error: `Answer sent, but saving for reuse failed: ${kbError.message}` };
    }

    revalidatePath("/admin/doubts");
    revalidatePath(`/admin/doubts/${doubtId}`);
    return { ok: saveForReuse ? "Sent to the student and saved for similar doubts." : "Sent to the student." };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteTeacherAnswer(form: FormData) {
  const staff = await staffOrThrow();
  const id = z.string().uuid().parse(str(form, "id"));
  await adminDb().from("teacher_answers").delete().eq("id", id).eq("institute_id", staff.instituteId);
  revalidatePath("/admin/knowledge");
}
