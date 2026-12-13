import { requireStaff } from "@/lib/auth/staff";
import { adminDb } from "@/lib/supabase/admin";
import { addTeacher, updateAnswerStyle } from "../../actions";
import { ActionForm } from "@/components/ActionForm";

export default async function SettingsPage() {
  const staff = await requireStaff();
  const db = adminDb();
  const [{ data: institute }, { data: team }] = await Promise.all([
    db.from("institutes").select("name, city, answer_style").eq("id", staff.instituteId).single(),
    db.from("staff").select("user_id, full_name, role, subject").eq("institute_id", staff.instituteId).order("created_at"),
  ]);
  const isOwner = staff.role === "owner";

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Settings</h1>

      <section className="card">
        <h2 className="font-semibold text-gray-900">How our teachers explain</h2>
        <p className="mt-1 text-sm text-gray-600">
          Every AI answer follows this. Write it the way you would brief a new teacher. Teachers&apos; own replies to flagged doubts are also reused as examples.
        </p>
        {isOwner ? (
          <ActionForm action={updateAnswerStyle} submitLabel="Save style" className="mt-3 space-y-3" resetOnSuccess={false}>
            <textarea name="answerStyle" rows={7} className="input" defaultValue={institute?.answer_style ?? ""} placeholder="e.g. Start from the concept, draw the free body diagram in words, use SI units..." />
          </ActionForm>
        ) : (
          <p className="mt-3 whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-sm text-gray-800">{institute?.answer_style || "Not set yet."}</p>
        )}
      </section>

      <section className="card">
        <h2 className="font-semibold text-gray-900">Team</h2>
        <ul className="mt-2 divide-y divide-gray-100 text-sm">
          {(team ?? []).map((t) => (
            <li key={t.user_id} className="flex items-center gap-2 py-2">
              <span className="font-medium text-gray-900">{t.full_name}</span>
              <span className="badge bg-gray-100 text-gray-600">{t.role}</span>
              {t.subject && <span className="text-gray-500">{t.subject}</span>}
            </li>
          ))}
        </ul>
        {isOwner && (
          <>
            <h3 className="mt-5 mb-2 text-sm font-semibold text-gray-900">Add a teacher</h3>
            <ActionForm action={addTeacher} submitLabel="Add teacher" className="grid gap-3 sm:grid-cols-2">
              <input name="fullName" className="input" placeholder="Full name" required />
              <input name="subject" className="input" placeholder="Subject (optional)" />
              <input name="email" type="email" className="input" placeholder="Email" required />
              <input name="password" type="text" className="input" placeholder="Temporary password (8+ chars)" minLength={8} required />
            </ActionForm>
          </>
        )}
      </section>
    </div>
  );
}
