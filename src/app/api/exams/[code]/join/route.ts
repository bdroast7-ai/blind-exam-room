import { db } from "@/db";
import { exams, players } from "@/db/schema";
import { getExamByCode, newToken, normalizePlayerName } from "@/lib/exam";
import { and, eq, sql } from "drizzle-orm";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const rate = await checkRateLimit(req, "join-exam", 10, 10 * 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  const name = normalizePlayerName(String(body.name ?? ""));
  const suppliedToken = req.headers.get("x-player-token");
  if (!name) return Response.json({ error: "Enter your name" }, { status: 400 });
  const exam = await getExamByCode(code);
  if (!exam) return Response.json({ error: "No exam with that code" }, { status: 404 });

  // Re-join with same name (e.g. phone refreshed / switched device)
  const [existing] = await db
    .select()
    .from(players)
    .where(and(eq(players.examId, exam.id), sql`lower(trim(${players.name})) = lower(${name})`))
    .limit(1);
  if (existing) {
    // A display name is not proof of identity. Only the original high-entropy
    // session token may resume an existing participant session.
    if (suppliedToken && suppliedToken === existing.token) {
      return Response.json({ token: existing.token, name: existing.name });
    }
    return Response.json(
      { error: "That name is already in this room. Re-enter from the original device/session; names cannot recover a session." },
      { status: 409 },
    );
  }

  const token = newToken();
  try {
    const outcome = await db.transaction(async (tx) => {
      // Serialize joining against the host starting the exam. A request that
      // waited for the start transaction must re-check the locked status.
      const [lockedExam] = await tx
        .select({ status: exams.status })
        .from(exams)
        .where(eq(exams.id, exam.id))
        .for("update");
      if (!lockedExam || lockedExam.status !== "lobby") return "closed" as const;
      await tx.insert(players).values({ examId: exam.id, name, token });
      return "joined" as const;
    });
    if (outcome === "closed") {
      return Response.json({ error: "This exam has already started — late entry is closed." }, { status: 409 });
    }
  } catch (error) {
    const [race] = await db
      .select()
      .from(players)
      .where(and(eq(players.examId, exam.id), sql`lower(trim(${players.name})) = lower(${name})`))
      .limit(1);
    if (race && suppliedToken && suppliedToken === race.token) {
      return Response.json({ token: race.token, name: race.name });
    }
    if (race) return Response.json({ error: "That name was just claimed. Choose another name." }, { status: 409 });
    throw error;
  }

  return Response.json({ token, name });
}
