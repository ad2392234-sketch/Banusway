import "server-only";
import { adminDb } from "@/lib/supabase/admin";
import type { TopicRow } from "@/components/TopicChart";

type Count = { chapter_id: string | null; chapter_name: string; subject_name: string; total: number; flagged: number };

/** Doubts per chapter in the last 7 days, with the previous 7 days for comparison. */
export async function weeklyTopics(instituteId: string): Promise<TopicRow[]> {
  const db = adminDb();
  const now = Date.now();
  const week = 7 * 24 * 3600 * 1000;
  const [thisWeek, prevWeek] = await Promise.all([
    db.rpc("topic_counts", { p_institute_id: instituteId, p_since: new Date(now - week).toISOString() }),
    db.rpc("topic_counts", { p_institute_id: instituteId, p_since: new Date(now - 2 * week).toISOString() }),
  ]);
  if (thisWeek.error) throw new Error(thisWeek.error.message);
  const current = (thisWeek.data ?? []) as Count[];
  const twoWeeks = new Map(((prevWeek.data ?? []) as Count[]).map((c) => [c.chapter_id ?? "none", Number(c.total)]));
  return current.map((c) => {
    const key = c.chapter_id ?? "none";
    return {
      key,
      chapter: c.chapter_name,
      subject: c.subject_name,
      total: Number(c.total),
      flagged: Number(c.flagged),
      lastWeek: (twoWeeks.get(key) ?? 0) - Number(c.total),
      href: `/admin/doubts?status=all&chapter=${key}`,
    };
  });
}
