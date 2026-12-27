import { jsonResponse, optionsResponse } from "../_shared/cors.ts";
import { verifyLearnerSessionToken } from "../_shared/learner-token.ts";
import { emailAssignedToCourse, normalizeEmail } from "../_shared/assignments.ts";
import { serviceClient } from "../_shared/supabase.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return optionsResponse();
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const learner = await verifyLearnerSessionToken(auth.slice(7));
  if (!learner) {
    return jsonResponse({ error: "Invalid learner session" }, 401);
  }

  let body: { course_slug?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400);
  }

  const slug = body.course_slug?.trim();
  if (!slug) {
    return jsonResponse({ error: "course_slug required" }, 400);
  }

  const supabase = serviceClient();
  const { data: course } = await supabase
    .from("courses")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (!course) {
    return jsonResponse({ error: "Course not found" }, 404);
  }

  const allowed = await emailAssignedToCourse(learner.email, course.id);
  if (!allowed) {
    return jsonResponse({ error: "Not assigned" }, 403);
  }

  await supabase
    .from("course_assignments")
    .update({ status: "in_progress" })
    .eq("course_id", course.id)
    .eq("email", normalizeEmail(learner.email))
    .eq("status", "assigned");

  return jsonResponse({ ok: true });
});