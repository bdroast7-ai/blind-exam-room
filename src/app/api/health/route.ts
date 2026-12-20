import { db } from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await db.execute(sql`
      select
        to_regclass('public.exams') as exams,
        to_regclass('public.players') as players,
        to_regclass('public.questions') as questions
    `);
    const row = (result as unknown as { rows?: Array<{ exams: string | null; players: string | null; questions: string | null }> }).rows?.[0];
    const ready = Boolean(row?.exams && row?.players && row?.questions);
    if (!ready) {
      return Response.json({ ok: false, database: "connected", schema: "incomplete" }, { status: 503 });
    }
    return Response.json({ ok: true, database: "connected", schema: "ready" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, database: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
