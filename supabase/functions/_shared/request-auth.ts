import type { User } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { userFromRequest } from "./supabase.ts";
import {
  isLearnerSessionTokenShape,
  verifyLearnerSessionToken,
  type LearnerTokenPayload,
} from "./learner-token.ts";

export type RequestActor =
  | { kind: "admin"; user: User; email: string }
  | { kind: "learner"; email: string; payload: LearnerTokenPayload };

export async function resolveActor(
  req: Request,
): Promise<RequestActor | null> {
  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;

  if (isLearnerSessionTokenShape(token)) {
    const learner = await verifyLearnerSessionToken(token);
    if (learner) {
      return { kind: "learner", email: learner.email, payload: learner };
    }
    return null;
  }

  const user = await userFromRequest(req);
  if (user?.email) {
    return { kind: "admin", user, email: user.email.toLowerCase() };
  }
  return null;
}