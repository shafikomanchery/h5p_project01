import { jsonResponse, optionsResponse } from "../_shared/cors.ts";
import { assignmentsForEmail } from "../_shared/assignments.ts";
import { verifyLearnerSessionToken } from "../_shared/learner-token.ts";
import { serviceClient } from "../_shared/supabase.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return optionsResponse();
  if (req.method !== "GET") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const token = auth.slice(7);
  const learner = await verifyLearnerSessionToken(token);
  if (!learner) {
    return jsonResponse({ error: "Invalid learner session" }, 401);
  }

  const assignments = await assignmentsForEmail(learner.email);
  const supabase = serviceClient();
  const courseIds = await supabase
    .from("courses")
    .select("id, slug")
    .in("slug", assignments.map((a) => a.slug));

  const slugToId = new Map(
    (courseIds.data ?? []).map((c) => [c.slug, c.id]),
  );

  const { data: attempts } = await supabase
    .from("course_attempts")
    .select("course_id, score, max_score, completed, finished_at")
    .eq("email", learner.email);

  const courseIdToAttempt = new Map(
    (attempts ?? []).map((a) => [a.course_id, a]),
  );

  const rows = assignments.map((a) => {
    const cid = slugToId.get(a.slug);
    const attempt = cid ? courseIdToAttempt.get(cid) : undefined;
    return {
      ...a,
      score: attempt?.score ?? null,
      max_score: attempt?.max_score ?? null,
      completed: attempt?.completed ?? false,
      finished_at: attempt?.finished_at ?? null,
    };
  });

  return jsonResponse({ email: learner.email, assignments: rows });
});