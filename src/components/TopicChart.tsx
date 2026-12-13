"use client";

import { useState } from "react";
import Link from "next/link";

export type TopicRow = { key: string; chapter: string; subject: string; total: number; flagged: number; lastWeek: number; href: string };

// Single-series horizontal bar chart: doubts per chapter. One colour, no legend;
// every bar carries its own count, so colour never carries meaning on its own.
export function TopicChart({ rows }: { rows: TopicRow[] }) {
  const [hover, setHover] = useState<string | null>(null);
  const [asTable, setAsTable] = useState(false);
  const max = Math.max(1, ...rows.map((r) => r.total));

  if (rows.length === 0) return <p className="py-6 text-center text-sm text-gray-500">No doubts in the last 7 days.</p>;

  return (
    <div className="viz-root">
      <div className="mb-2 flex justify-end">
        <button onClick={() => setAsTable((v) => !v)} className="text-xs font-medium text-brand-600 hover:underline">
          {asTable ? "Show chart" : "Show as table"}
        </button>
      </div>
      {asTable ? (
        <table className="w-full text-left text-sm">
          <thead className="text-gray-600">
            <tr><th className="py-1 font-medium">Chapter</th><th className="py-1 text-right font-medium">Doubts</th><th className="py-1 text-right font-medium">Needed teacher</th><th className="py-1 text-right font-medium">Previous 7 days</th></tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r) => (
              <tr key={r.key}>
                <td className="py-1.5">{r.subject ? `${r.subject} › ` : ""}{r.chapter}</td>
                <td className="py-1.5 text-right tabular-nums">{r.total}</td>
                <td className="py-1.5 text-right tabular-nums">{r.flagged}</td>
                <td className="py-1.5 text-right tabular-nums">{r.lastWeek}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <ul className="space-y-1" role="list" aria-label="Doubts per chapter, last 7 days">
          {rows.map((r) => {
            const delta = r.total - r.lastWeek;
            const pct = (r.total / max) * 100;
            return (
              <li key={r.key} className="relative">
                <Link
                  href={r.href}
                  onMouseEnter={() => setHover(r.key)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(r.key)}
                  onBlur={() => setHover(null)}
                  aria-label={`${r.subject} ${r.chapter}: ${r.total} doubts, ${r.flagged} needed a teacher, ${r.lastWeek} in the previous 7 days`}
                  className={`grid grid-cols-[minmax(0,11rem)_1fr] items-center gap-3 rounded-md px-1 py-1.5 sm:grid-cols-[minmax(0,15rem)_1fr] ${hover === r.key ? "bg-gray-50" : ""}`}
                >
                  <span className="truncate text-sm text-gray-800" title={r.subject ? `${r.subject} › ${r.chapter}` : r.chapter}>
                    {r.subject && <span className="text-gray-500">{r.subject} › </span>}{r.chapter}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="h-[18px] rounded-r bg-[#257de0]" style={{ width: `max(${pct * 0.8}%, 3px)` }} />
                    <span className="text-sm font-semibold text-gray-900 tabular-nums">{r.total}</span>
                    {r.flagged > 0 && <span className="text-xs text-gray-500">{r.flagged} to teacher</span>}
                  </span>
                </Link>
                {hover === r.key && (
                  <div role="tooltip" className="pointer-events-none absolute top-0 right-0 z-10 w-56 -translate-y-1/4 rounded-lg border border-gray-200 bg-white p-3 text-xs shadow-lg">
                    <p className="font-semibold text-gray-900">{r.subject ? `${r.subject} › ` : ""}{r.chapter}</p>
                    <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-gray-700">
                      <dt>Doubts (7 days)</dt><dd className="text-right tabular-nums">{r.total}</dd>
                      <dt>Needed a teacher</dt><dd className="text-right tabular-nums">{r.flagged}</dd>
                      <dt>Previous 7 days</dt><dd className="text-right tabular-nums">{r.lastWeek}</dd>
                      <dt>Change</dt><dd className="text-right tabular-nums">{delta > 0 ? `+${delta}` : delta}</dd>
                    </dl>
                    <p className="mt-1 text-gray-500">Click to see these doubts</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
