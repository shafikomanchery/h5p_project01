document.addEventListener("DOMContentLoaded", () => {
  if (window.LearningGate?.ensureSessionOrRedirect) {
    window.LearningGate.ensureSessionOrRedirect();
  }
});