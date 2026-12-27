import { corsHeaders, jsonResponse, optionsResponse } from "./cors.ts";

function mergeCors(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [key, value] of Object.entries(corsHeaders)) {
    headers.set(key, value);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

/** Ensures OPTIONS + CORS on every response; catches unhandled errors. */
export function serve(handler: (req: Request) => Promise<Response> | Response) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") {
      return optionsResponse();
    }
    try {
      const res = await handler(req);
      return mergeCors(res);
    } catch (err) {
      console.error(err);
      return jsonResponse({ error: "Internal server error" }, 500);
    }
  });
}