import { jsonResponse, optionsResponse } from "../_shared/cors.ts";
import { serve } from "../_shared/serve.ts";
import {
  assignmentsForEmail,
  isStaffEmail,
  normalizeEmail,
} from "../_shared/assignments.ts";

serve(async (req) => {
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

  if (assignments.length > 0) {
    return jsonResponse({
      kind: "learner",
      email,
      assignments,
    });
  }

  const staff = await isStaffEmail(email);
  if (staff) {
    return jsonResponse({
      kind: "admin",
      email,
    });
  }

  return jsonResponse({ kind: "none", email });
});