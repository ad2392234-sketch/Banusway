"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Markdown } from "@/components/Markdown";

type Citation =
  | { label: string; type: "material"; kind: "notes" | "question_bank"; materialTitle: string; subject: string; chapter: string; page: number }
  | { label: string; type: "teacher"; teacherName: string; chapter: string | null };

type Doubt = {
  id: string;
  question_text: string;
  image_url: string | null;
  status: "answered" | "flagged" | "teacher_answered";
  ai_answer: string | null;
  citations: Citation[];
  teacher_answer: string | null;
  answered_at: string | null;
  created_at: string;
};

type Pending = { text: string; preview: string | null };
type Photo = { base64: string; mediaType: "image/jpeg"; preview: string };

/** Downscale a camera photo so it uploads fast on mobile data. */
async function resizePhoto(file: File): Promise<Photo> {
  const bitmap = await createImageBitmap(file);
  const max = 1600;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return { base64: dataUrl.split(",")[1], mediaType: "image/jpeg", preview: dataUrl };
}

function CitationChips({ citations }: { citations: Citation[] }) {
  if (!citations?.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5 border-t border-gray-200 pt-2">
      {citations.map((c) => (
        <span key={c.label} className="badge bg-white text-gray-600 ring-1 ring-gray-200">
          {c.type === "material"
            ? `${c.subject} › ${c.chapter} · ${c.kind === "notes" ? "Notes" : "Question bank"} p. ${c.page}`
            : `Teacher's answer · ${c.teacherName}`}
        </span>
      ))}
    </div>
  );
}

export function Chat() {
  const router = useRouter();
  const [doubts, setDoubts] = useState<Doubt[]>([]);
  const [me, setMe] = useState<{ name: string; batch: string; institute: string } | null>(null);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/student/doubts", { cache: "no-store" });
    if (res.status === 401) return router.replace("/student");
    const json = await res.json();
    setDoubts(json.doubts ?? []);
    setMe(json.student ?? null);
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  // Teachers may reply to flagged doubts later: check now and then.
  const waitingForTeacher = doubts.some((d) => d.status === "flagged");
  useEffect(() => {
    if (!waitingForTeacher) return;
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [waitingForTeacher, load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [doubts.length, pending]);

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setPhoto(await resizePhoto(file));
    } catch {
      setError("Could not read that photo. Try another one.");
    }
  }

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    if (pending || (!text.trim() && !photo)) return;
    setError(null);
    setPending({ text: text.trim(), preview: photo?.preview ?? null });
    const body = { text: text.trim(), image: photo ? { base64: photo.base64, mediaType: photo.mediaType } : null };
    setText("");
    setPhoto(null);
    try {
      const res = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) return router.replace("/student");
      if (!res.ok) throw new Error(json.error ?? "Could not send your doubt");
      setDoubts((d) => [...d, json.doubt]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your doubt");
      setText(body.text);
    } finally {
      setPending(null);
    }
  }

  async function logout() {
    await fetch("/api/student/logout", { method: "POST" });
    router.replace("/student");
  }

  return (
    <div className="mx-auto flex h-dvh max-w-2xl flex-col bg-white md:border-x md:border-gray-200">
      <header className="flex items-center justify-between border-b border-gray-200 bg-brand-700 px-4 py-3 text-white">
        <div className="min-w-0">
          <p className="truncate font-semibold">{me?.institute || "DoubtDesk"}</p>
          <p className="truncate text-xs text-brand-100">
            {me ? `${me.name} · ${me.batch}` : "Loading..."}
          </p>
        </div>
        <button onClick={logout} className="rounded-md px-2 py-1 text-xs text-brand-100 hover:bg-brand-600">
          Sign out
        </button>
      </header>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#f3f5f9] px-3 py-4">
        {doubts.length === 0 && !pending && (
          <div className="mx-auto mt-10 max-w-sm text-center text-sm text-gray-500">
            <p className="text-base font-semibold text-gray-700">Ask your first doubt</p>
            <p className="mt-1">Type it in English, Hindi or Hinglish, or send a photo of the question. Answers come from your institute&apos;s notes.</p>
          </div>
        )}

        {doubts.map((d) => (
          <div key={d.id} className="space-y-2">
            <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-brand-600 px-3.5 py-2 text-[15px] text-white">
              {d.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={d.image_url} alt="Question photo" className="mb-1.5 max-h-56 rounded-lg" />
              )}
              {d.question_text && <p className="whitespace-pre-wrap">{d.question_text}</p>}
            </div>

            {d.ai_answer && (
              <div className={`max-w-[92%] rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-gray-800 ${d.status === "answered" ? "bg-white shadow-sm" : "bg-amber-50 ring-1 ring-amber-200"}`}>
                <Markdown>{d.ai_answer}</Markdown>
                <CitationChips citations={d.citations} />
              </div>
            )}

            {d.teacher_answer && (
              <div className="max-w-[92%] rounded-2xl rounded-bl-sm bg-emerald-50 px-3.5 py-2.5 text-gray-800 ring-1 ring-emerald-200">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-emerald-700">Teacher&apos;s reply</p>
                <Markdown>{d.teacher_answer}</Markdown>
              </div>
            )}
          </div>
        ))}

        {pending && (
          <div className="space-y-2">
            <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-brand-600/80 px-3.5 py-2 text-[15px] text-white">
              {pending.preview && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pending.preview} alt="Question photo" className="mb-1.5 max-h-56 rounded-lg" />
              )}
              {pending.text && <p className="whitespace-pre-wrap">{pending.text}</p>}
            </div>
            <div className="w-fit rounded-2xl rounded-bl-sm bg-white px-4 py-3 text-sm text-gray-500 shadow-sm">
              <span className="inline-flex gap-1">
                <span className="h-2 w-2 animate-bounce rounded-full bg-gray-400" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-gray-400 [animation-delay:150ms]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-gray-400 [animation-delay:300ms]" />
              </span>
              <span className="ml-2">Checking your notes...</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && <p className="bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      <form onSubmit={send} className="border-t border-gray-200 bg-white p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {photo && (
          <div className="relative mb-2 ml-1 w-fit">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.preview} alt="Selected photo" className="h-20 rounded-lg ring-1 ring-gray-200" />
            <button type="button" onClick={() => setPhoto(null)} className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-gray-800 text-xs text-white" aria-label="Remove photo">
              ✕
            </button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={pickPhoto} />
          <button type="button" onClick={() => fileRef.current?.click()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gray-300 text-gray-600 hover:bg-gray-50" aria-label="Attach a photo of the question">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
          </button>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(min-width: 768px)").matches) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder="Type your doubt..."
            className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-gray-300 px-4 py-2.5 text-[15px] focus:border-brand-500 focus:outline-none"
          />
          <button type="submit" disabled={Boolean(pending) || (!text.trim() && !photo)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white disabled:opacity-40" aria-label="Send">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
              <path d="M3.4 20.4 21 12 3.4 3.6 3.3 10l12.5 2-12.5 2z" />
            </svg>
          </button>
        </div>
      </form>
    </div>
  );
}
