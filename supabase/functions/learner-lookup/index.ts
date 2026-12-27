import { jsonResponse, optionsResponse } from "../_shared/cors.ts";
import {
  assignmentsForEmail,
  isStaffEmail,
  normalizeEmail,
} from "../_shared/assignments.ts";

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

  const staff = await isStaffEmail(email);
  const assignments = await assignmentsForEmail(email);

  if (staff) {
    return jsonResponse({
      kind: "admin",
      email,
      assignments: assignments.length > 0 ? assignments : undefined,
    });
  }

  if (assignments.length > 0) {
    return jsonResponse({
      kind: "learner",
      email,
      assignments,
    });
  }

  return jsonResponse({ kind: "none", email });
});