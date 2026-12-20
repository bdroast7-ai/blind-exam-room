import { buildResults, getExamByCode, getPlayerByToken, syncStatus } from "@/lib/exam";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const rate = await checkRateLimit(req, "read-results", 20, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);
  const exam = await getExamByCode(code);
  if (!exam) return Response.json({ error: "Exam not found" }, { status: 404 });
  const participant = await getPlayerByToken(exam.id, req.headers.get("x-player-token"));
  if (!participant) return Response.json({ error: "Join this exam to view its results." }, { status: 403 });
  const synced = await syncStatus(exam);
  // Answers & explanations stay locked until the exam is over.
  if (synced.status !== "finished") {
    return Response.json({ error: "Results are locked until the exam ends." }, { status: 403 });
  }
  return Response.json(await buildResults(synced));
}
