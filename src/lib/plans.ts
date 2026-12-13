import "server-only";
import { adminDb } from "@/lib/supabase/admin";

export type Plan = { id: string; name: string; monthly_doubt_limit: number; monthly_test_limit: number; price_inr_per_month: number };

/** Start of the current billing month in India time (1st, 00:00 IST). */
export function monthStartIST(now = new Date()): Date {
  const ist = new Date(now.getTime() + 5.5 * 3600 * 1000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - 5.5 * 3600 * 1000);
}

export function nextMonthStartIST(now = new Date()): Date {
  const ist = new Date(now.getTime() + 5.5 * 3600 * 1000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + 1, 1) - 5.5 * 3600 * 1000);
}

export type Usage = {
  plan: Plan;
  periodStart: Date;
  periodEnd: Date;
  doubts: number;
  tests: number;
  inputTokens: number;
  outputTokens: number;
};

export async function getUsage(instituteId: string): Promise<Usage> {
  const db = adminDb();
  const periodStart = monthStartIST();
  const { data: inst, error } = await db
    .from("institutes")
    .select("plans(id, name, monthly_doubt_limit, monthly_test_limit, price_inr_per_month)")
    .eq("id", instituteId)
    .single();
  if (error || !inst) throw new Error("Institute not found");

  const since = periodStart.toISOString();
  const [doubts, tests, events] = await Promise.all([
    db.from("usage_events").select("id", { count: "exact", head: true }).eq("institute_id", instituteId).eq("kind", "doubt").gte("created_at", since),
    db.from("usage_events").select("id", { count: "exact", head: true }).eq("institute_id", instituteId).eq("kind", "practice_test").gte("created_at", since),
    db.from("usage_events").select("input_tokens, output_tokens").eq("institute_id", instituteId).gte("created_at", since).limit(100000),
  ]);
  return {
    plan: inst.plans as unknown as Plan,
    periodStart,
    periodEnd: nextMonthStartIST(),
    doubts: doubts.count ?? 0,
    tests: tests.count ?? 0,
    inputTokens: (events.data ?? []).reduce((n, e) => n + e.input_tokens, 0),
    outputTokens: (events.data ?? []).reduce((n, e) => n + e.output_tokens, 0),
  };
}

export function remaining(u: Usage, kind: "doubt" | "practice_test"): number {
  return kind === "doubt" ? u.plan.monthly_doubt_limit - u.doubts : u.plan.monthly_test_limit - u.tests;
}
