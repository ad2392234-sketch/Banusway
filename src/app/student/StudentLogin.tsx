"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export function StudentLogin() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/student/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, name, rollNo }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(json.error ?? "Could not sign in");
      return;
    }
    router.replace("/student/chat");
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <Link href="/" className="mb-8 text-xl font-bold text-brand-700">
        DoubtDesk
      </Link>
      <h1 className="text-2xl font-bold text-gray-900">Student sign in</h1>
      <p className="mt-1 text-sm text-gray-600">Use the batch access code your institute gave you.</p>
      <form onSubmit={submit} className="card mt-6 space-y-4">
        <div>
          <label className="label" htmlFor="code">Batch access code</label>
          <input id="code" className="input uppercase tracking-widest" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. VCC-JEE27A" autoCapitalize="characters" autoComplete="off" required />
        </div>
        <div>
          <label className="label" htmlFor="name">Your name</label>
          <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" autoComplete="name" required />
        </div>
        <div>
          <label className="label" htmlFor="roll">Roll number</label>
          <input id="roll" className="input" value={rollNo} onChange={(e) => setRollNo(e.target.value)} placeholder="e.g. 27" inputMode="text" required />
        </div>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full py-3 text-base" disabled={busy}>
          {busy ? "Signing in..." : "Start asking doubts"}
        </button>
      </form>
    </main>
  );
}
