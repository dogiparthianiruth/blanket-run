
/*
 * api.js — the only module that talks to the backend.
 *
 * Supports:
 *   - Email/password authentication
 *   - Google authentication
 *   - Existing donation, shelter request and volunteer task APIs
 *
 * The token and user object are stored in sessionStorage.
 */
(function () {
  "use strict";

  const TOKEN_KEY = "br_token";
  const USER_KEY = "br_user";

  /* Configuration */
  function base() {
    const cfg = window.BLANKET_CONFIG || {};
    if (!cfg.API_BASE) {
      throw new ApiError("API_BASE is not set in config.js.", 0);
    }
    return cfg.API_BASE.replace(/\/$/, "");
  }

  /* Error type */
  class ApiError extends Error {
    constructor(message, status, code) {
      super(message);
      this.status = status || 0;
      this.code = code || "UNKNOWN";
    }
  }

  /* Session helpers */
  const session = {
    token() {
      return sessionStorage.getItem(TOKEN_KEY);
    },

    user() {
      try {
        return JSON.parse(sessionStorage.getItem(USER_KEY));
      } catch {
        return null;
      }
    },

    save(token, user) {
      sessionStorage.setItem(TOKEN_KEY, token);
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    },

    clear() {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
    },
  };

  /* Core fetch wrapper */
  async function request(method, path, body, requireAuth = true) {
    const headers = {
      "Content-Type": "application/json",
    };

    if (requireAuth) {
      const token = session.token();

      if (!token) {
        session.clear();
        throw new ApiError(
          "Please log in to continue.",
          401,
          "UNAUTHENTICATED"
        );
      }

      headers["Authorization"] = "Bearer " + token;
    }

    let response;

    try {
      response = await fetch(base() + path, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (networkErr) {
      if (networkErr instanceof ApiError) throw networkErr;

      throw new ApiError(
        "Cannot reach the server. Please check your connection.",
        0,
        "NETWORK_ERROR"
      );
    }

    let data = {};

    try {
      data = await response.json();
    } catch {
      // Response may have an empty or non-JSON body.
    }

    if (response.status === 401) {
      session.clear();
    }

    if (!response.ok) {
      throw new ApiError(
        data.message || `Request failed (${response.status}).`,
        response.status,
        data.code || "API_ERROR"
      );
    }

    return data;
  }

  /* Public API */
  window.Api = {
    ApiError,
    session,

    /* Email/password authentication */
    register(payload) {
      return request("POST", "/auth/register", payload, false);
    },

    async login(email, password) {
      const data = await request(
        "POST",
        "/auth/login",
        { email, password },
        false
      );

      session.save(data.idToken, data.user);
      return data.user;
    },

    /* Google authentication */
    async googleLogin(credential, role, extraDetails = {}) {
      const data = await request(
        "POST",
        "/auth/google",
        {
          credential: credential,
          idToken: credential,
          role: role || null,
          ...extraDetails,
        },
        false
      );

      // New Google users may need to select their account role first.
      if (data.needsRegistration) {
        return data;
      }

      if (!data.idToken || !data.user) {
        throw new ApiError(
          "Google sign-in succeeded, but the server returned an incomplete login response.",
          500,
          "INVALID_AUTH_RESPONSE"
        );
      }

      session.save(data.idToken, data.user);
      return data;
    },

    logout() {
      session.clear();
    },

    me() {
      return request("GET", "/me");
    },

    /* Public stats */
    stats() {
      return request("GET", "/stats", undefined, false);
    },

    /* Donations */
    donations: {
      list() {
        return request("GET", "/donations");
      },

      create(payload) {
        return request("POST", "/donations", payload);
      },

      get(id) {
        return request(
          "GET",
          "/donations/" + encodeURIComponent(id)
        );
      },

      setStatus(id, status) {
        return request(
          "PATCH",
          "/donations/" + encodeURIComponent(id) + "/status",
          { status }
        );
      },
    },

    /* Shelter requests */
    requests: {
      list() {
        return request("GET", "/requests");
      },

      create(payload) {
        return request("POST", "/requests", payload);
      },

      get(id) {
        return request(
          "GET",
          "/requests/" + encodeURIComponent(id)
        );
      },

      setStatus(id, status) {
        return request(
          "PATCH",
          "/requests/" + encodeURIComponent(id) + "/status",
          { status }
        );
      },
    },

    /* Volunteer tasks */
    tasks: {
      available() {
        return request("GET", "/tasks/available");
      },

      mine() {
        return request("GET", "/tasks/mine");
      },

      claim(id) {
        return request(
          "POST",
          "/tasks/" + encodeURIComponent(id) + "/claim"
        );
      },

      setStatus(id, status) {
        return request(
          "PATCH",
          "/tasks/" + encodeURIComponent(id) + "/status",
          { status }
        );
      },
    },
  };
})();
