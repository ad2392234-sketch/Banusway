import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { env } from "@/lib/env";

let cached: Anthropic | null = null;

/** Reads ANTHROPIC_API_KEY from the environment. */
export function claude(): Anthropic {
  if (!cached) cached = new Anthropic();
  return cached;
}

export type Usage = { inputTokens: number; outputTokens: number; model: string };

export class AiRefusalError extends Error {}

/**
 * One Claude request whose reply must match a Zod schema (structured outputs).
 * Server-side fallback is on: if the model declines for policy reasons, the API
 * retries on its default fallback model inside the same call.
 */
export async function structuredCall<S extends z.ZodType>(opts: {
  system: string;
  content: Anthropic.Beta.BetaContentBlockParam[];
  schema: S;
  effort: "low" | "medium" | "high";
  maxTokens?: number;
}): Promise<{ data: z.infer<S>; usage: Usage }> {
  // Streaming + finalMessage() avoids HTTP timeouts on long replies.
  const stream = claude().beta.messages.stream({
    model: env.claudeModel(),
    max_tokens: opts.maxTokens ?? 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: opts.system,
    output_config: { effort: opts.effort, format: betaZodOutputFormat(opts.schema) },
    messages: [{ role: "user", content: opts.content }],
  });
  const response = await stream.finalMessage();

  if (response.stop_reason === "refusal") {
    throw new AiRefusalError("The AI declined to answer this request.");
  }
  if (response.stop_reason === "max_tokens") {
    throw new Error("The AI reply was cut off (max_tokens). Try a shorter request.");
  }
  if (!response.parsed_output) {
    throw new Error("The AI reply did not match the expected format.");
  }
  return {
    data: response.parsed_output as z.infer<S>,
    usage: {
      inputTokens: response.usage.input_tokens + (response.usage.cache_read_input_tokens ?? 0),
      outputTokens: response.usage.output_tokens,
      model: response.model,
    },
  };
}

/** Image content block from base64 data. */
export function imageBlock(base64: string, mediaType: "image/jpeg" | "image/png" | "image/webp"): Anthropic.Beta.BetaImageBlockParam {
  return { type: "image", source: { type: "base64", media_type: mediaType, data: base64 } };
}
