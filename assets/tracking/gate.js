(function () {
  const GATE_MODE_KEY = "learning_gate_mode";

  function ensureEmptyNotice(main) {
    let el = main.querySelector(".learning-empty-notice");
    if (!el) {
      el = document.createElement("p");
      el.className = "learning-empty-notice";
      el.textContent = "No courses are assigned to this email address.";
      main.prepend(el);
    }
    return el;
  }

  function updateAdminNav(show) {
    document.querySelectorAll("[data-admin-nav]").forEach((el) => {
      el.classList.toggle("admin-nav-hidden", !show);
    });
  }

  function showOverlay(initialEmail, options = {}) {
    return new Promise((resolve) => {
      const overlay = document.createElement("div");
      overlay.className = "learning-gate-overlay";
      overlay.innerHTML = `
        <div class="learning-gate-card" role="dialog" aria-labelledby="gate-title">
          <h2 id="gate-title">Learner sign-in</h2>
          <p>Use the <strong>school email</strong> your teacher assigned. You will then see your courses in the subject hub.</p>
          <label class="visually-hidden" for="gate-email">Email</label>
          <input id="gate-email" type="email" autocomplete="email" required value="${
        initialEmail ? String(initialEmail).replace(/"/g, "&quot;") : ""
      }">
          <div class="learning-gate-actions">
            <button type="button" id="gate-continue">Continue</button>
            <a class="learning-gate-btn secondary" href="./admin-login.html?redirect=staff.html">Staff login</a>
          </div>
          <p id="gate-error" class="learning-gate-error" hidden></p>
        </div>`;
      document.body.appendChild(overlay);

      const emailInput = overlay.querySelector("#gate-email");
      const err = overlay.querySelector("#gate-error");
      const btn = overlay.querySelector("#gate-continue");

      async function submit() {
        err.hidden = true;
        btn.disabled = true;
        const email = emailInput.value.trim().toLowerCase();
        if (!email.includes("@")) {
          err.textContent = "Enter a valid email.";
          err.hidden = false;
          btn.disabled = false;
          return;
        }

        try {
          const lookup = await window.LearningApi.lookupEmail(email);

          if (lookup.kind === "admin") {
            overlay.remove();
            document.body.classList.remove("learning-gate-locked");
            sessionStorage.setItem(GATE_MODE_KEY, "admin_pending");
            ensureEmptyNotice(document.querySelector("main"));
            document.body.classList.add("learning-gate-empty");
            const adminLink = document.createElement("p");
            adminLink.className = "learning-empty-notice";
            adminLink.innerHTML =
              `Staff account detected. <a href="./admin-login.html?redirect=staff.html&email=${
                encodeURIComponent(email)
              }">Sign in with password</a> to open the staff portal.`;
            const main = document.querySelector("main");
            if (main) {
              main.querySelectorAll(".learning-empty-notice").forEach((n) => n.remove());
              main.prepend(adminLink);
            }
            document.body.classList.add("learning-role-admin-pending");
            resolve({ kind: "admin", email });
            return;
          }

          if (lookup.kind === "none") {
            overlay.remove();
            sessionStorage.setItem(GATE_MODE_KEY, "none");
            document.body.classList.remove("learning-gate-locked");
            document.body.classList.add("learning-gate-empty", "learning-role-none");
            ensureEmptyNotice(document.querySelector("main"));
            resolve({ kind: "none", email });
            return;
          }

          const session = await window.LearningApi.createLearnerSession(email);
          window.LearningAuth.setLearnerSession(session.token, email);
          if (lookup.assignments?.length) {
            sessionStorage.setItem(
              "learning_assignments_cache",
              JSON.stringify(lookup.assignments),
            );
          }
          sessionStorage.setItem(GATE_MODE_KEY, "learner");
          overlay.remove();
          document.body.classList.remove("learning-gate-locked", "learning-gate-empty");
          document.body.classList.add("learning-role-learner");
          resolve({ kind: "learner", email, lookup });
        } catch (e) {
          err.textContent = e.message || "Something went wrong.";
          err.hidden = false;
          btn.disabled = false;
        }
      }

      btn.addEventListener("click", submit);
      emailInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") submit();
      });
    });
  }

  function dispatchReady(detail) {
    window.dispatchEvent(new CustomEvent("learning-gate-ready", { detail }));
  }

  /** Non-index pages: redirect home if no learner/admin session (no overlay). */
  async function ensureSessionOrRedirect() {
    const adminOk = await window.LearningAuth.isAdminSession();
    updateAdminNav(adminOk);

    if (adminOk) {
      document.body.classList.add("learning-role-admin");
      sessionStorage.setItem(GATE_MODE_KEY, "admin");
      dispatchReady({ kind: "admin" });
      return { kind: "admin" };
    }

    const learnerToken = window.LearningAuth.getLearnerToken();
    const learnerEmail = window.LearningAuth.getLearnerEmail();
    if (learnerToken && learnerEmail) {
      document.body.classList.add("learning-role-learner");
      sessionStorage.setItem(GATE_MODE_KEY, "learner");
      dispatchReady({ kind: "learner", email: learnerEmail });
      return { kind: "learner", email: learnerEmail };
    }

    const redirect = encodeURIComponent(
      window.location.pathname.replace(/^.*\//, "") +
        window.location.search,
    );
    window.location.href = `./index.html?redirect=${redirect}`;
    return null;
  }

  async function runGate() {
    document.body.classList.add("learning-gate-locked");

    const adminOk = await window.LearningAuth.isAdminSession();
    updateAdminNav(adminOk);

    if (adminOk) {
      document.body.classList.remove("learning-gate-locked", "learning-gate-empty");
      document.body.classList.add("learning-role-admin");
      sessionStorage.setItem(GATE_MODE_KEY, "admin");
      dispatchReady({ kind: "admin" });
      maybeRedirectAfterEntry();
      return { kind: "admin" };
    }

    const learnerToken = window.LearningAuth.getLearnerToken();
    const learnerEmail = window.LearningAuth.getLearnerEmail();
    if (learnerToken && learnerEmail) {
      document.body.classList.remove("learning-gate-locked", "learning-gate-empty");
      document.body.classList.add("learning-role-learner");
      sessionStorage.setItem(GATE_MODE_KEY, "learner");
      dispatchReady({ kind: "learner", email: learnerEmail });
      maybeRedirectAfterEntry();
      return { kind: "learner", email: learnerEmail };
    }

    const result = await showOverlay("");
    dispatchReady(result);
    if (result.kind === "learner") {
      maybeRedirectAfterEntry();
    }
    return result;
  }

  function maybeRedirectAfterEntry() {
    const mode = sessionStorage.getItem(GATE_MODE_KEY);
    const params = new URLSearchParams(window.location.search);
    let target = params.get("redirect");
    if (mode === "learner" && (!target || target.includes("index.html"))) {
      target = "physics.html";
    }
    if (!target || target.includes("index.html")) return;
    const safe = target.replace(/[<>"']/g, "");
    if (safe) window.location.href = `./${safe.replace(/^\.\//, "")}`;
  }

  window.LearningGate = { runGate, ensureSessionOrRedirect };
})();