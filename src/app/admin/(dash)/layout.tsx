import Link from "next/link";
import { requireStaff } from "@/lib/auth/staff";
import { signOut } from "../actions";
import { NavLinks } from "./NavLinks";
import { adminDb } from "@/lib/supabase/admin";
import { getUsage } from "@/lib/plans";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const [{ count: flaggedCount }, usage] = await Promise.all([
    adminDb().from("doubts").select("id", { count: "exact", head: true }).eq("institute_id", staff.instituteId).eq("status", "flagged"),
    getUsage(staff.instituteId),
  ]);
  const doubtShare = usage.doubts / Math.max(1, usage.plan.monthly_doubt_limit);
  return (
    <div className="min-h-dvh">
      <header className="border-b border-gray-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="text-lg font-bold text-brand-700">DoubtDesk</Link>
            <span className="hidden text-sm text-gray-500 sm:inline">{staff.instituteName}</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-gray-600">
              {staff.fullName} <span className="badge bg-gray-100 text-gray-600">{staff.role}</span>
            </span>
            <form action={signOut}>
              <button className="text-gray-500 hover:text-gray-900">Sign out</button>
            </form>
          </div>
        </div>
        <NavLinks isOwner={staff.role === "owner"} flaggedCount={flaggedCount ?? 0} />
      </header>
      {doubtShare >= 0.8 && (
        <div className={`print:hidden ${doubtShare >= 1 ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-800"}`}>
          <p className="mx-auto max-w-6xl px-4 py-2 text-sm">
            {doubtShare >= 1
              ? "This month's doubt limit is used up: students can't ask new doubts until the 1st."
              : `${usage.doubts} of ${usage.plan.monthly_doubt_limit} doubts used this month.`}{" "}
            {staff.role === "owner" && <Link href="/admin/usage" className="font-semibold underline">See usage</Link>}
          </p>
        </div>
      )}
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
