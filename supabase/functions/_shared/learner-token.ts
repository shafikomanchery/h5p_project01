const encoder = new TextEncoder();

function sessionSecret(): string {
  const s = Deno.env.get("LEARNER_SESSION_SECRET") ??
    Deno.env.get("FINISH_TOKEN_SECRET");
  if (!s || s.length < 16) {
    throw new Error("LEARNER_SESSION_SECRET or FINISH_TOKEN_SECRET required");
  }
  return s;
}

async function hmacSign(message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(sessionSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(message),
  );
  return btoa(String.fromCharCode(...new Uint8Array(sig)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export type LearnerTokenPayload = {
  typ: "learner";
  email: string;
  exp: number;
};

export async function createLearnerSessionToken(
  email: string,
  ttlSeconds = 8 * 60 * 60,
): Promise<string> {
  const body: LearnerTokenPayload = {
    typ: "learner",
    email: email.toLowerCase().trim(),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const json = JSON.stringify(body);
  const data = btoa(json).replace(/\+/g, "-").replace(/\//g, "_")
    .replace(/=+$/, "");
  const sig = await hmacSign(data);
  return `${data}.${sig}`;
}

/** Learner tokens are `{base64url(json)}.{hmac}` — not a 3-part JWT (but payload often starts with `eyJ`). */
export function isLearnerSessionTokenShape(token: string): boolean {
  return token.split(".").length === 2;
}

export async function verifyLearnerSessionToken(
  token: string,
): Promise<LearnerTokenPayload | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = await hmacSign(data);
  if (sig !== expected) return null;
  try {
    const padded = data.replace(/-/g, "+").replace(/_/g, "/");
    const pad = padded.length % 4 === 0
      ? padded
      : padded + "=".repeat(4 - (padded.length % 4));
    const json = atob(pad);
    const payload = JSON.parse(json) as LearnerTokenPayload;
    if (payload.typ !== "learner") return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (!payload.email?.includes("@")) return null;
    return payload;
  } catch {
    return null;
  }
}

export function learnerTokenFromAuthHeader(
  req: Request,
): Promise<LearnerTokenPayload | null> {
  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return Promise.resolve(null);
  const token = auth.slice(7).trim();
  if (!isLearnerSessionTokenShape(token)) return Promise.resolve(null);
  return verifyLearnerSessionToken(token);
}