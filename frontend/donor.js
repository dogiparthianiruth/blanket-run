/* donor.js – donor dashboard. Uses Api.me, Api.donations.list/create/setStatus.
   Functions: guard() role check + redirect; showAlert(); render*() draw UI from server data;
   validateForm() client-side checks (server re-validates); loadAll() fetches profile and donations;
   submit handler creates a donation, then reloads from the server (no optimistic fake success). */
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const label = (s) => String(s).replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
  const date = (iso) => (iso ? new Date(iso).toLocaleDateString() : "");

  function showAlert(type, msg) {
    const p = document.createElement("p");
    p.className = "alert " + type; p.textContent = msg;
    $("alerts").replaceChildren(p);
    if (type === "success") setTimeout(() => p.remove(), 5000);
  }

  function guard() {
    const u = Api.session.user();
    if (!Api.session.token() || !u || u.role !== "donor") {
      location.href = "index.html#login"; return false;
    }
    return true;
  }

  function renderStats(list) {
    const n = (s) => list.filter((d) => d.status === s).length;
    $("statTotal").textContent = list.length;
    $("statAvailable").textContent = n("available");
    $("statClaimed").textContent = n("claimed") + n("in_transit");
    $("statDelivered").textContent = n("delivered");
  }

  function renderHistory(list) {
    const wrap = $("historyWrap"), state = $("historyState");
    if (!list.length) {
      wrap.hidden = true;
      state.innerHTML = '<div class="empty">No donations yet. Add your first one above.</div>'; return;
    }
    state.innerHTML = ""; wrap.hidden = false;
    $("historyBody").innerHTML = list.map((d) => "<tr><td>" + esc(d.itemType) + "</td><td>" + esc(d.quantity) + "</td><td>" + esc(label(d.condition)) +
      "</td><td>" + esc(d.pickupLocation) + '</td><td><span class="badge ' + esc(d.status) + '">' + esc(label(d.status)) + "</span></td><td>" + esc(date(d.createdAt)) + "</td><td>" +
      (d.status === "available" ? '<button class="btn btn-sm btn-ghost" style="color:var(--bad)" data-cancel="' + esc(d.donationId) + '">Cancel</button>' : "") + "</td></tr>").join("");
  }

  function renderProfile(u) {
    $("profileCard").innerHTML = "<p><strong>" + esc(u.fullName) + "</strong></p><p>" + esc(u.email) + "</p><p>Role: Donor</p><p>Member since " + esc(date(u.createdAt)) + "</p>";
  }

  async function loadAll() {
    $("historyState").innerHTML = '<div class="spinner" role="status"></div>';
    try {
      const [me, res] = await Promise.all([Api.me(), Api.donations.list()]);
      const list = (res.items || []).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      renderProfile(me); renderStats(list); renderHistory(list);
    } catch (err) {
      $("historyState").innerHTML = ""; $("profileCard").textContent = "";
      showAlert("error", err.message);
      if (err.status === 401) setTimeout(() => (location.href = "index.html#login"), 1500);
    }
  }

  function validateForm() {
    let ok = true;
    const bad = (el, msg) => { el.setAttribute("aria-invalid", "true"); el.nextElementSibling.textContent = msg; ok = false; };
    ["itemType", "quantity", "condition", "pickupLocation"].forEach((id) => { const el = $(id); el.removeAttribute("aria-invalid"); el.nextElementSibling.textContent = ""; });
    if (!$("itemType").value) bad($("itemType"), "Choose an item type.");
    const q = Number($("quantity").value);
    if (!Number.isInteger(q) || q < 1 || q > 500) bad($("quantity"), "Enter a whole number from 1 to 500.");
    if (!$("condition").value) bad($("condition"), "Choose a condition.");
    if ($("pickupLocation").value.trim().length < 5) bad($("pickupLocation"), "Enter a full pickup address.");
    return ok;
  }

  $("donationForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    const btn = $("donationSubmit"); btn.disabled = true; btn.textContent = "Adding…";
    try {
      await Api.donations.create({
        itemType: $("itemType").value, quantity: Number($("quantity").value), condition: $("condition").value,
        pickupLocation: $("pickupLocation").value.trim(), description: $("description").value.trim()
      });
      e.target.reset();
      showAlert("success", "Donation added. Shelters and volunteers can now see it.");
      await loadAll();
    } catch (err) { showAlert("error", err.message); }
    finally { btn.disabled = false; btn.textContent = "Add donation"; }
  });

  $("historyBody").addEventListener("click", async (e) => {
    const id = e.target.dataset.cancel; if (!id) return;
    e.target.disabled = true;
    try { await Api.donations.setStatus(id, "cancelled"); showAlert("success", "Donation cancelled."); await loadAll(); }
    catch (err) { showAlert("error", err.message); e.target.disabled = false; }
  });

  $("logout").addEventListener("click", () => { Api.logout(); location.href = "index.html"; });

  if (guard()) loadAll();
})();
