(function () {
  async function authHeaders() {
    const token = await window.LearningAuth.getAccessToken();
    const config = window.LearningTrackingConfig;
    const headers = {
      apikey: config.supabaseAnonKey,
      "Content-Type": "application/json",
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  }

  function publicHeaders() {
    return {
      apikey: window.LearningTrackingConfig.supabaseAnonKey,
      "Content-Type": "application/json",
    };
  }

  async function lookupEmail(email) {
    const base = window.LearningAuth.functionsBaseUrl();
    const res = await fetch(`${base}/learner-lookup`, {
      method: "POST",
      headers: publicHeaders(),
      body: JSON.stringify({ email }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || "Lookup failed");
    return body;
  }

  async function createLearnerSession(email) {
    const base = window.LearningAuth.functionsBaseUrl();
    const res = await fetch(`${base}/learner-session`, {
      method: "POST",
      headers: publicHeaders(),
      body: JSON.stringify({ email }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || "Session failed");
    return body;
  }

  async function fetchMyAssignments() {
    const base = window.LearningAuth.functionsBaseUrl();
    const res = await fetch(`${base}/my-assignments`, {
      headers: await authHeaders(),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || "Could not load assignments");
    return body;
  }

  async function checkAccess(courseSlug) {
    const base = window.LearningAuth.functionsBaseUrl();
    const res = await fetch(
      `${base}/check-access?course_slug=${encodeURIComponent(courseSlug)}`,
      { headers: await authHeaders() },
    );
    const body = await res.json();
    return { ok: res.ok, status: res.status, body };
  }

  async function fetchFinishToken(courseSlug) {
    const base = window.LearningAuth.functionsBaseUrl();
    const res = await fetch(`${base}/finish-token`, {
      method: "POST",
      headers: await authHeaders(),
      body: JSON.stringify({ course_slug: courseSlug }),
    });
    const body = await res.json();
    if (!res.ok) {
      const err = new Error(body.error || "Failed to get finish token");
      err.status = res.status;
      err.body = body;
      throw err;
    }
    return body;
  }

  async function markAssignmentProgress(courseSlug) {
    const base = window.LearningAuth.functionsBaseUrl();
    await fetch(`${base}/assignment-progress`, {
      method: "POST",
      headers: await authHeaders(),
      body: JSON.stringify({ course_slug: courseSlug }),
    });
  }

  async function postAssignments(courseSlug, emails) {
    const base = window.LearningAuth.functionsBaseUrl();
    const res = await fetch(`${base}/assignments`, {
      method: "POST",
      headers: await authHeaders(),
      body: JSON.stringify({ course_slug: courseSlug, emails }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || "Assignment failed");
    return body;
  }

  async function fetchCourseReport(courseSlug) {
    const base = window.LearningAuth.functionsBaseUrl();
    const res = await fetch(
      `${base}/course-report?course_slug=${encodeURIComponent(courseSlug)}`,
      { headers: await authHeaders() },
    );
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || "Report failed");
    return body;
  }

  async function listCourses() {
    const { data, error } = await window.LearningAuth.getClient()
      .from("courses")
      .select("slug, title, path")
      .order("title");
    if (error) throw error;
    return data;
  }

  window.LearningApi = {
    lookupEmail,
    createLearnerSession,
    fetchMyAssignments,
    checkAccess,
    fetchFinishToken,
    markAssignmentProgress,
    postAssignments,
    fetchCourseReport,
    listCourses,
  };
})();