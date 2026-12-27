import { jsonResponse, optionsResponse } from "../_shared/cors.ts";
import { getProfile, learnerHasAssignment } from "../_shared/authz.ts";
import { emailAssignedToCourse } from "../_shared/assignments.ts";
import { serviceClient } from "../_shared/supabase.ts";
import { resolveActor } from "../_shared/request-auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return optionsResponse();
  if (req.method !== "GET") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const actor = await resolveActor(req);
  if (!actor) {
    return jsonResponse({ allowed: false, reason: "unauthenticated" }, 401);
  }

  const slug = new URL(req.url).searchParams.get("course_slug")?.trim();
  if (!slug) {
    return jsonResponse({ error: "course_slug required" }, 400);
  }

  const supabase = serviceClient();
  const { data: course } = await supabase
    .from("courses")
    .select("id, slug, title")
    .eq("slug", slug)
    .maybeSingle();

  if (!course) {
    return jsonResponse({ error: "Course not found" }, 404);
  }

  if (actor.kind === "admin") {
    const profile = await getProfile(actor.user.id);
    if (!profile) {
      return jsonResponse({ allowed: false, reason: "no_profile" }, 403);
    }
    if (profile.role === "reporter" || profile.role === "admin") {
      return jsonResponse({
        allowed: true,
        course,
        role: profile.role,
        staff_preview: true,
      });
    }
  }

  const requireAssignment = Deno.env.get("REQUIRE_ASSIGNMENT") !== "false";
  if (!requireAssignment) {
    return jsonResponse({ allowed: true, course, role: "learner" });
  }

  const email = actor.email;
  let allowed = await emailAssignedToCourse(email, course.id);

  if (!allowed && actor.kind === "admin") {
    allowed = await learnerHasAssignment(actor.user.id, email, course.id);
  }

  return jsonResponse({
    allowed,
    course,
    role: actor.kind === "admin" ? "admin" : "learner",
    reason: allowed ? null : "not_assigned",
  }, allowed ? 200 : 403);
});