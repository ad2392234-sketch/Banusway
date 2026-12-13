"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RetryButton({ materialId }: { materialId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="text-xs font-medium text-brand-600 hover:underline disabled:opacity-50"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch(`/api/admin/materials/${materialId}/process`, { method: "POST" });
        setBusy(false);
        router.refresh();
      }}
    >
      {busy ? "Processing..." : "Retry processing"}
    </button>
  );
}
