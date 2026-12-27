import { jsonResponse } from "../_shared/cors.ts";
import { serve } from "../_shared/serve.ts";

/** No-op user-state API for h5p-standalone (resume/progress lives in-page only). */
serve(async (req) => {
  if (req.method === "GET") {
    return jsonResponse({ success: true, data: false });
  }

  if (req.method === "POST") {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      body = null;
    }
    void body;
    return jsonResponse({ success: true });
  }

  return jsonResponse({ error: "Method not allowed" }, 405);
});