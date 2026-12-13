import { requireStaff } from "@/lib/auth/staff";
import { adminDb } from "@/lib/supabase/admin";
import { createBatch, rotateAccessCode, setBatchActive } from "../../actions";
import { ActionForm } from "@/components/ActionForm";

export default async function BatchesPage() {
  const staff = await requireStaff();
  const db = adminDb();
  const [{ data: batches }, { data: students }] = await Promise.all([
    db.from("batches").select("id, name, course, class_level, access_code, active").eq("institute_id", staff.instituteId).order("created_at"),
    db.from("students").select("batch_id").eq("institute_id", staff.instituteId),
  ]);
  const counts = new Map<string, number>();
  for (const s of students ?? []) counts.set(s.batch_id, (counts.get(s.batch_id) ?? 0) + 1);
  const isOwner = staff.role === "owner";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Batches</h1>
        <p className="text-sm text-gray-600">Students sign in at <span className="font-mono">/student</span> with their batch access code, name and roll number.</p>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="px-4 py-2 font-medium">Batch</th>
              <th className="px-4 py-2 font-medium">Course</th>
              <th className="px-4 py-2 font-medium">Access code</th>
              <th className="px-4 py-2 font-medium text-right">Students</th>
              <th className="px-4 py-2 font-medium">Status</th>
              {isOwner && <th className="px-4 py-2" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {(batches ?? []).map((b) => (
              <tr key={b.id}>
                <td className="px-4 py-2 font-medium text-gray-900">{b.name}</td>
                <td className="px-4 py-2 text-gray-700">{b.course}{b.class_level ? ` · ${b.class_level}` : ""}</td>
                <td className="px-4 py-2 font-mono text-gray-900">{b.access_code}</td>
                <td className="px-4 py-2 text-right tabular-nums">{counts.get(b.id) ?? 0}</td>
                <td className="px-4 py-2">
                  <span className={`badge ${b.active ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"}`}>{b.active ? "Active" : "Paused"}</span>
                </td>
                {isOwner && (
                  <td className="px-4 py-2">
                    <div className="flex justify-end gap-3 text-xs">
                      <form action={rotateAccessCode}>
                        <input type="hidden" name="id" value={b.id} />
                        <button className="text-brand-600 hover:underline">New code</button>
                      </form>
                      <form action={setBatchActive}>
                        <input type="hidden" name="id" value={b.id} />
                        <input type="hidden" name="active" value={String(!b.active)} />
                        <button className="text-gray-600 hover:underline">{b.active ? "Pause" : "Activate"}</button>
                      </form>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {(batches ?? []).length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">No batches yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {isOwner && (
        <div className="card max-w-xl">
          <h2 className="mb-3 font-semibold text-gray-900">Create batch</h2>
          <ActionForm action={createBatch} submitLabel="Create batch" className="space-y-3">
            <input name="name" className="input" placeholder="e.g. JEE 2027 - Batch B" required />
            <div className="grid grid-cols-2 gap-3">
              <select name="course" className="input" defaultValue="JEE">
                <option>JEE</option>
                <option>NEET</option>
                <option>Other</option>
              </select>
              <select name="classLevel" className="input" defaultValue="Class 11">
                <option>Class 11</option>
                <option>Class 12</option>
                <option>Dropper</option>
              </select>
            </div>
          </ActionForm>
        </div>
      )}
    </div>
  );
}
