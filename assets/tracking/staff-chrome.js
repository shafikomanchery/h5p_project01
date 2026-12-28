(function () {
  const STAFF_PAGES = {
    "staff.html": "home",
    "physics.html": "physics",
    "assign.html": "assign",
    "dashboard.html": "reports",
    "admin-login.html": "login",
  };

  function activeKey() {
    const base = window.location.pathname.split("/").pop() || "index.html";
    return STAFF_PAGES[base] || "";
  }

  function renderHeader() {
    const mount = document.getElementById("staff-chrome-root");
    if (!mount) return;

    const here = activeKey();
    const link = (href, label, key) => {
      const cls = here === key ? ' class="is-active"' : "";
      return `<a href="${href}"${cls}>${label}</a>`;
    };

    mount.innerHTML = `
      <header class="site-header">
        <div class="container site-header__inner">
          <a class="brand" href="./index.html">
            <span class="brand__mark" aria-hidden="true">OCS</span>
            <span class="brand__text">
              <span class="brand__name">Online Cambridge School</span>
              <span class="brand__tag">Staff portal</span>
            </span>
          </a>
          <nav class="site-nav" aria-label="Staff">
            ${link("./index.html", "Public home", "")}
            ${link("./staff.html", "Staff home", "home")}
            ${link("./assign.html", "Assign", "assign")}
            ${link("./dashboard.html", "Reports", "reports")}
            ${link("./physics.html", "Physics hub", "physics")}
          </nav>
        </div>
      </header>`;
  }

  function renderSubjectStrip() {
    const mount = document.getElementById("subject-hub-strip");
    if (!mount || !window.LearningSubjects) return;

    const page = window.location.pathname.split("/").pop() || "";
    const items = Object.values(window.LearningSubjects)
      .map((s) => {
        const state = s.available
          ? ""
          : ' <span class="hub-pill hub-pill--soon">Soon</span>';
        const active =
          page && s.hubPath.replace("./", "") === page ? " is-active" : "";
        return `<a class="hub-chip${active}" href="${s.hubPath}">${s.title}${state}</a>`;
      })
      .join("");

    mount.innerHTML = `
      <nav class="subject-hub-strip" aria-label="Subject hubs">
        <span class="subject-hub-strip__label">Subject hubs</span>
        ${items}
      </nav>`;
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderHeader();
    renderSubjectStrip();
  });

  window.LearningStaffChrome = { renderHeader, renderSubjectStrip };
})();