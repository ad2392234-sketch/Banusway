import "server-only";
import { env } from "@/lib/env";

// Optional vector embeddings via Voyage AI (Anthropic's recommended embedding
// provider). Without VOYAGE_API_KEY, DoubtDesk uses Postgres full-text search
// only; Claude rewrites every doubt into an English search query first, so
// keyword search still works for Hindi / Hinglish questions.

export const EMBEDDING_DIMENSIONS = 1024;

export function embeddingsEnabled(): boolean {
  return Boolean(env.voyageApiKey());
}

export async function embed(texts: string[], inputType: "document" | "query"): Promise<number[][] | null> {
  const apiKey = env.voyageApiKey();
  if (!apiKey || texts.length === 0) return null;

  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 64) {
    const batch = texts.slice(i, i + 64);
    const res = await fetch("https://api.voyageai.com/v1/embeddings", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        input: batch,
        model: env.voyageModel(),
        input_type: inputType,
        output_dimension: EMBEDDING_DIMENSIONS,
      }),
    });
    if (!res.ok) throw new Error(`Voyage embeddings failed (${res.status}): ${await res.text()}`);
    const json = (await res.json()) as { data: { embedding: number[]; index: number }[] };
    const sorted = [...json.data].sort((a, b) => a.index - b.index);
    out.push(...sorted.map((d) => d.embedding));
  }
  return out;
}

/** pgvector accepts the JSON array text form. */
export function toPgVector(v: number[] | null | undefined): string | null {
  return v ? JSON.stringify(v) : null;
}
