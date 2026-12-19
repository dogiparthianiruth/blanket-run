/*
 * config.js — runtime configuration for Blanket Run frontend.
 *
 * LOCAL DEVELOPMENT (default):
 *   API_BASE points to the local Flask server (backend/local_server.py).
 *   Run the server first:  cd backend && python local_server.py
 *
 * PRODUCTION (AWS):
 *   Replace API_BASE with the API Gateway invoke URL after deploying the SAM stack.
 *   Example: "https://abc123.execute-api.ap-south-1.amazonaws.com"
 */
window.BLANKET_CONFIG = {
  API_BASE: "http://localhost:5000",
  LOCAL_MODE: true,   // set to false when pointing at the real AWS backend
};
