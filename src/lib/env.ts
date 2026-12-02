import { z } from 'zod';

const schema = z.object({
  VITE_SUPABASE_URL: z.string().url(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
});

export type EnvResult = { ok: true; env: z.infer<typeof schema> } | { ok: false; errors: string[] };

export function validateEnv(raw: Record<string, unknown> = import.meta.env): EnvResult {
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { ok: true, env: parsed.data };
  return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
}
