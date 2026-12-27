(function () {
  const scriptEl =
    document.currentScript ||
    document.querySelector("script[data-course-slug]");
  const courseSlug = scriptEl?.dataset?.courseSlug;

  const statusEl = () => document.getElementById("player-status");
  const containerEl = () => document.getElementById("h5p-container");

  function injectPlayerCss() {
    if (document.getElementById("h5p-player-css")) return;
    const link = document.createElement("link");
    link.id = "h5p-player-css";
    link.rel = "stylesheet";
    link.href = new URL(
      "./h5p-player.css",
      document.querySelector('script[src*="h5p-bridge.js"]')?.src ||
        `${location.origin}${location.pathname}`,
    ).href;
    document.head.appendChild(link);
  }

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
    const v = window.LearningTrackingConfig?.h5pVersion || "3.8.2";
    return `https://cdn.jsdelivr.net/npm/h5p-standalone@${v}/dist/${file}`;
  }

  async function waitForH5PStandalone() {
    for (let i = 0; i < 80; i++) {
      if (window.H5PStandalone?.H5P) return;
      await new Promise((r) => window.setTimeout(r, 50));
    }
    throw new Error("H5P standalone library did not load.");
  }

  function resetH5pGlobals() {
    const container = containerEl();
    if (container) container.replaceChildren();
    try {
      delete window.H5PIntegration;
    } catch {
      window.H5PIntegration = undefined;
    }
    if (window.H5P) {
      window.H5P.instances = [];
      window.H5P.preventInit = true;
    }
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

  function postSetFinished(setFinishedUrl, payload) {
    const body = new URLSearchParams();
    Object.entries(payload).forEach(([key, value]) => {
      body.set(key, String(value));
    });
    return fetch(setFinishedUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
  }

  function scoresFromXapiEvent(event) {
    let score = null;
    let maxScore = null;
    if (typeof event.getScore === "function") score = event.getScore();
    if (typeof event.getMaxScore === "function") maxScore = event.getMaxScore();
    const statement = event?.data?.statement;
    const raw = statement?.result?.score?.raw;
    const max = statement?.result?.score?.max;
    if (score == null && raw != null) score = Number(raw);
    if (maxScore == null && max != null) maxScore = Number(max);
    if (Number.isNaN(score)) score = null;
    if (Number.isNaN(maxScore)) maxScore = null;
    return { score, maxScore };
  }

  function h5pRuntime() {
    const iframe = document.querySelector("#h5p-container iframe.h5p-iframe");
    const framed = iframe?.contentWindow?.H5P;
    return framed || window.H5P;
  }

  function bindTracking(finishMeta, slug) {
    let progressMarked = false;
    let finishedPosted = false;
    let attempts = 0;

    const attach = () => {
      if (attempts++ > 120) return;
      const dispatcher = h5pRuntime()?.externalDispatcher;
      if (!dispatcher) {
        window.setTimeout(attach, 100);
        return;
      }

      dispatcher.on("xAPI", (event) => {
        const verb = event.getVerb?.() || "";
        const verbId = event?.data?.statement?.verb?.id || "";
        const isCompleted =
          verb === "completed" || verbId.endsWith("/completed");

        if (!progressMarked && !isCompleted) {
          progressMarked = true;
          window.LearningApi.markAssignmentProgress(slug);
        }

        if (isCompleted && !finishedPosted && finishMeta?.setFinishedUrl) {
          finishedPosted = true;
          const { score, maxScore } = scoresFromXapiEvent(event);
          if (score != null && maxScore != null) {
            const contentId =
              event?.data?.statement?.object?.definition?.extensions?.[
                "http://h5p.org/x-api/h5p-local-content-id"
              ] ?? 0;
            const now = Math.floor(Date.now() / 1000);
            postSetFinished(finishMeta.setFinishedUrl, {
              contentId,
              score,
              maxScore,
              opened: now,
              finished: now,
            }).catch((err) => console.warn("setFinished failed", err));
          }

          if (finishMeta.token) {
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
        }
      });
    };

    attach();
  }

  async function mountPlayer(course) {
    const container = containerEl();
    if (!container) throw new Error("Missing #h5p-container");

    resetH5pGlobals();
    injectPlayerCss();

    // Same options as pre-tracking lesson pages (default iframe embed).
    await new window.H5PStandalone.H5P(container, {
      h5pJsonPath: course.h5pJsonPath,
      frameJs: h5pCdn("frame.bundle.js"),
      frameCss: h5pCdn("styles/h5p.css"),
    });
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
      setStatus("Enter your email on the home page to continue.");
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

    let finishMeta = null;
    try {
      setStatus("Preparing lesson…");
      finishMeta = await window.LearningApi.fetchFinishToken(courseSlug);
    } catch (e) {
      console.warn("Finish token unavailable, loading player without scores.", e);
    }

    try {
      await waitForH5PStandalone();
      setStatus("Loading lesson…");
      await mountPlayer(course);
      hideStatus();
      if (finishMeta) bindTracking(finishMeta, courseSlug);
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