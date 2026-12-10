// AI limits shared by the server guard (lib/server/ai/guard.ts) and the UI that shows them (admin panel).
// Free tries live in lib/schemas/subscription.schema.ts (FREE_AI_TRIES), next to the subscription shape.

/** Max AI requests per UTC day for premium users (protects the Gemini bill). */
export const PREMIUM_DAILY_AI_LIMIT = 50;
