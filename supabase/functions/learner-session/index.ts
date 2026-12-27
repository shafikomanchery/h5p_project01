import { jsonResponse, optionsResponse } from "../_shared/cors.ts";
import { createLearnerSessionToken } from "../_shared/learner-token.ts";
import { assignmentsForEmail, normalizeEmail } from "../_shared/assignments.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return optionsResponse();
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  let body: { email?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400);
  }

  const email = normalizeEmail(body.email ?? "");
  if (!email.includes("@")) {
    return jsonResponse({ error: "Valid email required" }, 400);
  }

  const assignments = await assignmentsForEmail(email);
  if (assignments.length === 0) {
    return jsonResponse({ error: "No assignments for this email" }, 403);
  }

  const ttl = Number(Deno.env.get("LEARNER_SESSION_TTL_SECONDS") ?? 8 * 60 * 60);
  const token = await createLearnerSessionToken(email, ttl);

  return jsonResponse({
    token,
    email,
    expires_in: ttl,
  });
});