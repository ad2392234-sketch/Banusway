// Central place for environment variables. Server-only values are read lazily so
// that a missing key fails loudly at request time, not at build time.

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See README.md > Environment variables.`);
  return value;
}

export const env = {
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: () => required("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  supabaseServiceRoleKey: () => required("SUPABASE_SERVICE_ROLE_KEY"),
  studentSessionSecret: () => required("STUDENT_SESSION_SECRET"),
  claudeModel: () => process.env.CLAUDE_MODEL || "claude-opus-5-5",
  voyageApiKey: () => process.env.VOYAGE_API_KEY || null,
  voyageModel: () => process.env.VOYAGE_MODEL || "voyage-3.5",
};
