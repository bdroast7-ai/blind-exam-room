import { buildState, getExamByCode, syncStatus } from "@/lib/exam";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const rate = await checkRateLimit(req, "read-room", 90, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);
  const token = req.headers.get("x-player-token");
  const exam = await getExamByCode(code);
  if (!exam) return Response.json({ error: "Exam not found" }, { status: 404 });
  const synced = await syncStatus(exam);
  return Response.json(await buildState(synced, token));
}
