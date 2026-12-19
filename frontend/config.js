/*
 * config.js — runtime API configuration for Blanket Run.
 *
 * Production (Vercel):
 *   API_BASE = "/api"
 *
 * Local development:
 *   Set LOCAL_MODE = true for localhost:5000.
 *
 * The Google Client ID is public and safe to expose in frontend code.
 * Never put a Google Client Secret, JWT secret, or database password here.
 */
(function () {
  var LOCAL_MODE = false;

  var LOCAL_API = "http://localhost:5000";
  var PROD_API = "/api";

  var GOOGLE_CLIENT_ID =
    "90202235879-hfk01fgoekl6pv2knhqqatt39s6dnpsh.apps.googleusercontent.com";

  window.BLANKET_CONFIG = {
    API_BASE: LOCAL_MODE ? LOCAL_API : PROD_API,
    LOCAL_MODE: LOCAL_MODE,
    GOOGLE_CLIENT_ID: GOOGLE_CLIENT_ID
  };
})();