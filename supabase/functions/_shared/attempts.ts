import { serviceClient } from "./supabase.ts";
import { normalizeEmail } from "./assignments.ts";

type AttemptRow = {
  course_id: string;
  score: number;
  max_score: number;
  completed: boolean;
  success: boolean | null;
  opened_at: string | null;
  finished_at: string;
  raw_xapi?: Record<string, unknown>;
  email?: string;
  sub?: string;
};

export async function upsertAttempt(row: AttemptRow) {
  const supabase = serviceClient();
  const base = {
    course_id: row.course_id,
    score: row.score,
    max_score: row.max_score,
    completed: row.completed,
    success: row.success,
    opened_at: row.opened_at,
    finished_at: row.finished_at,
    updated_at: new Date().toISOString(),
    raw_xapi: row.raw_xapi ?? null,
  };

  if (row.email) {
    const email = normalizeEmail(row.email);
    const { data: existing } = await supabase
      .from("course_attempts")
      .select("id")
      .eq("course_id", row.course_id)
      .eq("email", email)
      .maybeSingle();

    if (existing?.id) {
      const { error } = await supabase
        .from("course_attempts")
        .update({ ...base, email, user_id: null })
        .eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("course_attempts").insert({
        ...base,
        email,
        user_id: null,
      });
      if (error) throw error;
    }

    await supabase
      .from("course_assignments")
      .update({ status: row.completed ? "completed" : "in_progress" })
      .eq("course_id", row.course_id)
      .eq("email", email);
    return;
  }

  if (row.sub) {
    const { data: existing } = await supabase
      .from("course_attempts")
      .select("id")
      .eq("course_id", row.course_id)
      .eq("user_id", row.sub)
      .maybeSingle();

    if (existing?.id) {
      const { error } = await supabase
        .from("course_attempts")
        .update({ ...base, user_id: row.sub })
        .eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("course_attempts").insert({
        ...base,
        user_id: row.sub,
      });
      if (error) throw error;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("email")
      .eq("id", row.sub)
      .maybeSingle();

    if (profile?.email) {
      await supabase
        .from("course_assignments")
        .update({ status: row.completed ? "completed" : "in_progress" })
        .eq("course_id", row.course_id)
        .or(`user_id.eq.${row.sub},email.eq.${profile.email}`);
    }
  }
}