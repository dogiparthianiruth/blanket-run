/* common.js – shared, presentation-only helpers for role dashboards.
   IMPORTANT: UI.guard is a navigation convenience, NOT an authorization boundary.
   The backend independently verifies the Cognito token, role and record ownership. */
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
  const label = (value) => String(value ?? "—").replace(/_/g, " ").replace(/^./, (char) => char.toUpperCase());
  const date = (value) => {
    if (!value) return "—";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString();
  };
  const badge = (status) => '<span class="badge ' + esc(status) + '">' + esc(label(status)) + '</span>';

  function alert(targetId, type, message) {
    const target = typeof targetId === "string" ? $(targetId) : targetId;
    if (!target) return;
    const node = document.createElement("p");
    node.className = "alert " + (type === "success" ? "success" : "error");
    node.textContent = message;
    target.replaceChildren(node);
    if (type === "success") window.setTimeout(() => node.remove(), 5000);
  }

  function empty(message) {
    return '<div class="empty">' + esc(message) + '</div>';
  }

  function guard(requiredRole) {
    const user = window.Api?.session?.user?.();
    const hasToken = Boolean(window.Api?.session?.token?.());
    if (!hasToken || !user || user.role !== requiredRole) {
      window.location.replace("index.html#login");
      return false;
    }
    return true;
  }

  function onApiError(error, targetId = "alerts") {
    alert(targetId, "error", error?.message || "Something went wrong. Please try again.");
    if (error?.status === 401) {
      window.setTimeout(() => window.location.replace("index.html#login"), 1200);
    }
  }

  window.UI = { $, esc, label, date, badge, alert, empty, guard, onApiError };
})();
