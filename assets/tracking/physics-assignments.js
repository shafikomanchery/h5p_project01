(function () {
  function bookIcon() {
    return `<svg class="book-picture" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><use href="#book-icon"/></svg>`;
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

    if (admin) {
      container.innerHTML =
        `<li><p class="topic-description">Signed in as admin — open Reports or Assign, or browse all lessons below.</p></li>`;
      return;
    }

    try {
      const { assignments } = await window.LearningApi.fetchMyAssignments();
      if (!assignments?.length) {
        container.innerHTML = "";
        return;
      }

      container.innerHTML = assignments.map((a) => {
        const path = a.path || `./${a.slug}.html`;
        const status = a.completed ? "Completed" : a.status;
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
    } catch (e) {
      console.error(e);
      container.innerHTML =
        `<li><p class="topic-description">Could not load your assigned courses.</p></li>`;
    }
  }

  document.addEventListener("learning-gate-ready", () => {
    renderAssignedTopics();
  });
})();