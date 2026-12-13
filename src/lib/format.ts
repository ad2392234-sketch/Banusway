export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function istTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/** Strips characters that have meaning inside PostgREST filter strings. */
export function safeSearch(q: string): string {
  return q.replace(/[,()%*\\:"']/g, " ").trim().slice(0, 60);
}

export const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  flagged: { label: "Needs teacher", cls: "bg-amber-50 text-amber-800 ring-1 ring-amber-200" },
  answered: { label: "AI answered", cls: "bg-blue-50 text-blue-700" },
  teacher_answered: { label: "Teacher answered", cls: "bg-emerald-50 text-emerald-700" },
};
