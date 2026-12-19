/* shelter.js – shelter request creation, available supply view and request history. */
(function () {
  const { $, esc, label, date, badge, alert, empty, guard, onApiError } = window.UI;
  if (!guard("shelter")) return;

  let currentUser = null;
  let requests = [];
  let donations = [];

  function renderStats() {
    const open = requests.filter((request) => ["pending", "matched", "in_transit"].includes(request.status));
    const fulfilled = requests.filter((request) => request.status === "fulfilled");
    $("statRequests").textContent = String(requests.length);
    $("statPending").textContent = String(open.length);
    $("statFulfilled").textContent = String(fulfilled.length);
    $("statSupplies").textContent = donations.reduce((sum, donation) => sum + Number(donation.quantity || 0), 0).toLocaleString();
  }

  function renderProfile(user) {
    const name = user.shelterName || user.fullName || "Shelter";
    $("profileCard").innerHTML = [
      "<p><strong>" + esc(name) + "</strong></p>",
      "<p>Contact: " + esc(user.fullName || "—") + "</p>",
      "<p>Email: " + esc(user.email || "—") + "</p>",
      "<p>Location: " + esc(user.location || "Not provided") + "</p>",
      "<p>Phone: " + esc(user.phone || "Not provided") + "</p>",
      "<p>Role: Shelter</p>"
    ].join("");
    if (user.location && !$("location").value) $("location").value = user.location;
  }

  function renderDonations() {
    const box = $("availableDonations");
    if (!donations.length) {
      box.innerHTML = empty("No unmatched donations are available at the moment. Your request will be matched automatically when a suitable donation is listed.");
      return;
    }
    box.innerHTML = '<div class="tablewrap"><table><thead><tr><th>Item</th><th>Available quantity</th><th>Condition</th><th>Pickup area</th><th>Listed</th></tr></thead><tbody>' +
      donations.map((item) => '<tr><td>' + esc(item.itemType) + '</td><td>' + esc(item.quantity) + '</td><td>' + esc(label(item.condition)) + '</td><td>' + esc(item.pickupArea || "Area not shared") + '</td><td>' + esc(date(item.createdAt)) + '</td></tr>').join("") +
      '</tbody></table></div>';
  }

  function renderRequests() {
    const active = requests.filter((item) => !["fulfilled", "cancelled"].includes(item.status));
    const history = requests.filter((item) => ["fulfilled", "cancelled"].includes(item.status));
    if (!active.length) {
      $("activeRequests").innerHTML = empty("You have no active requests. Submit a request above to get started.");
    } else {
      $("activeRequests").innerHTML = '<div class="tablewrap"><table><thead><tr><th>Item</th><th>Requested</th><th>Still needed</th><th>Urgency</th><th>Status</th><th>Delivery</th><th>Created</th><th>Action</th></tr></thead><tbody>' +
        active.map((item) => '<tr><td>' + esc(item.itemType) + '</td><td>' + esc(item.quantity) + '</td><td>' + esc(item.quantityRemaining ?? item.quantity) + '</td><td>' + badge(item.urgency) + '</td><td>' + badge(item.status) + '</td><td>' + (item.deliveryStatus ? badge(item.deliveryStatus) : "—") + '</td><td>' + esc(date(item.createdAt)) + '</td><td>' +
          (item.status === "pending" ? '<button class="btn btn-sm btn-ghost" style="color:var(--bad)" data-cancel-request="' + esc(item.requestId) + '">Cancel</button>' : "—") + '</td></tr>').join("") +
        '</tbody></table></div>';
    }
    if (!history.length) {
      $("requestHistory").innerHTML = empty("Completed or cancelled requests will appear here.");
    } else {
      $("requestHistory").innerHTML = '<div class="tablewrap"><table><thead><tr><th>Item</th><th>Requested</th><th>Delivered</th><th>Status</th><th>Created</th></tr></thead><tbody>' +
        history.map((item) => '<tr><td>' + esc(item.itemType) + '</td><td>' + esc(item.quantity) + '</td><td>' + esc(item.quantityDelivered || 0) + '</td><td>' + badge(item.status) + '</td><td>' + esc(date(item.createdAt)) + '</td></tr>').join("") +
        '</tbody></table></div>';
    }
  }

  async function loadAll() {
    try {
      const [user, requestResult, donationResult] = await Promise.all([
        window.Api.me(), window.Api.requests.list(), window.Api.donations.list()
      ]);
      currentUser = user;
      requests = (requestResult.items || []).slice().sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      donations = (donationResult.items || []).slice().sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      renderProfile(currentUser);
      renderStats();
      renderDonations();
      renderRequests();
    } catch (error) {
      onApiError(error);
      $("activeRequests").innerHTML = empty("Unable to load requests.");
      $("availableDonations").innerHTML = empty("Unable to load available donations.");
    }
  }

  function validateRequest() {
    let valid = true;
    for (const id of ["itemType", "quantity", "location"]) {
      const field = $(id);
      field.removeAttribute("aria-invalid");
      const error = field.nextElementSibling;
      if (error?.classList.contains("err")) error.textContent = "";
    }
    const fail = (id, message) => {
      const field = $(id);
      field.setAttribute("aria-invalid", "true");
      field.nextElementSibling.textContent = message;
      valid = false;
    };
    if (!$("itemType").value) fail("itemType", "Choose an item type.");
    const amount = Number($("quantity").value);
    if (!Number.isInteger(amount) || amount < 1 || amount > 1000) fail("quantity", "Enter a whole number from 1 to 1000.");
    if ($("location").value.trim().length < 5) fail("location", "Enter the full shelter delivery address.");
    return valid;
  }

  $("requestForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!validateRequest()) return;
    const button = $("requestSubmit");
    button.disabled = true;
    button.textContent = "Submitting…";
    try {
      await window.Api.requests.create({
        itemType: $("itemType").value,
        quantity: Number($("quantity").value),
        urgency: $("urgency").value,
        location: $("location").value.trim()
      });
      event.currentTarget.reset();
      if (currentUser?.location) $("location").value = currentUser.location;
      alert("alerts", "success", "Request submitted. Blanket Run will match available donations automatically.");
      await loadAll();
    } catch (error) {
      onApiError(error);
    } finally {
      button.disabled = false;
      button.textContent = "Submit request";
    }
  });

  $("activeRequests").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-cancel-request]");
    if (!button) return;
    button.disabled = true;
    try {
      await window.Api.requests.setStatus(button.dataset.cancelRequest, "cancelled");
      alert("alerts", "success", "Request cancelled.");
      await loadAll();
    } catch (error) {
      onApiError(error);
      button.disabled = false;
    }
  });

  $("logout").addEventListener("click", () => {
    window.Api.logout();
    window.location.replace("index.html");
  });

  loadAll();
})();
