
/*
 * auth-ui.js — Blanket Run landing page authentication.
 *
 * Supports:
 *   - Email/password login
 *   - Email/password registration
 *   - Google sign-in using Google Identity Services
 *   - First-time Google account role selection
 *   - Shelter registration details
 *   - Existing account linking through verified Google email
 *   - Existing mobile navigation and live statistics
 */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  /* ================================================================
     MOBILE NAVIGATION
  ================================================================= */

  const toggle = $("navToggle");
  const navList = $("navList");

  if (toggle && navList) {
    toggle.addEventListener("click", function () {
      const open = navList.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });

    document.addEventListener("click", function (e) {
      if (!navList.contains(e.target) && e.target !== toggle) {
        navList.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ================================================================
     LIVE STATISTICS
  ================================================================= */

  async function loadStats() {
    try {
      const stats = await Api.stats();
      const n = (value) => Number(value || 0).toLocaleString();

      const values = {
        hStatDonations: n(stats.donations),
        hStatDelivered: n(stats.delivered),
        hStatShelters: n(stats.shelters),
        hStatVolunteers: n(stats.volunteers),

        iStatDonations: n(stats.donations),
        iStatDelivered: n(stats.delivered),
        iStatShelters: n(stats.shelters),
        iStatVolunteers: n(stats.volunteers)
      };

      Object.entries(values).forEach(function ([id, value]) {
        const element = $(id);
        if (element) element.textContent = value;
      });

    } catch (err) {
      const box = $("impactStats");

      if (box) {
        const message = err && err.code === "NETWORK_ERROR"
          ? "Start the local backend to see live numbers."
          : (err && err.message) || "Could not load statistics.";

        const paragraph = document.createElement("p");
        paragraph.className = "alert info";
        paragraph.style.gridColumn = "1/-1";
        paragraph.textContent = message;

        box.replaceChildren(paragraph);
      }
    }
  }

  loadStats();

  /* ================================================================
     AUTHENTICATION ELEMENTS
  ================================================================= */

  const modal = $("authModal");
  const form = $("authForm");
  const alertBox = $("authAlert");

  const googleSection = $("googleSignInSection");
  const googleButton = $("googleSignInButton");
  const googleRolePanel = $("googleRolePanel");
  const googleRole = $("googleRole");
  const googleShelterFields = $("googleShelterFields");
  const googleRoleError = $("googleRoleError");
  const googleCompleteButton = $("googleCompleteRegistration");

  let mode = "login";

  // Keep the Google credential temporarily while a new user selects a role.
  let pendingGoogleCredential = null;

  let googleInitialized = false;
  let googleButtonRendered = false;
  let googleLoadAttempts = 0;

  /* ================================================================
     GENERAL HELPERS
  ================================================================= */

  function showAlert(message, type) {
    if (!alertBox) return;

    const paragraph = document.createElement("p");
    paragraph.className = "alert " + (type || "error");
    paragraph.textContent = message;

    alertBox.replaceChildren(paragraph);
  }

  function clearAlert() {
    if (alertBox) alertBox.replaceChildren();
  }

  function redirectToDashboard(user) {
    const allowedRoles = ["donor", "shelter", "volunteer"];

    if (!user || !allowedRoles.includes(user.role)) {
      showAlert("Your account has an invalid role. Please contact support.");
      return;
    }

    location.href = user.role + ".html";
  }

  function resetGoogleRegistration() {
    pendingGoogleCredential = null;

    if (googleRolePanel) googleRolePanel.hidden = true;
    if (form) form.hidden = false;
    if (googleSection) googleSection.hidden = false;

    if (googleRole) googleRole.value = "donor";

    if ($("googleShelterName")) $("googleShelterName").value = "";
    if ($("googleShelterLocation")) $("googleShelterLocation").value = "";
    if ($("googleShelterPhone")) $("googleShelterPhone").value = "";

    if (googleRoleError) googleRoleError.textContent = "";
    updateGoogleShelterFields();
  }

  /* ================================================================
     LOGIN / REGISTER MODAL
  ================================================================= */

  function setMode(newMode) {
    mode = newMode;

    const isRegister = mode === "register";

    if ($("authTitle")) {
      $("authTitle").textContent = isRegister
        ? "Create account"
        : "Log in";
    }

    if ($("authSubtitle")) {
      $("authSubtitle").textContent = isRegister
        ? "Join Blanket Run to donate, request or deliver supplies."
        : "Welcome back to Blanket Run.";
    }

    if ($("authSubmit")) {
      $("authSubmit").textContent = isRegister
        ? "Create account"
        : "Log in";
    }

    if ($("authSwitch")) {
      $("authSwitch").textContent = isRegister
        ? "Log in instead"
        : "Create account instead";
    }

    if ($("password")) {
      $("password").autocomplete = isRegister
        ? "new-password"
        : "current-password";
    }

    if (form) {
      form.querySelectorAll("[data-reg]").forEach(function (element) {
        element.hidden = !isRegister;
      });
    }

    updateShelterFields();
    resetGoogleRegistration();
    clearErrors();
    clearAlert();

    if (googleRoleError) googleRoleError.textContent = "";
  }

  function updateShelterFields() {
    if (!form) return;

    const show = mode === "register" &&
      $("role") &&
      $("role").value === "shelter";

    form.querySelectorAll("[data-shelter]").forEach(function (element) {
      element.hidden = !show;
    });
  }

  function updateGoogleShelterFields() {
    if (!googleShelterFields || !googleRole) return;

    googleShelterFields.hidden = googleRole.value !== "shelter";
  }

  function openModal(newMode) {
    if (!modal) return;

    setMode(newMode);
    modal.hidden = false;

    const first = form
      ? form.querySelector("input:not([type=hidden])")
      : null;

    setTimeout(function () {
      if (first) first.focus();
    }, 60);

    renderGoogleButton();
  }

  function closeModal() {
    if (!modal) return;

    modal.hidden = true;
    resetGoogleRegistration();
    clearAlert();
  }

  document.querySelectorAll("[data-auth]").forEach(function (button) {
    button.addEventListener("click", function () {
      openModal(button.dataset.auth);
    });
  });

  if ($("authClose")) {
    $("authClose").addEventListener("click", closeModal);
  }

  if ($("authSwitch")) {
    $("authSwitch").addEventListener("click", function () {
      setMode(mode === "login" ? "register" : "login");
      renderGoogleButton();
    });
  }

  if ($("role")) {
    $("role").addEventListener("change", updateShelterFields);
  }

  if (googleRole) {
    googleRole.addEventListener("change", updateGoogleShelterFields);
  }

  if (modal) {
    modal.addEventListener("click", function (e) {
      if (e.target === modal) closeModal();
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && modal && !modal.hidden) {
      closeModal();
    }
  });

  if (location.hash === "#login") {
    openModal("login");
  }

  /* ================================================================
     GOOGLE IDENTITY SERVICES
  ================================================================= */

  function renderGoogleButton() {
    if (!modal || modal.hidden || !googleButton) return;

    if (googleButtonRendered) return;

    const cfg = window.BLANKET_CONFIG || {};
    const clientId = cfg.GOOGLE_CLIENT_ID;

    if (!clientId) {
      showAlert(
        "Google Sign-In is not configured. Please use email and password.",
        "info"
      );
      return;
    }

    if (
      !window.google ||
      !window.google.accounts ||
      !window.google.accounts.id
    ) {
      googleLoadAttempts++;

      if (googleLoadAttempts <= 30) {
        setTimeout(renderGoogleButton, 250);
      } else {
        showAlert(
          "Google Sign-In could not load. Please refresh the page or use email and password.",
          "info"
        );
      }

      return;
    }

    try {
      if (!googleInitialized) {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: handleGoogleCredential,
          auto_select: false,
          cancel_on_tap_outside: true
        });

        googleInitialized = true;
      }

      googleButton.replaceChildren();

      window.google.accounts.id.renderButton(
        googleButton,
        {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          width: 300,
          logo_alignment: "left"
        }
      );

      googleButtonRendered = true;

    } catch (err) {
      console.error("Google button error:", err);

      showAlert(
        "Could not initialize Google Sign-In. Please use email and password.",
        "error"
      );
    }
  }

  /* ================================================================
     GOOGLE SIGN-IN CALLBACK
  ================================================================= */

  async function handleGoogleCredential(response) {
    if (!response || !response.credential) {
      showAlert(
        "Google did not return a valid credential. Please try again."
      );
      return;
    }

    clearAlert();

    const credential = response.credential;

    if (googleButton) {
      googleButton.style.pointerEvents = "none";
      googleButton.style.opacity = "0.6";
    }

    try {
      // First check whether the Google account already exists.
      // A new user will receive needsRegistration from the backend.
      const result = await Api.googleLogin(credential, null);

      if (result.needsRegistration) {
        pendingGoogleCredential = credential;

        if (form) form.hidden = true;
        if (googleSection) googleSection.hidden = true;
        if (googleRolePanel) googleRolePanel.hidden = false;

        if ($("authTitle")) {
          $("authTitle").textContent = "Complete your registration";
        }

        if ($("authSubtitle")) {
          $("authSubtitle").textContent =
            "Choose your role to finish creating your Blanket Run account.";
        }

        if (googleRoleError) {
          googleRoleError.textContent = "";
        }

        updateGoogleShelterFields();

        return;
      }

      // Existing Google user or existing email/password account linked
      // through its verified Google email.
      if (result && result.user) {
        closeModal();
        redirectToDashboard(result.user);
        return;
      }

      throw new Error("The server returned an unexpected Google login response.");

    } catch (err) {
      console.error("Google sign-in failed:", err);

      showAlert(
        (err && err.message) ||
        "Google Sign-In failed. Please try again."
      );

    } finally {
      if (googleButton) {
        googleButton.style.pointerEvents = "";
        googleButton.style.opacity = "";
      }
    }
  }

  /* ================================================================
     FIRST-TIME GOOGLE REGISTRATION
  ================================================================= */

  if (googleCompleteButton) {
    googleCompleteButton.addEventListener("click", async function () {
      if (!pendingGoogleCredential) {
        if (googleRoleError) {
          googleRoleError.textContent =
            "Your Google session has expired. Please sign in again.";
        }
        return;
      }

      const role = googleRole ? googleRole.value : "";

      if (!["donor", "shelter", "volunteer"].includes(role)) {
        if (googleRoleError) {
          googleRoleError.textContent = "Please select a valid role.";
        }
        return;
      }

      const details = {};

      if (role === "shelter") {
        const shelterName = $("googleShelterName").value.trim();
        const shelterLocation = $("googleShelterLocation").value.trim();
        const phone = $("googleShelterPhone").value.trim();

        if (shelterName.length < 2) {
          if (googleRoleError) {
            googleRoleError.textContent =
              "Please enter your shelter name (at least 2 characters).";
          }
          $("googleShelterName").focus();
          return;
        }

        if (shelterLocation.length < 5) {
          if (googleRoleError) {
            googleRoleError.textContent =
              "Please enter the shelter address (at least 5 characters).";
          }
          $("googleShelterLocation").focus();
          return;
        }

        details.shelterName = shelterName;
        details.location = shelterLocation;
        details.phone = phone;
      }

      googleCompleteButton.disabled = true;
      googleCompleteButton.textContent = "Creating account…";

      if (googleRoleError) googleRoleError.textContent = "";

      try {
        const result = await Api.googleLogin(
          pendingGoogleCredential,
          role,
          details
        );

        if (result && result.needsRegistration) {
          throw new Error(
            "Please select a role to complete registration."
          );
        }

        if (!result || !result.user) {
          throw new Error(
            "The server did not return your account details."
          );
        }

        closeModal();
        redirectToDashboard(result.user);

      } catch (err) {
        console.error("Google registration failed:", err);

        if (googleRoleError) {
          googleRoleError.textContent =
            (err && err.message) ||
            "Registration failed. Please try again.";
        }

      } finally {
        googleCompleteButton.disabled = false;
        googleCompleteButton.textContent = "Complete registration";
      }
    });
  }

  /* ================================================================
     EMAIL/PASSWORD VALIDATION
  ================================================================= */

  function clearErrors() {
    if (!form) return;

    form.querySelectorAll("input, select").forEach(function (element) {
      element.removeAttribute("aria-invalid");
    });

    form.querySelectorAll(".err").forEach(function (element) {
      element.textContent = "";
    });
  }

  function markError(inputId, errorId, message) {
    const input = $(inputId);
    const error = $(errorId);

    if (input) input.setAttribute("aria-invalid", "true");
    if (error) error.textContent = message;
  }

  function validate() {
    clearErrors();

    let valid = true;

    function fail(inputId, errorId, message) {
      markError(inputId, errorId, message);
      valid = false;
    }

    if (mode === "register") {
      if ($("fullName").value.trim().length < 2) {
        fail(
          "fullName",
          "errFullName",
          "Enter your full name (at least 2 characters)."
        );
      }

      if ($("role").value === "shelter") {
        if ($("shelterName").value.trim().length < 2) {
          fail(
            "shelterName",
            "errShelterName",
            "Enter the shelter name."
          );
        }

        if ($("shelterLocation").value.trim().length < 5) {
          fail(
            "shelterLocation",
            "errShelterLocation",
            "Enter the shelter address (at least 5 characters)."
          );
        }
      }
    }

    if (!/^\S+@\S+\.\S+$/.test($("email").value.trim())) {
      fail(
        "email",
        "errEmail",
        "Enter a valid email address."
      );
    }

    if ($("password").value.length < 8) {
      fail(
        "password",
        "errPassword",
        "Password must be at least 8 characters."
      );
    }

    return valid;
  }

  /* ================================================================
     EMAIL/PASSWORD FORM SUBMISSION
  ================================================================= */

  if (form) {
    form.addEventListener("submit", async function (e) {
      e.preventDefault();

      if (!validate()) return;

      const button = $("authSubmit");
      const email = $("email").value.trim();
      const password = $("password").value;

      button.disabled = true;
      button.textContent = mode === "login"
        ? "Logging in…"
        : "Creating account…";

      clearAlert();

      try {
        if (mode === "register") {
          const role = $("role").value;

          const payload = {
            email: email,
            password: password,
            fullName: $("fullName").value.trim(),
            role: role
          };

          if (role === "shelter") {
            payload.shelterName = $("shelterName").value.trim();
            payload.location = $("shelterLocation").value.trim();
            payload.phone = $("shelterPhone").value.trim();
          }

          await Api.register(payload);

          setMode("login");
          showAlert(
            "Account created! You can now log in.",
            "success"
          );

          return;
        }

        // Normal email/password login.
        const user = await Api.login(email, password);

        closeModal();
        redirectToDashboard(user);

      } catch (err) {
        console.error("Authentication failed:", err);

        showAlert(
          (err && err.message) ||
          "Something went wrong. Please try again."
        );

      } finally {
        button.disabled = false;
        button.textContent = mode === "login"
          ? "Log in"
          : "Create account";
      }
    });
  }

  /* ================================================================
     GOOGLE SCRIPT LOAD HANDLING
  ================================================================= */

  window.addEventListener("load", function () {
    if (modal && !modal.hidden) {
      renderGoogleButton();
    }
  });

})();
