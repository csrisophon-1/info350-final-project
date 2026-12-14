/* ============================================================
   api.js: the data layer for the dashboard (Project 4)

   Every network call in the app goes through this file, so the
   rest of the code never touches fetch() directly. In Project 3
   API_BASE pointed at JSONPlaceholder. Now it points at our own
   Express routes, served from the same origin as this page.
   ============================================================ */

(function () {
  "use strict";

  const API_BASE = "/api";
  const TIMEOUT_MS = 8000;

  // Extra wait before each request, used by the "slow network" toggle
  let simulatedDelay = 0;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /**
   * Custom error so the UI can show a friendly message based on
   * what went wrong (offline, timeout, bad status, bad data).
   * serverMessage and fields come from our Express error responses.
   */
  class ApiError extends Error {
    constructor(kind, message, status, details) {
      super(message);
      this.name = "ApiError";
      this.kind = kind;
      this.status = status || null;
      this.serverMessage = (details && details.error) || null;
      this.fields = (details && details.fields) || null;
    }
  }

  /**
   * Shared wrapper around fetch(). Handles the timeout, checks
   * response.ok (fetch only rejects on network failure, not on a
   * 404 or 500), and parses the JSON body.
   */
  async function request(path, options = {}) {
    if (simulatedDelay > 0) {
      await wait(simulatedDelay);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const response = await fetch(API_BASE + path, {
        method: options.method || "GET",
        headers: options.body ? { "Content-Type": "application/json; charset=UTF-8" } : undefined,
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal
      });

      let data;
      try {
        data = await response.json();
      } catch (parseError) {
        throw new ApiError("parse", "The server sent data we couldn't read.", response.status);
      }

      if (!response.ok) {
        throw new ApiError("http", `The server responded with ${response.status}.`, response.status, data);
      }
      return data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error.name === "AbortError") {
        throw new ApiError("timeout", "The request took too long and was cancelled.");
      }
      // fetch() throws a TypeError when the network itself fails
      throw new ApiError("network", "Couldn't reach the server. Check your connection.");
    } finally {
      clearTimeout(timer);
    }
  }

  // Makes sure list endpoints really return a list before the UI uses it
  async function requestList(path) {
    const data = await request(path);
    if (!Array.isArray(data)) {
      throw new ApiError("parse", "Expected a list of results but got something else.");
    }
    return data;
  }

  window.DashboardAPI = {
    ApiError,

    getConfig: () => request("/config"),
    getHealth: () => request("/health"),

    getUsers: () => requestList("/users"),
    getUserPosts: (userId) => requestList(`/users/${encodeURIComponent(userId)}/posts`),

    // "Posts" in the UI are the items served by GET/POST /api/items
    getPosts: () => requestList("/items"),
    getPostComments: (postId) => requestList(`/items/${encodeURIComponent(postId)}/comments`),
    createPost: (post) => request("/items", { method: "POST", body: post }),
    deletePost: (postId) => request(`/items/${encodeURIComponent(postId)}`, { method: "DELETE" }),

    // Hits a route that doesn't exist, so the error state can be demoed on purpose
    getBrokenRoute: () => requestList("/this-route-does-not-exist"),

    setSimulatedDelay(ms) {
      simulatedDelay = Math.max(0, Number(ms) || 0);
    }
  };
})();
