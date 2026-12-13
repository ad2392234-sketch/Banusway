/**
 * Seeds the demo institute. Safe to run more than once.
 *   npm run seed
 * Creates: Vidyankur Coaching Centre, Nagpur (owner + physics teacher logins),
 * batch "JEE 2027 - Batch A", Physics > Laws of Motion with sample notes and a
 * question bank (processed into searchable chunks).
 */
import fs from "node:fs";
import path from "node:path";
import { adminDb } from "@/lib/supabase/admin";
import { processMaterial } from "@/lib/rag/ingest";

const DEMO = {
  institute: {
    slug: "vidyankur-nagpur",
    name: "Vidyankur Coaching Centre, Nagpur",
    city: "Nagpur",
    plan_id: "growth",
    answer_style: [
      "We teach Class 11-12 JEE and NEET students in Nagpur. Most students are comfortable in Hinglish.",
      "Always start from the concept and the law being used, then draw the free body diagram in words before writing equations.",
      "Use SI units throughout and take g = 10 m/s^2 unless the question says otherwise.",
      "Solve in short numbered steps, put the final answer in bold, and end with one exam tip or common mistake.",
      "Be warm and encouraging, like a teacher after class (\"Bahut accha question hai!\"), but keep it brief.",
    ].join("\n"),
  },
  owner: { email: "owner@vidyankur.demo", password: "Vidyankur@2027", fullName: "Rajesh Deshmukh" },
  teacher: { email: "physics@vidyankur.demo", password: "Vidyankur@2027", fullName: "Priya Kulkarni", subject: "Physics" },
  batch: { name: "JEE 2027 - Batch A", course: "JEE", class_level: "Class 11", access_code: "VCC-JEE27A" },
  subject: "Physics",
  chapters: ["Units and Measurements", "Motion in a Straight Line", "Laws of Motion", "Work, Energy and Power"],
  materials: [
    { file: "laws-of-motion-notes.pdf", title: "Laws of Motion - Class Notes", kind: "notes" },
    { file: "laws-of-motion-question-bank.pdf", title: "Laws of Motion - Weekly Test Question Bank", kind: "question_bank" },
  ],
} as const;

const db = adminDb();

async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>, what: string): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
}

async function ensureUser(email: string, password: string, fullName: string): Promise<string> {
  const { data } = await db.auth.admin.listUsers({ perPage: 1000 });
  const existing = data.users.find((u) => u.email === email);
  if (existing) return existing.id;
  const created = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName } });
  if (created.error || !created.data.user) throw new Error(`create user ${email}: ${created.error?.message}`);
  return created.data.user.id;
}

async function main() {
  console.log("Seeding demo institute...");
  const inst = await must(
    db.from("institutes").upsert(DEMO.institute, { onConflict: "slug" }).select("id").single(),
    "institute",
  );
  const instituteId = (inst as { id: string }).id;

  const ownerId = await ensureUser(DEMO.owner.email, DEMO.owner.password, DEMO.owner.fullName);
  const teacherId = await ensureUser(DEMO.teacher.email, DEMO.teacher.password, DEMO.teacher.fullName);
  await must(
    db.from("staff").upsert(
      [
        { user_id: ownerId, institute_id: instituteId, full_name: DEMO.owner.fullName, role: "owner" },
        { user_id: teacherId, institute_id: instituteId, full_name: DEMO.teacher.fullName, role: "teacher", subject: DEMO.teacher.subject },
      ],
      { onConflict: "user_id" },
    ),
    "staff",
  );

  await must(
    db.from("batches").upsert({ institute_id: instituteId, ...DEMO.batch }, { onConflict: "access_code" }),
    "batch",
  );

  const subject = (await must(
    db.from("subjects").upsert({ institute_id: instituteId, name: DEMO.subject }, { onConflict: "institute_id,name" }).select("id").single(),
    "subject",
  )) as { id: string };

  const chapterIds: Record<string, string> = {};
  for (const [position, name] of DEMO.chapters.entries()) {
    const ch = (await must(
      db.from("chapters").upsert({ institute_id: instituteId, subject_id: subject.id, name, position }, { onConflict: "subject_id,name" }).select("id").single(),
      `chapter ${name}`,
    )) as { id: string };
    chapterIds[name] = ch.id;
  }

  const chapterId = chapterIds["Laws of Motion"];
  for (const m of DEMO.materials) {
    const storagePath = `${instituteId}/${chapterId}/demo-${m.file}`;
    const bytes = fs.readFileSync(path.resolve("supabase/seed-data", m.file));
    const up = await db.storage.from("materials").upload(storagePath, bytes, { contentType: "application/pdf", upsert: true });
    if (up.error) throw new Error(`upload ${m.file}: ${up.error.message}`);

    const existing = await db.from("materials").select("id").eq("storage_path", storagePath).maybeSingle();
    let materialId = existing.data?.id as string | undefined;
    if (!materialId) {
      const row = (await must(
        db
          .from("materials")
          .insert({ institute_id: instituteId, chapter_id: chapterId, kind: m.kind, title: m.title, storage_path: storagePath, uploaded_by: ownerId })
          .select("id")
          .single(),
        `material ${m.file}`,
      )) as { id: string };
      materialId = row.id;
    }
    const result = await processMaterial(materialId, instituteId);
    console.log(`  ${m.title}: ${result.pages} pages -> ${result.chunks} chunks`);
  }

  console.log("\nDone. Demo logins:");
  console.log(`  Owner:   ${DEMO.owner.email} / ${DEMO.owner.password}   (/admin/login)`);
  console.log(`  Teacher: ${DEMO.teacher.email} / ${DEMO.teacher.password}`);
  console.log(`  Student: access code ${DEMO.batch.access_code} + any name + roll number   (/student)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
