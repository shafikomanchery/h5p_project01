(function () {
  const scriptEl = document.currentScript;
  const courseSlug = scriptEl?.dataset?.courseSlug;

  const statusEl = () => document.getElementById("player-status");
  const containerEl = () => document.getElementById("h5p-container");

  function setStatus(message) {
    const el = statusEl();
    if (el) {
      el.textContent = message;
      el.hidden = false;
    }
  }

  function hideStatus() {
    const el = statusEl();
    if (el) el.hidden = true;
  }

  function h5pCdn(file) {
    const v = window.LearningTrackingConfig?.h5pVersion || "3.8.0";
    return `https://cdn.jsdelivr.net/npm/h5p-standalone@${v}/dist/${file}`;
  }

  function learnerEmail() {
    return window.LearningAuth.getLearnerEmail();
  }

  async function resolveActorEmail() {
    const admin = await window.LearningAuth.isAdminSession();
    if (admin) {
      const profile = await window.LearningAuth.getProfile();
      return profile?.email ?? null;
    }
    return learnerEmail();
  }

  async function startPlayer() {
    if (!courseSlug) {
      console.error("h5p-bridge.js requires data-course-slug");
      return;
    }

    const course = window.LearningCourses?.[courseSlug];
    if (!course) {
      setStatus("Unknown course configuration.");
      return;
    }

    const mode = sessionStorage.getItem("learning_gate_mode");
    if (mode === "none" || mode === "admin_pending") {
      setStatus("You do not have access to this lesson.");
      return;
    }

    const mail = await resolveActorEmail();
    if (!mail) {
      setStatus("Enter your email on the previous page to continue.");
      return;
    }

    setStatus("Checking access…");
    try {
      const access = await window.LearningApi.checkAccess(courseSlug);
      if (!access.ok || !access.body.allowed) {
        const reason = access.body.reason;
        setStatus(
          reason === "not_assigned"
            ? "You are not assigned to this lesson. Contact your teacher."
            : reason === "unauthenticated"
              ? "Session expired. Go to the home page and enter your email again."
              : "You do not have access to this lesson.",
        );
        return;
      }
    } catch (e) {
      setStatus("Could not verify access. Try again later.");
      console.error(e);
      return;
    }

    let finishMeta;
    try {
      setStatus("Preparing lesson…");
      finishMeta = await window.LearningApi.fetchFinishToken(courseSlug);
    } catch (e) {
      setStatus(e.message || "Could not start tracked session.");
      console.error(e);
      return;
    }

    const container = containerEl();
    if (!container || !window.H5PStandalone?.H5P) {
      setStatus("Player failed to load.");
      return;
    }

    const displayName = mail.split("@")[0];
    const functionsBase = window.LearningAuth.functionsBaseUrl();
    // H5P calls getUserData when `user` is set; it requires contentUserDataUrl or it throws.
    const contentUserDataUrl =
      `${functionsBase}/content-user-data?contentId=:contentId&dataType=:dataType&subContentId=:subContentId`;

    try {
      await new window.H5PStandalone.H5P(container, {
        h5pJsonPath: course.h5pJsonPath,
        frameJs: h5pCdn("frame.bundle.js"),
        frameCss: h5pCdn("styles/h5p.css"),
        id: courseSlug,
        user: { name: displayName, mail },
        postUserStatistics: true,
        saveFreq: false,
        ajax: {
          setFinishedUrl: finishMeta.setFinishedUrl,
          contentUserDataUrl,
        },
      });

      hideStatus();
      let progressMarked = false;

      if (window.H5P?.externalDispatcher) {
        window.H5P.externalDispatcher.on("xAPI", (event) => {
          const verb = event.getVerb?.() || "";
          const verbId = event?.data?.statement?.verb?.id || "";
          const isCompleted =
            verb === "completed" ||
            verbId.endsWith("/completed");

          if (!progressMarked && !isCompleted) {
            progressMarked = true;
            window.LearningApi.markAssignmentProgress(courseSlug);
          }

          if (isCompleted && finishMeta.token) {
            const base = window.LearningAuth.functionsBaseUrl();
            fetch(
              `${base}/xapi-ingest?token=${encodeURIComponent(finishMeta.token)}`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  apikey: window.LearningTrackingConfig.supabaseAnonKey,
                },
                body: JSON.stringify(event.data?.statement ?? event.data),
              },
            ).catch((err) => console.warn("xAPI ingest failed", err));
          }
        });
      }
    } catch (error) {
      setStatus("The lesson could not load. Try refreshing the page.");
      console.error("H5P player failed to load:", error);
    }
  }

  async function boot() {
    if (!window.LearningGate?.ensureSessionOrRedirect) {
      await startPlayer();
      return;
    }
    const actor = await window.LearningGate.ensureSessionOrRedirect();
    if (!actor) return;
    await startPlayer();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();