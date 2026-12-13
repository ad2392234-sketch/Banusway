"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/lib/supabase/browser";

export function UploadForm({ chapters }: { chapters: { id: string; label: string }[] }) {
  const router = useRouter();
  const [chapterId, setChapterId] = useState(chapters[0]?.id ?? "");
  const [kind, setKind] = useState<"notes" | "question_bank">("notes");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      setStatus("Preparing upload...");
      const res = await fetch("/api/admin/materials/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chapterId, kind, title: title || file.name.replace(/\.pdf$/i, ""), fileName: file.name }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not start the upload");

      setStatus("Uploading PDF...");
      const { error: upErr } = await browserClient().storage.from("materials").uploadToSignedUrl(json.path, json.token, file, { contentType: "application/pdf" });
      if (upErr) throw new Error(upErr.message);

      setStatus("Reading pages and building the search index (can take a minute)...");
      const proc = await fetch(`/api/admin/materials/${json.materialId}/process`, { method: "POST" });
      const pj = await proc.json();
      if (!proc.ok) throw new Error(pj.error ?? "Processing failed");

      setStatus(`Done: ${pj.pages} pages, ${pj.chunks} searchable chunks.`);
      setTitle("");
      setFile(null);
      (e.target as HTMLFormElement).reset();
    } catch (err) {
      setStatus(null);
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <div>
        <label className="label">Chapter</label>
        <select className="input" value={chapterId} onChange={(e) => setChapterId(e.target.value)}>
          {chapters.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Type</label>
        <select className="input" value={kind} onChange={(e) => setKind(e.target.value as "notes" | "question_bank")}>
          <option value="notes">Chapter notes</option>
          <option value="question_bank">Question bank / past test paper</option>
        </select>
      </div>
      <div>
        <label className="label">Title</label>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Defaults to the file name" />
      </div>
      <div>
        <label className="label">PDF file (max 50 MB)</label>
        <input type="file" accept="application/pdf" className="input py-1.5" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={busy || !file}>{busy ? "Working..." : "Upload and process"}</button>
        {status && <p className="text-sm text-gray-700">{status}</p>}
        {error && <p className="text-sm text-red-700">{error}</p>}
      </div>
    </form>
  );
}
