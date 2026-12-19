/* auth-ui.js – landing page: nav toggle, login/register dialog, live impact stats. */
(function () {
  const $ = (id) => document.getElementById(id);
  const modal = $("authModal"), form = $("authForm");
  let mode = "login";

  $("navToggle").addEventListener("click", (e) => {
    const open = $("navList").classList.toggle("open");
    e.currentTarget.setAttribute("aria-expanded", open);
  });

  function setMode(m) {
    mode = m;
    $("authTitle").textContent = m === "login" ? "Log in" : "Create account";
    $("authSubmit").textContent = m === "login" ? "Log in" : "Create account";
    $("authSwitch").textContent = m === "login" ? "Create account instead" : "Log in instead";
    form.querySelectorAll("[data-reg]").forEach((el) => (el.hidden = m === "login"));
    $("password").autocomplete = m === "login" ? "current-password" : "new-password";
    $("authAlert").innerHTML = "";
    updateShelterFields();
  }
  function updateShelterFields() {
    const show = mode === "register" && $("role").value === "shelter";
    form.querySelectorAll("[data-shelter]").forEach((el) => (el.hidden = !show));
  }
  function open(m) { setMode(m); modal.hidden = false; $(m === "login" ? "email" : "fullName").focus(); }
  function close() { modal.hidden = true; }

  document.querySelectorAll("[data-auth]").forEach((b) => b.addEventListener("click", () => open(b.dataset.auth)));
  $("authClose").addEventListener("click", close);
  $("authSwitch").addEventListener("click", () => setMode(mode === "login" ? "register" : "login"));
  $("role").addEventListener("change", updateShelterFields);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) close(); });
  if (location.hash === "#login") open("login");

  function fail(input, msg) { input.setAttribute("aria-invalid", "true"); input.nextElementSibling.textContent = msg; return false; }
  function validate() {
    let ok = true;
    form.querySelectorAll("input").forEach((i) => { i.removeAttribute("aria-invalid"); if (i.nextElementSibling) i.nextElementSibling.textContent = ""; });
    if (mode === "register" && $("fullName").value.trim().length < 2) ok = fail($("fullName"), "Enter your full name.");
    if (mode === "register" && $("role").value === "shelter") {
      if ($("shelterName").value.trim().length < 2) ok = fail($("shelterName"), "Enter the shelter name.");
      if ($("shelterLocation").value.trim().length < 5) ok = fail($("shelterLocation"), "Enter the shelter location.");
    }
    if (!/^\S+@\S+\.\S+$/.test($("email").value.trim())) ok = fail($("email"), "Enter a valid email address.");
    if ($("password").value.length < 8) ok = fail($("password"), "Use at least 8 characters.");
    return ok;
  }
  const alertBox = (type, msg) => { $("authAlert").innerHTML = '<p class="alert ' + type + '"></p>'; $("authAlert").firstChild.textContent = msg; };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validate()) return;
    const btn = $("authSubmit"); btn.disabled = true;
    const email = $("email").value.trim(), password = $("password").value;
    try {
      if (mode === "register") {
        const role = $("role").value;
        const payload = { email, password, fullName: $("fullName").value.trim(), role };
        if (role === "shelter") {
          payload.shelterName = $("shelterName").value.trim();
          payload.location = $("shelterLocation").value.trim();
          payload.phone = $("shelterPhone").value.trim();
        }
        await Api.register(payload);
        setMode("login");
        alertBox("success", "Account created. You can log in now.");
        return;
      }
      const user = await Api.login(email, password);
      location.href = user.role + ".html";
    } catch (err) { alertBox("error", err.message); }
    finally { btn.disabled = false; }
  });

  (async function loadStats() {
    const box = $("impactStats");
    try {
      const s = await Api.stats();
      const items = [["Donations listed", s.donations], ["Deliveries completed", s.delivered], ["Shelters", s.shelters], ["Volunteers", s.volunteers]];
      box.innerHTML = items.map(([l, n]) => '<div class="card stat"><b>' + Number(n || 0).toLocaleString() + "</b>" + l + "</div>").join("");
    } catch (err) {
      box.innerHTML = '<p class="alert error"></p>'; box.firstChild.textContent = "Impact numbers are unavailable right now. " + err.message;
    }
  })();
})();
