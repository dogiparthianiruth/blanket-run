/* volunteer.js – claim available tasks and progress assigned deliveries. */
(function () {
  const { $, esc, label, date, badge, alert, empty, guard, onApiError } = window.UI;
  if (!guard("volunteer")) return;

  let available = [];
  let mine = [];

  function renderStats() {
    $("statAvailable").textContent = String(available.length);
    $("statActive").textContent = String(mine.filter((task) => task.status !== "delivered").length);
    $("statDelivered").textContent = String(mine.filter((task) => task.status === "delivered").length);
  }

  function renderProfile(user) {
    $("profileCard").innerHTML = [
      "<p><strong>" + esc(user.fullName || "Volunteer") + "</strong></p>",
      "<p>Email: " + esc(user.email || "—") + "</p>",
      "<p>Role: Volunteer</p>",
      "<p>Member since: " + esc(date(user.createdAt)) + "</p>"
    ].join("");
  }

  function renderAvailable() {
    const box = $("availableTasks");
    if (!available.length) {
      box.innerHTML = empty("There are no unclaimed delivery tasks right now. Check again soon.");
      return;
    }
    box.innerHTML = '<div class="grid">' + available.map((task) =>
      '<article class="card task-card"><h3>' + esc(task.itemType) + ' · ' + esc(task.quantity) + ' unit(s)</h3>' +
      '<p>Condition: ' + esc(label(task.condition)) + '</p>' +
      '<p>Urgency: ' + badge(task.urgency || "medium") + '</p>' +
      '<p>Pickup area: ' + esc(task.pickupLocation || "Area shared after claim") + '</p>' +
      '<p>Destination area: ' + esc(task.destination || "Destination shared after claim") + '</p>' +
      '<p class="muted">Exact addresses are revealed after claiming.</p>' +
      '<button class="btn btn-sm" data-claim-task="' + esc(task.taskId) + '">Claim delivery</button></article>'
    ).join("") + '</div>';
  }

  function nextAction(task) {
    if (task.status === "assigned") return ["picked_up", "Mark as picked up"];
    if (task.status === "picked_up") return ["in_transit", "Mark in transit"];
    if (task.status === "in_transit") return ["delivered", "Mark delivered"];
    return null;
  }

  function renderMine() {
    const box = $("myTasks");
    if (!mine.length) {
      box.innerHTML = empty("You have not claimed any deliveries yet. Tasks you claim will appear here.");
      return;
    }
    const ordered = mine.slice().sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    box.innerHTML = '<div class="grid">' + ordered.map((task) => {
      const action = nextAction(task);
      return '<article class="card task-card"><h3>' + esc(task.itemType) + ' · ' + esc(task.quantity) + ' unit(s)</h3>' +
        '<p>Status: ' + badge(task.status) + '</p>' +
        '<p>Pickup: ' + esc(task.pickupLocation) + '</p>' +
        '<p>Deliver to: ' + esc(task.destination) + '</p>' +
        '<p>Condition: ' + esc(label(task.condition)) + '</p>' +
        '<p>Shelter: ' + esc(task.shelterName || "Shelter") + '</p>' +
        '<p>Last updated: ' + esc(date(task.updatedAt)) + '</p>' +
        (action ? '<button class="btn btn-sm" data-update-task="' + esc(task.taskId) + '" data-next-status="' + esc(action[0]) + '">' + esc(action[1]) + '</button>' : '<p><strong>Delivery completed.</strong></p>') +
      '</article>';
    }).join("") + '</div>';
  }

  async function loadAll() {
    try {
      const [user, availableResult, mineResult] = await Promise.all([
        window.Api.me(), window.Api.tasks.available(), window.Api.tasks.mine()
      ]);
      available = availableResult.items || [];
      mine = mineResult.items || [];
      renderProfile(user);
      renderStats();
      renderAvailable();
      renderMine();
    } catch (error) {
      onApiError(error);
      $("availableTasks").innerHTML = empty("Unable to load available tasks.");
      $("myTasks").innerHTML = empty("Unable to load your deliveries.");
    }
  }

  $("availableTasks").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-claim-task]");
    if (!button) return;
    button.disabled = true;
    button.textContent = "Claiming…";
    try {
      await window.Api.tasks.claim(button.dataset.claimTask);
      alert("alerts", "success", "Task claimed. The full pickup and delivery addresses are now available in My deliveries.");
      await loadAll();
    } catch (error) {
      onApiError(error);
      if (error?.status === 409) await loadAll();
      else { button.disabled = false; button.textContent = "Claim delivery"; }
    }
  });

  $("myTasks").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-update-task]");
    if (!button) return;
    button.disabled = true;
    const original = button.textContent;
    button.textContent = "Updating…";
    try {
      await window.Api.tasks.setStatus(button.dataset.updateTask, button.dataset.nextStatus);
      alert("alerts", "success", "Delivery status updated.");
      await loadAll();
    } catch (error) {
      onApiError(error);
      await loadAll();
      button.disabled = false;
      button.textContent = original;
    }
  });

  $("logout").addEventListener("click", () => {
    window.Api.logout();
    window.location.replace("index.html");
  });

  loadAll();
})();
