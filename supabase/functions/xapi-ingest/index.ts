import { jsonResponse, optionsResponse } from "../_shared/cors.ts";
import { verifyFinishToken } from "../_shared/finish-token.ts";
import { upsertAttempt } from "../_shared/attempts.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return optionsResponse();
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  if (!token) {
    return jsonResponse({ error: "Missing token" }, 401);
  }

  const payload = await verifyFinishToken(token);
  if (!payload) {
    return jsonResponse({ error: "Invalid or expired token" }, 401);
  }

  let statement: Record<string, unknown>;
  try {
    statement = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400);
  }

  const verbId = (statement.verb as { id?: string } | undefined)?.id ?? "";
  const isCompleted = verbId.includes("completed");
  const result = statement.result as {
    score?: { raw?: number; max?: number };
    completion?: boolean;
    success?: boolean;
  } | undefined;

  if (isCompleted && result) {
    const score = Number(result.score?.raw ?? 0);
    const maxScore = Number(result.score?.max ?? 0);
    try {
      await upsertAttempt({
        course_id: payload.course_id,
        score: Number.isNaN(score) ? 0 : score,
        max_score: Number.isNaN(maxScore) ? 0 : maxScore,
        completed: Boolean(result.completion ?? true),
        success: result.success ?? null,
        opened_at: null,
        finished_at: new Date().toISOString(),
        raw_xapi: statement,
        email: payload.email,
        sub: payload.sub,
      });
    } catch (e) {
      console.error(e);
      return jsonResponse({ error: "Save failed" }, 500);
    }
  }

  return jsonResponse({ ok: true });
});