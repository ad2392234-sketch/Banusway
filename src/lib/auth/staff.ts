import "server-only";
import { redirect } from "next/navigation";
import { authClient } from "@/lib/supabase/server";
import { adminDb } from "@/lib/supabase/admin";

export type StaffContext = {
  userId: string;
  email: string;
  fullName: string;
  role: "owner" | "teacher";
  instituteId: string;
  instituteName: string;
};

/** Returns the signed-in staff member and their institute, or null. */
export async function getStaff(): Promise<StaffContext | null> {
  const supabase = await authClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return null;

  const { data: row } = await adminDb()
    .from("staff")
    .select("full_name, role, institute_id, institutes(name)")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!row) return null;

  const inst = row.institutes as unknown as { name: string } | null;
  return {
    userId: user.id,
    email: user.email ?? "",
    fullName: row.full_name,
    role: row.role,
    instituteId: row.institute_id,
    instituteName: inst?.name ?? "",
  };
}

/** For pages: redirects to the staff login when there is no session. */
export async function requireStaff(opts: { ownerOnly?: boolean } = {}): Promise<StaffContext> {
  const staff = await getStaff();
  if (!staff) redirect("/admin/login");
  if (opts.ownerOnly && staff.role !== "owner") redirect("/admin");
  return staff;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** For route handlers / server actions: throws instead of redirecting. */
export async function staffOrThrow(opts: { ownerOnly?: boolean } = {}): Promise<StaffContext> {
  const staff = await getStaff();
  if (!staff) throw new HttpError(401, "Please sign in again.");
  if (opts.ownerOnly && staff.role !== "owner") throw new HttpError(403, "Only the institute owner can do this.");
  return staff;
}
