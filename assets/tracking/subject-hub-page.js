/** Renders a subject hub landing (available or coming soon). */
(function () {
  const cfg = window.LearningSubjectPage;
  if (!cfg?.subjectId || !window.LearningSubjects) return;

  const subject = window.LearningSubjects[cfg.subjectId];
  if (!subject) return;

  document.addEventListener("DOMContentLoaded", () => {
    document.title = `${subject.title} | Online Cambridge School`;

    const tag = document.querySelector("[data-subject-tag]");
    if (tag) tag.textContent = subject.tag;

    const title = document.querySelector("[data-subject-title]");
    if (title) title.textContent = subject.title;

    const blurb = document.querySelector("[data-subject-blurb]");
    if (blurb) blurb.textContent = subject.blurb;

    const soon = document.getElementById("subject-coming-soon");
    const live = document.getElementById("subject-live-content");
    if (subject.available) {
      if (soon) soon.hidden = true;
      if (live) live.hidden = false;
    } else {
      if (soon) soon.hidden = false;
      if (live) live.hidden = true;
    }

    document.querySelectorAll("[data-subject-nav]").forEach((el) => {
      if (el.dataset.subjectNav === subject.id) {
        el.classList.add("is-active");
      }
    });
  });
})();