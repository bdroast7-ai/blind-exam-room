import { db } from "@/db";
import { sql } from "drizzle-orm";

/**
 * Shared, database-backed limiter for serverless deployments.
 * Requires the rate_limits table from drizzle/0001_rate_limits.sql.
 */
export async function checkRateLimit(
  request: Request,
  scope: string,
  limit: number,
  windowMs: number,
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = request.headers.get("x-real-ip") ?? forwarded ?? "unknown";
  const key = `${scope}:${ip.slice(0, 80)}`;

  const result = await db.execute(sql`
    INSERT INTO rate_limits (key, window_started_at, hits)
    VALUES (${key}, now(), 1)
    ON CONFLICT (key) DO UPDATE SET
      hits = CASE
        WHEN rate_limits.window_started_at <= now() - (${windowMs}::bigint * interval '1 millisecond') THEN 1
        ELSE rate_limits.hits + 1
      END,
      window_started_at = CASE
        WHEN rate_limits.window_started_at <= now() - (${windowMs}::bigint * interval '1 millisecond') THEN now()
        ELSE rate_limits.window_started_at
      END
    RETURNING hits, window_started_at
  `);

  const row = (result as unknown as { rows?: Array<{ hits: number; window_started_at: Date }> }).rows?.[0];
  const hits = Number(row?.hits ?? limit + 1);
  const started = row?.window_started_at ? new Date(row.window_started_at).getTime() : Date.now();
  const retryAfterSeconds = Math.max(1, Math.ceil((started + windowMs - Date.now()) / 1000));

  if (hits === 1) {
    // Opportunistic bounded cleanup; expired keys do not accumulate forever.
    await db.execute(sql`DELETE FROM rate_limits WHERE window_started_at < now() - interval '24 hours'`);
  }

  return { allowed: hits <= limit, retryAfterSeconds };
}

export function rateLimitResponse(retryAfterSeconds: number) {
  return Response.json(
    { error: "Too many requests. Please wait and try again." },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds), "Cache-Control": "no-store" } },
  );
}
