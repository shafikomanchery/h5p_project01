(function () {
  const CACHE_KEY = "learning_assignments_cache";

  function bookIcon() {
    return `<svg class="book-picture" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><use href="#book-icon"/></svg>`;
  }

  function readCache() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const list = JSON.parse(raw);
      return Array.isArray(list) ? list : null;
    } catch {
      return null;
    }
  }

  function renderList(container, assignments) {
    if (!assignments?.length) {
      container.innerHTML =
        `<li><p class="topic-description">No courses are assigned yet. Ask your teacher to assign you from the same email you entered on the home page.</p></li>`;
      return;
    }

    container.innerHTML = assignments.map((a) => {
      const path = a.path || `./${a.slug}.html`;
      const status = a.completed ? "Completed" : (a.status || "assigned");
      return `<li>
          <a class="topic-link" href="${path}">
            ${bookIcon()}
            <div>
              <h3 class="topic-title">${a.title}</h3>
              <p class="topic-description">${status}${
        a.score != null && a.max_score != null
          ? ` — ${a.score}/${a.max_score}`
          : ""
      }</p>
            </div>
            <span class="arrow" aria-hidden="true">&rarr;</span>
          </a>
        </li>`;
    }).join("");
  }

  async function renderAssignedTopics() {
    const container = document.getElementById("assigned-topic-list");
    if (!container) return;

    const gate = sessionStorage.getItem("learning_gate_mode");
    const admin = await window.LearningAuth.isAdminSession();

    if (gate === "none" || gate === "admin_pending") {
      container.innerHTML = "";
      return;
    }

    if (admin && gate === "admin") {
      container.innerHTML =
        `<li><p class="topic-description">Signed in as admin — open Reports or Assign, or browse all lessons below.</p></li>`;
      return;
    }

    const cached = readCache();
    if (cached?.length) {
      renderList(container, cached);
    }

    if (!window.LearningAuth.getLearnerToken()) {
      if (!cached?.length) {
        container.innerHTML =
          `<li><p class="topic-description">Enter your email on the <a href="./index.html">home page</a> first.</p></li>`;
      }
      return;
    }

    try {
      const { assignments } = await window.LearningApi.fetchMyAssignments();
      if (assignments?.length) {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(assignments));
      }
      renderList(container, assignments);
    } catch (e) {
      console.error(e);
      if (!cached?.length) {
        container.innerHTML =
          `<li><p class="topic-description">Could not load your assigned courses. Try the <a href="./index.html">home page</a> again.</p></li>`;
      }
    }
  }

  document.addEventListener("learning-gate-ready", () => {
    renderAssignedTopics();
  });

  if (
    sessionStorage.getItem("learning_gate_mode") === "learner" &&
    document.getElementById("assigned-topic-list")
  ) {
    renderAssignedTopics();
  }
})();