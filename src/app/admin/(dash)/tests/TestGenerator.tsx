"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function TestGenerator({ chapters, disabled }: { chapters: { id: string; label: string; hasBank: boolean }[]; disabled: boolean }) {
  const router = useRouter();
  const first = chapters.find((c) => c.hasBank) ?? chapters[0];
  const [chapterId, setChapterId] = useState(first?.id ?? "");
  const [difficulty, setDifficulty] = useState("mixed");
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = chapters.find((c) => c.id === chapterId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/tests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chapterId, difficulty, count }) });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(json.error ?? "Could not generate the test");
    router.push(`/admin/tests/${json.id}`);
  }

  if (chapters.length === 0) return <p className="text-sm text-gray-600">Add chapters and upload a question bank first.</p>;
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-4">
      <div className="sm:col-span-2">
        <label className="label" htmlFor="chapter">Chapter</label>
        <select id="chapter" className="input" value={chapterId} onChange={(e) => setChapterId(e.target.value)}>
          {chapters.map((c) => <option key={c.id} value={c.id}>{c.label}{c.hasBank ? "" : " (no question bank)"}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="difficulty">Difficulty</label>
        <select id="difficulty" className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
          <option value="mixed">Mixed</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="count">Questions</label>
        <input id="count" type="number" min={3} max={30} className="input" value={count} onChange={(e) => setCount(Number(e.target.value))} />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-4">
        <button className="btn-primary" disabled={busy || disabled || !selected?.hasBank}>{busy ? "Generating (up to a minute)..." : "Generate test"}</button>
        {selected && !selected.hasBank && <p className="text-sm text-amber-700">Upload a question bank for this chapter first.</p>}
        {disabled && <p className="text-sm text-amber-700">Monthly test limit reached.</p>}
        {error && <p className="text-sm text-red-700">{error}</p>}
      </div>
    </form>
  );
}
