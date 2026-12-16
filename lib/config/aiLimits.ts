// AI limits: the defaults in code, and the shape of the `config/ai` document that overrides them without a deploy
// (edited on /admin/ai, read on the server by lib/server/ai/limits.ts). Pure: shared by the server and the admin UI.
import { z } from "zod";
import { FREE_AI_TRIES } from "@/lib/schemas/subscription.schema";

/** Default max AI requests per UTC day for premium users (protects the Gemini bill). */
export const PREMIUM_DAILY_AI_LIMIT = 50;

/** Allowed range for each limit; the admin form and the server both enforce it. */
export const AI_LIMIT_BOUNDS = {
  freeTries: { min: 0, max: 50 },
  premiumDaily: { min: 1, max: 1000 },
} as const;

export const aiLimitsSchema = z.object({
  /** Free tries a new account starts with (also what "restore tries" gives back). */
  freeTries: z.number().int().min(AI_LIMIT_BOUNDS.freeTries.min).max(AI_LIMIT_BOUNDS.freeTries.max),
  /** Premium requests per UTC day. */
  premiumDaily: z.number().int().min(AI_LIMIT_BOUNDS.premiumDaily.min).max(AI_LIMIT_BOUNDS.premiumDaily.max),
});
export type AiLimits = z.infer<typeof aiLimitsSchema>;

export const DEFAULT_AI_LIMITS: AiLimits = { freeTries: FREE_AI_TRIES, premiumDaily: PREMIUM_DAILY_AI_LIMIT };

/** The stored document over the defaults, field by field: a missing or invalid field keeps its default. */
export function parseAiLimits(raw: unknown): AiLimits {
  const data = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const field = <K extends keyof AiLimits>(key: K): AiLimits[K] => {
    const parsed = aiLimitsSchema.shape[key].safeParse(data[key]);
    return parsed.success ? (parsed.data as AiLimits[K]) : DEFAULT_AI_LIMITS[key];
  };
  return { freeTries: field("freeTries"), premiumDaily: field("premiumDaily") };
}
