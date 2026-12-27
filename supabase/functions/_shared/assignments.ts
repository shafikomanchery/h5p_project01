import { serviceClient } from "./supabase.ts";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function isStaffEmail(email: string): Promise<boolean> {
  const supabase = serviceClient();
  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("email", normalizeEmail(email))
    .maybeSingle();
  return data?.role === "admin" || data?.role === "reporter";
}

export async function assignmentsForEmail(email: string) {
  const supabase = serviceClient();
  const normalized = normalizeEmail(email);
  const { data: rows, error } = await supabase
    .from("course_assignments")
    .select("id, status, assigned_at, due_at, course_id")
    .eq("email", normalized)
    .order("assigned_at", { ascending: true });

  if (error) throw error;
  if (!rows?.length) return [];

  const courseIds = [...new Set(rows.map((r) => r.course_id))];
  const { data: courses, error: courseErr } = await supabase
    .from("courses")
    .select("id, slug, title, path")
    .in("id", courseIds);

  if (courseErr) throw courseErr;
  const courseById = new Map((courses ?? []).map((c) => [c.id, c]));

  return rows.map((row) => {
    const course = courseById.get(row.course_id);
    return {
      assignment_id: row.id,
      status: row.status,
      assigned_at: row.assigned_at,
      due_at: row.due_at,
      slug: course?.slug ?? "",
      title: course?.title ?? "",
      path: course?.path ?? "",
    };
  }).filter((r) => r.slug);
}

export async function emailAssignedToCourse(
  email: string,
  courseId: string,
): Promise<boolean> {
  const supabase = serviceClient();
  const { data, error } = await supabase
    .from("course_assignments")
    .select("id")
    .eq("course_id", courseId)
    .eq("email", normalizeEmail(email))
    .limit(1);
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}