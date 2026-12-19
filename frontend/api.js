/* api.js – the only module that talks to the backend (API Gateway + Lambda).
   Set your deployed API URL in config.js:  window.BLANKET_CONFIG = { API_BASE: "https://xxxx.execute-api.<region>.amazonaws.com/prod" };
   Expected endpoints (all JSON; protected ones need  Authorization: Bearer <Cognito ID token>):
   POST  /auth/register            {email,password,fullName,role}
   POST  /auth/login               {email,password} -> {idToken,user}
   GET   /me                       -> profile
   GET   /stats                    (public) -> {donations,delivered,shelters,volunteers}
   GET   /donations                (role-scoped: donor=own, shelter/volunteer=available)
   POST  /donations                donor only
   GET   /donations/{id}
   PATCH /donations/{id}/status    {status}
   GET   /requests   POST /requests   GET /requests/{id}   PATCH /requests/{id}/status
   GET   /tasks/available   POST /tasks/{id}/claim   GET /tasks/mine   PATCH /tasks/{id}/status
*/
(function () {
  const KEY = "br_token", UKEY = "br_user";
  const base = () => {
    const b = (window.BLANKET_CONFIG || {}).API_BASE;
    if (!b) throw new ApiError("API_BASE is not set in config.js", 0);
    return b.replace(/\/$/, "");
  };
  class ApiError extends Error { constructor(m, status) { super(m); this.status = status; } }

  const session = {
    token: () => sessionStorage.getItem(KEY),
    user: () => { try { return JSON.parse(sessionStorage.getItem(UKEY)); } catch { return null; } },
    save(t, u) { sessionStorage.setItem(KEY, t); sessionStorage.setItem(UKEY, JSON.stringify(u)); },
    clear() { sessionStorage.removeItem(KEY); sessionStorage.removeItem(UKEY); }
  };

  async function request(method, path, body, auth = true) {
    const headers = { "Content-Type": "application/json" };
    if (auth) {
      const t = session.token();
      if (!t) throw new ApiError("Please log in to continue.", 401);
      headers.Authorization = "Bearer " + t;
    }
    let res;
    try {
      res = await fetch(base() + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw new ApiError("Could not reach the server. Check your connection and try again.", 0);
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) session.clear();
    if (!res.ok) throw new ApiError(data.message || "Request failed (" + res.status + ").", res.status);
    return data;
  }

  window.Api = {
    ApiError, session,
    register: (p) => request("POST", "/auth/register", p, false),
    async login(email, password) {
      const d = await request("POST", "/auth/login", { email, password }, false);
      session.save(d.idToken, d.user); return d.user;
    },
    logout() { session.clear(); },
    me: () => request("GET", "/me"),
    stats: () => request("GET", "/stats", null, false),
    donations: {
      list: () => request("GET", "/donations"),
      create: (p) => request("POST", "/donations", p),
      get: (id) => request("GET", "/donations/" + encodeURIComponent(id)),
      setStatus: (id, status) => request("PATCH", "/donations/" + encodeURIComponent(id) + "/status", { status })
    },
    requests: {
      list: () => request("GET", "/requests"),
      create: (p) => request("POST", "/requests", p),
      get: (id) => request("GET", "/requests/" + encodeURIComponent(id)),
      setStatus: (id, status) => request("PATCH", "/requests/" + encodeURIComponent(id) + "/status", { status })
    },
    tasks: {
      available: () => request("GET", "/tasks/available"),
      mine: () => request("GET", "/tasks/mine"),
      claim: (id) => request("POST", "/tasks/" + encodeURIComponent(id) + "/claim"),
      setStatus: (id, status) => request("PATCH", "/tasks/" + encodeURIComponent(id) + "/status", { status })
    }
  };
})();
