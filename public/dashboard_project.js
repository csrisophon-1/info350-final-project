/* ============================================================
   PERSONAL DASHBOARD - dashboard_project.js (Project 4)

   Runs the API feed section:
   1. Fetches users and posts (items) from our Express API with async/await
   2. Shows loading, success, error, and "no results" states
   3. Expands cards to show details, fetching extra data on demand
   4. Saves favorites to localStorage as JSON
   5. Saves new posts with a real POST /api/items, and deletes them
   6. Shows the server's app name, environment, and health in the header

   Network code lives in api.js. This file only calls the functions
   on window.DashboardAPI.
   ============================================================ */

(function () {
  "use strict";

  const api = window.DashboardAPI;

  /* ---------- Step 1: constants ---------- */

  const FAVORITES_KEY = "personal-dashboard-favorites";
  const PROFILE_KEY = "personal-dashboard-v2"; // where app.js saves the profile
  const PAGE_SIZE = 6;
  const SLOW_DELAY_MS = 1500;
  const TITLE_LIMIT = 80;
  const BODY_LIMIT = 280;

  const SEARCH_PLACEHOLDER = {
    users: "Search by name, username, or company",
    posts: "Search by title, text, or author",
    favorites: "Search your favorites"
  };


  /* ---------- Step 2: grab the elements we need ---------- */

  const feed = document.getElementById("feed");
  if (!feed || !api) {
    return;
  }

  const viewButtons = feed.querySelectorAll("[data-view]");
  const searchInput = document.getElementById("feed-search");
  const reloadButton = document.getElementById("feed-reload");
  const clearButton = document.getElementById("feed-clear");
  const breakButton = document.getElementById("feed-break");
  const slowToggle = document.getElementById("feed-slow");

  const statusBox = document.getElementById("feed-status");
  const statusText = document.getElementById("feed-status-text");
  const retryButton = document.getElementById("feed-retry");

  const countText = document.getElementById("feed-count");
  const results = document.getElementById("feed-results");
  const emptyText = document.getElementById("feed-empty");
  const viewAllButton = document.getElementById("feed-view-all");
  const favCount = document.getElementById("fav-count");
  const announcer = document.getElementById("feed-announcer");

  const composeForm = document.getElementById("compose-form");
  const composeTitle = document.getElementById("compose-title");
  const composeBody = document.getElementById("compose-body");
  const composeCounter = document.getElementById("compose-body-counter");
  const composeSubmit = document.getElementById("compose-submit");
  const composeStatus = document.getElementById("compose-status");

  const appTitle = document.getElementById("app-title");
  const envBadge = document.getElementById("env-badge");
  const serverBadge = document.getElementById("server-badge");
  const serverBadgeText = document.getElementById("server-badge-text");


  /* ---------- Step 3: helpers ---------- */

  /**
   * Small element builder. Text always goes in through textContent,
   * never innerHTML, so nothing from the API can inject markup.
   */
  function el(tag, attrs, children) {
    const node = document.createElement(tag);

    Object.entries(attrs || {}).forEach(([key, value]) => {
      if (value === null || value === undefined || value === false) return;
      if (key === "className") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? "" : String(value));
    });

    (children || []).forEach((child) => {
      if (child !== null && child !== undefined && child !== false) node.append(child);
    });
    return node;
  }

  function initials(name) {
    return name
      .split(/\s+/)
      .filter((part) => /^[a-z]/i.test(part))
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "?";
  }

  function truncate(text, max) {
    return text.length > max ? text.slice(0, max).trimEnd() + "..." : text;
  }

  function plural(count, word) {
    return `${count} ${word}${count === 1 ? "" : "s"}`;
  }

  function announce(message) {
    announcer.textContent = "";
    // Short delay so screen readers notice repeated messages
    setTimeout(() => { announcer.textContent = message; }, 50);
  }

  // Turns an ApiError into a message a regular person can act on
  function friendlyError(error) {
    switch (error && error.kind) {
      case "network":
        return "Couldn't reach the API. Check your internet connection and try again.";
      case "timeout":
        return "The API took too long to answer. Try again in a moment.";
      case "http":
        // Our Express API explains 400/403/409 errors itself
        if (error.serverMessage && error.status < 500 && error.status !== 404) {
          return error.serverMessage;
        }
        return error.status === 404
          ? "That data couldn't be found (error 404)."
          : `The API ran into a problem (error ${error.status}). Try again in a moment.`;
      case "parse":
        return "The API sent back data the dashboard couldn't read.";
      default:
        return "Something went wrong. Please try again.";
    }
  }

  // Reads the name saved by app.js so your own posts show your name
  function getProfileName() {
    try {
      const saved = JSON.parse(window.localStorage.getItem(PROFILE_KEY));
      return (saved && saved.profile && saved.profile.name) || "";
    } catch (error) {
      return "";
    }
  }


  /* ---------- Step 4: closures ---------- */

  /**
   * Favorites are kept in a private Map and saved to localStorage as
   * JSON. Each one is a full snapshot of the card, so the Favorites
   * view works even before (or without) fetching anything.
   */
  function createFavorites(key) {
    const items = new Map();

    try {
      const saved = JSON.parse(window.localStorage.getItem(key));
      if (Array.isArray(saved)) {
        saved
          .filter((entry) => entry && typeof entry.key === "string" && entry.data)
          .forEach((entry) => items.set(entry.key, entry));
      }
    } catch (error) {
      console.warn("Saved favorites weren't readable, starting fresh.", error);
    }

    function save() {
      try {
        window.localStorage.setItem(key, JSON.stringify([...items.values()]));
      } catch (error) {
        console.warn("Couldn't save favorites, keeping them for this visit only.", error);
      }
    }

    return {
      has: (entryKey) => items.has(entryKey),
      count: () => items.size,
      // Newest favorites first
      list: () => [...items.values()].reverse(),

      // Returns true if the entry is now a favorite
      toggle(entry) {
        if (items.has(entry.key)) {
          items.delete(entry.key);
          save();
          return false;
        }
        items.set(entry.key, { ...entry, savedAt: new Date().toISOString() });
        save();
        return true;
      }
    };
  }

  /**
   * Remembers extra data fetched for a card (a user's posts or a
   * post's comments) so opening the same card again doesn't refetch.
   */
  function createDetailCache() {
    const cache = new Map();
    return {
      get: (entryKey) => cache.get(entryKey),
      set: (entryKey, value) => cache.set(entryKey, value),
      clear: () => cache.clear()
    };
  }


  /* ---------- Step 5: state ---------- */

  const favorites = createFavorites(FAVORITES_KEY);
  const details = createDetailCache();

  // null means "not loaded yet" (or cleared). [] means the API sent nothing.
  const fetched = { users: null, posts: null };

  const state = {
    view: "users",
    search: "",
    showAll: false,
    expanded: new Set()
  };

  // Each load gets a number. If a newer load starts before an older one
  // finishes, the older result is ignored so it can't overwrite the screen.
  let latestRequest = 0;
  let retryAction = null;
  let successTimer = null;
  let justAddedKey = null; // plays the "new" animation on a freshly saved post


  /* ---------- Step 6: status messages ---------- */

  function showStatus(tone, message, retry) {
    clearTimeout(successTimer);
    statusBox.hidden = false;
    statusBox.className = `feed-status is-${tone}`;
    statusText.textContent = message;

    retryAction = retry || null;
    retryButton.hidden = !retry;
    results.setAttribute("aria-busy", String(tone === "loading"));

    // Success messages fade away on their own after a few seconds
    if (tone === "success") {
      successTimer = setTimeout(hideStatus, 5000);
    }
  }

  function hideStatus() {
    clearTimeout(successTimer);
    statusBox.hidden = true;
    retryAction = null;
    results.setAttribute("aria-busy", "false");
  }

  // Placeholder cards that pulse while data is loading
  function showSkeletons() {
    const cards = Array.from({ length: PAGE_SIZE }, () =>
      el("div", { className: "feed-card is-skeleton", "aria-hidden": "true" }, [
        el("span", { className: "skeleton skeleton--title" }),
        el("span", { className: "skeleton" }),
        el("span", { className: "skeleton skeleton--short" })
      ])
    );
    results.replaceChildren(...cards);
    emptyText.hidden = true;
    viewAllButton.hidden = true;
    countText.textContent = "";
  }

  function setControlsBusy(busy) {
    reloadButton.disabled = busy || state.view === "favorites";
    clearButton.disabled = busy || state.view === "favorites";
    breakButton.disabled = busy;
  }


  /* ---------- Step 7: fetching data ---------- */

  /**
   * Loads the current view. Uses data already in memory unless
   * force is true (the Reload button).
   */
  async function loadView(options = {}) {
    const view = state.view;

    if (view === "favorites" || (!options.force && fetched[view] !== null)) {
      renderFeed();
      return;
    }

    const requestId = ++latestRequest;
    const started = performance.now();
    showStatus("loading", `Loading ${view}...`);
    showSkeletons();
    setControlsBusy(true);

    try {
      let data;
      if (view === "users") {
        data = { users: await api.getUsers() };
      } else {
        // Posts only have a userId, so users are fetched at the same
        // time to show each author's name. Promise.all waits for both.
        const [posts, users] = await Promise.all([
          api.getPosts(),
          fetched.users !== null ? fetched.users : api.getUsers()
        ]);
        data = { posts: posts, users: users };
      }

      if (requestId !== latestRequest) return;

      Object.assign(fetched, data);
      const ms = Math.round(performance.now() - started);
      const total = fetched[view].length;
      if (total > 0) {
        showStatus("success", `Loaded ${plural(total, view.slice(0, -1))} in ${ms} ms.`);
      } else {
        hideStatus();
      }
      renderFeed();
    } catch (error) {
      if (requestId !== latestRequest) return;

      console.error(error);
      showStatus("error", friendlyError(error), () => loadView({ force: true }));
      results.replaceChildren();
      countText.textContent = "";
      emptyText.hidden = true;
      viewAllButton.hidden = true;
    } finally {
      if (requestId === latestRequest) setControlsBusy(false);
    }
  }

  // Requests a route that doesn't exist, to show the error state on demand
  async function testError() {
    const requestId = ++latestRequest;
    showStatus("loading", "Requesting a route that doesn't exist...");
    setControlsBusy(true);

    try {
      await api.getBrokenRoute();
    } catch (error) {
      if (requestId !== latestRequest) return;
      showStatus("error", friendlyError(error), () => {
        hideStatus();
        loadView();
      });
    } finally {
      if (requestId === latestRequest) setControlsBusy(false);
    }
  }

  function clearFetched() {
    latestRequest++; // cancels anything still loading
    fetched.users = null;
    fetched.posts = null;
    details.clear();
    state.expanded.clear();
    state.showAll = false;
    showStatus("info", "Fetched data cleared. Press Reload to get it again.");
    setControlsBusy(false);
    renderFeed();
  }


  /* ---------- Step 8: turning API data into entries ----------
     Every card works from the same shape:
     { key, type: "user" | "post", data, author?, local? } */

  function authorName(post) {
    // Posts written on the dashboard carry their own author name
    if (post.userId === null) return post.author || "You";
    const userId = post.userId;
    const user = (fetched.users || []).find((person) => person.id === userId);
    return user ? user.name : `User ${userId}`;
  }

  function getEntries() {
    if (state.view === "favorites") {
      return favorites.list();
    }
    if (state.view === "users") {
      return fetched.users === null
        ? null
        : fetched.users.map((user) => ({ key: `user:${user.id}`, type: "user", data: user }));
    }
    if (fetched.posts === null) {
      return null;
    }
    return fetched.posts.map((post) => ({
      key: `post:${post.id}`,
      type: "post",
      data: post,
      author: authorName(post),
      local: post.userId === null
    }));
  }

  // Everything searchable about an entry, lowercased into one string
  function searchText(entry) {
    const d = entry.data;
    const parts = entry.type === "user"
      ? [d.name, d.username, d.email, d.company && d.company.name, d.address && d.address.city]
      : [d.title, d.body, entry.author];
    return parts.filter(Boolean).join(" ").toLowerCase();
  }


  /* ---------- Step 9: rendering ---------- */

  function renderFeed() {
    const entries = getEntries();
    results.replaceChildren();
    favCount.textContent = favorites.count();

    if (entries === null) {
      countText.textContent = "";
      viewAllButton.hidden = true;
      emptyText.textContent = "Nothing loaded right now. Press Reload to fetch fresh data.";
      emptyText.hidden = false;
      return;
    }

    const term = state.search.trim().toLowerCase();
    const matches = entries.filter((entry) => term === "" || searchText(entry).includes(term));
    const visible = state.showAll ? matches : matches.slice(0, PAGE_SIZE);

    results.append(...visible.map(buildCard));
    // Cards that were open before the redraw get their extra data back
    visible.filter((entry) => state.expanded.has(entry.key)).forEach(renderExtra);

    if (matches.length === 0) {
      countText.textContent = "";
      if (state.view === "favorites" && entries.length === 0) {
        emptyText.textContent = "No favorites yet. Use the ☆ on any user or post to save it here.";
      } else {
        emptyText.textContent = term ? `No results found for "${state.search.trim()}".` : "No results found.";
      }
      emptyText.hidden = false;
    } else {
      emptyText.hidden = true;
      const label = state.view === "favorites" ? "favorite" : state.view.slice(0, -1);
      countText.textContent = visible.length < matches.length
        ? `Showing ${visible.length} of ${plural(matches.length, label)}`
        : `Showing ${plural(matches.length, label)}`;
    }

    // "View all" only appears when there's more than one page
    viewAllButton.hidden = matches.length <= PAGE_SIZE;
    viewAllButton.textContent = state.showAll ? "Show fewer" : `View all ${matches.length}`;
    viewAllButton.setAttribute("aria-expanded", String(state.showAll));
  }

  function buildCard(entry) {
    const isUser = entry.type === "user";
    const detailsId = `details-${entry.key.replace(/[^a-z0-9]/gi, "-")}`;
    const isOpen = state.expanded.has(entry.key);

    const isNew = entry.key === justAddedKey;
    const card = el("article", {
      className: `feed-card${entry.local ? " is-mine" : ""}${isNew ? " is-new" : ""}`,
      "data-key": entry.key
    }, [
      isUser ? buildUserHead(entry) : buildPostHead(entry),
      // Posts show a short excerpt that swaps for the full text when opened
      isUser
        ? buildUserSummary(entry.data)
        : el("p", { className: "feed-card__text feed-card__excerpt", text: truncate(entry.data.body, 110), hidden: isOpen }),
      el("div", { className: "feed-card__actions" }, [
        el("button", {
          className: "button button--quiet button--small",
          type: "button",
          "aria-expanded": String(isOpen),
          "aria-controls": detailsId,
          text: isOpen ? "Hide details" : "See details",
          onclick: (event) => toggleDetails(entry, card, event.currentTarget)
        }),
        state.view === "favorites"
          ? el("span", { className: "tag", text: isUser ? "User" : "Post" })
          : null,
        entry.local && state.view !== "favorites"
          ? el("button", {
              className: "button button--quiet button--small button--delete",
              type: "button",
              "data-tooltip": "DELETE /api/items/" + entry.data.id,
              text: "Delete",
              onclick: (event) => removePost(entry, card, event.currentTarget)
            })
          : null
      ]),
      el("div", { className: "feed-card__details", id: detailsId, hidden: !isOpen }, [
        isUser ? buildUserDetails(entry.data) : el("p", { className: "feed-card__text", text: entry.data.body }),
        el("div", { className: "feed-card__extra", "data-extra": entry.key })
      ])
    ]);

    if (isNew) justAddedKey = null;
    return card;
  }

  function buildStar(entry, name) {
    const saved = favorites.has(entry.key);
    return el("button", {
      className: "star-button",
      type: "button",
      "aria-pressed": String(saved),
      "aria-label": `${saved ? "Remove" : "Add"} ${name} ${saved ? "from" : "to"} favorites`,
      "data-tooltip": saved ? "Remove from favorites" : "Add to favorites",
      text: saved ? "★" : "☆",
      onclick: (event) => toggleFavorite(entry, name, event.currentTarget)
    });
  }

  function buildUserHead(entry) {
    const user = entry.data;
    const avatar = el("span", { className: "feed-avatar", "aria-hidden": "true", text: initials(user.name) });
    // A steady color per user, picked from their id
    avatar.style.setProperty("--avatar-hue", String((user.id * 47) % 360));

    return el("div", { className: "feed-card__head" }, [
      avatar,
      el("div", { className: "feed-card__who" }, [
        el("h3", { className: "feed-card__title", text: user.name }),
        el("p", { className: "feed-card__sub", text: `@${user.username}` })
      ]),
      buildStar(entry, user.name)
    ]);
  }

  function buildUserSummary(user) {
    return el("div", { className: "feed-card__meta" }, [
      user.company ? el("span", { className: "tag", text: user.company.name }) : null,
      user.address ? el("span", { className: "tag", text: user.address.city }) : null
    ]);
  }

  function buildUserDetails(user) {
    const rows = [
      ["Email", user.email],
      ["Phone", user.phone],
      ["Website", user.website],
      ["Company", user.company && user.company.catchPhrase],
      ["Address", user.address && `${user.address.street}, ${user.address.city}`]
    ].filter(([, value]) => value);

    return el("dl", { className: "feed-card__list" }, rows.map(([term, value]) =>
      el("div", { className: "feed-card__row" }, [
        el("dt", { text: term }),
        el("dd", { text: value })
      ])
    ));
  }

  function buildPostHead(entry) {
    const post = entry.data;
    return el("div", { className: "feed-card__head" }, [
      el("div", { className: "feed-card__who" }, [
        el("p", { className: "feed-card__eyebrow" }, [
          entry.local
            ? el("span", { className: "tag tag--mine", text: "Your post" })
            : el("span", { text: `Post #${post.id}` })
        ]),
        el("h3", { className: "feed-card__title", text: post.title }),
        el("p", { className: "feed-card__sub", text: `by ${entry.author}` })
      ]),
      buildStar(entry, `"${truncate(post.title, 40)}"`)
    ]);
  }


  /* ---------- Step 10: details with extra data ----------
     Opening a card fetches a little more: a user's posts or a post's
     comments. Each card has its own small loading and error state. */

  function toggleDetails(entry, card, button) {
    const panel = card.querySelector(".feed-card__details");
    const opening = panel.hidden;

    panel.hidden = !opening;
    const excerpt = card.querySelector(".feed-card__excerpt");
    if (excerpt) excerpt.hidden = opening;
    button.setAttribute("aria-expanded", String(opening));
    button.textContent = opening ? "Hide details" : "See details";

    if (opening) {
      state.expanded.add(entry.key);
      loadExtra(entry);
    } else {
      state.expanded.delete(entry.key);
    }
  }

  async function loadExtra(entry) {
    const cached = details.get(entry.key);
    if (cached && cached.status !== "error") {
      renderExtra(entry);
      return;
    }

    details.set(entry.key, { status: "loading" });
    renderExtra(entry);

    try {
      const items = entry.type === "user"
        ? await api.getUserPosts(entry.data.id)
        : await api.getPostComments(entry.data.id);
      details.set(entry.key, { status: "done", items: items });
    } catch (error) {
      details.set(entry.key, { status: "error", message: friendlyError(error) });
    }
    renderExtra(entry);
  }

  /**
   * Draws the extra data into the card. The card is looked up again by
   * key because the list may have re-rendered while the fetch was running.
   */
  function renderExtra(entry) {
    const box = results.querySelector(`[data-extra="${entry.key}"]`);
    const info = details.get(entry.key);
    if (!box || !info) return;

    const isUser = entry.type === "user";
    const heading = isUser ? "Recent posts" : "Comments";

    if (info.status === "loading") {
      box.replaceChildren(el("p", { className: "feed-inline is-loading", text: `Loading ${heading.toLowerCase()}...` }));
      return;
    }

    if (info.status === "error") {
      box.replaceChildren(el("p", { className: "feed-inline is-error" }, [
        info.message + " ",
        el("button", { className: "link-button", type: "button", text: "Try again", onclick: () => loadExtra(entry) })
      ]));
      return;
    }

    if (info.items.length === 0) {
      box.replaceChildren(el("p", { className: "feed-inline", text: isUser ? "No posts yet." : "No comments yet." }));
      return;
    }

    const preview = info.items.slice(0, 3).map((item) =>
      isUser
        ? el("li", { text: item.title })
        : el("li", {}, [el("strong", { text: item.email }), el("span", { text: truncate(item.body, 90) })])
    );

    box.replaceChildren(
      el("h4", { className: "feed-card__subhead", text: `${heading} (${info.items.length})` }),
      el("ul", { className: "feed-card__mini-list" }, preview)
    );
  }


  /* ---------- Step 11: favorites ---------- */

  function toggleFavorite(entry, name, button) {
    // Drop page-only flags before saving the snapshot
    const snapshot = { key: entry.key, type: entry.type, data: entry.data, author: entry.author, local: entry.local };
    const saved = favorites.toggle(snapshot);
    favCount.textContent = favorites.count();
    announce(saved ? `${name} added to favorites.` : `${name} removed from favorites.`);

    // In the Favorites view the card has to disappear, so redraw the list
    if (state.view === "favorites") {
      renderFeed();
      return;
    }

    button.setAttribute("aria-pressed", String(saved));
    button.setAttribute("aria-label", `${saved ? "Remove" : "Add"} ${name} ${saved ? "from" : "to"} favorites`);
    button.dataset.tooltip = saved ? "Remove from favorites" : "Add to favorites";
    button.textContent = saved ? "★" : "☆";

    // Restart the pop animation
    button.classList.remove("is-popping");
    void button.offsetWidth;
    button.classList.add("is-popping");
  }


  /* ---------- Step 12: saving and deleting posts ---------- */

  function setFieldError(input, message) {
    const error = document.getElementById(input.id + "-error");
    error.textContent = message;
    input.classList.toggle("is-invalid", message !== "");
    input.setAttribute("aria-invalid", String(message !== ""));
  }

  function validateCompose() {
    const title = composeTitle.value.trim();
    const body = composeBody.value.trim();
    let titleError = "";
    let bodyError = "";

    if (title === "") titleError = "Give your post a title.";
    else if (title.length < 3) titleError = "The title needs at least 3 characters.";
    else if (title.length > TITLE_LIMIT) titleError = `Keep the title under ${TITLE_LIMIT} characters.`;

    if (body === "") bodyError = "Write something for your post.";
    else if (body.length < 10) bodyError = "The post needs at least 10 characters.";
    else if (body.length > BODY_LIMIT) bodyError = `Keep the post under ${BODY_LIMIT} characters.`;

    setFieldError(composeTitle, titleError);
    setFieldError(composeBody, bodyError);

    if (titleError) composeTitle.focus();
    else if (bodyError) composeBody.focus();

    return titleError || bodyError ? null : { title: title, body: body };
  }

  function updateCounter() {
    const length = composeBody.value.trim().length;
    composeCounter.textContent = `${length} / ${BODY_LIMIT}`;
    composeCounter.classList.toggle("is-over", length > BODY_LIMIT);
  }

  function setComposeStatus(message, tone) {
    composeStatus.textContent = message;
    composeStatus.classList.toggle("is-error", tone === "error");
    composeStatus.classList.toggle("is-success", tone === "success");
  }

  async function sendPost(event) {
    event.preventDefault();
    const values = validateCompose();
    if (!values) {
      setComposeStatus("Fix the highlighted fields and try again.", "error");
      return;
    }

    composeSubmit.disabled = true;
    composeSubmit.textContent = "Saving...";
    setComposeStatus("Saving your post to the server...");

    try {
      const saved = await api.createPost({ title: values.title, body: values.body, author: getProfileName() || "You" });

      // Add it to the list already on screen instead of refetching everything
      if (fetched.posts !== null) fetched.posts.unshift(saved);
      justAddedKey = `post:${saved.id}`;

      composeForm.reset();
      updateCounter();
      hideStatus();
      setComposeStatus(`Saved! The server stored your post as item #${saved.id}. It stays after you refresh.`, "success");

      state.search = "";
      searchInput.value = "";
      setView("posts");
    } catch (error) {
      console.error(error);
      // The server sends back which fields failed its own validation
      if (error.fields) {
        if (error.fields.title) setFieldError(composeTitle, error.fields.title);
        if (error.fields.body) setFieldError(composeBody, error.fields.body);
      }
      setComposeStatus(`Your post wasn't saved. ${friendlyError(error)}`, "error");
    } finally {
      composeSubmit.disabled = false;
      composeSubmit.textContent = "Save post";
    }
  }


  async function removePost(entry, card, button) {
    button.disabled = true;
    button.textContent = "Deleting...";
    card.classList.add("is-removing");

    try {
      await api.deletePost(entry.data.id);
      fetched.posts = fetched.posts.filter((post) => post.id !== entry.data.id);
      if (favorites.has(entry.key)) favorites.toggle(entry);
      state.expanded.delete(entry.key);
      renderFeed();
      showStatus("success", `Deleted "${truncate(entry.data.title, 40)}".`);
      announce("Post deleted.");
    } catch (error) {
      console.error(error);
      card.classList.remove("is-removing");
      button.disabled = false;
      button.textContent = "Delete";
      showStatus("error", `Couldn't delete that post. ${friendlyError(error)}`);
    }
  }


  /* ---------- Step 13: connect the events ---------- */

  function setView(view) {
    latestRequest++; // a load still running for the old view is ignored
    state.view = view;
    state.showAll = false;
    viewButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.view === view));
    });
    searchInput.placeholder = SEARCH_PLACEHOLDER[view];
    if (view === "favorites") hideStatus();
    setControlsBusy(false);
    loadView();
  }

  viewButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.view !== state.view) setView(button.dataset.view);
    });
  });

  searchInput.addEventListener("input", () => {
    state.search = searchInput.value;
    renderFeed();
  });

  reloadButton.addEventListener("click", () => {
    details.clear();
    loadView({ force: true });
  });

  clearButton.addEventListener("click", clearFetched);
  breakButton.addEventListener("click", testError);

  retryButton.addEventListener("click", () => {
    if (retryAction) retryAction();
  });

  viewAllButton.addEventListener("click", () => {
    state.showAll = !state.showAll;
    renderFeed();
  });

  slowToggle.addEventListener("change", () => {
    api.setSimulatedDelay(slowToggle.checked ? SLOW_DELAY_MS : 0);
  });

  composeForm.addEventListener("submit", sendPost);
  composeBody.addEventListener("input", updateCounter);

  // Clear a field's error as soon as the user starts fixing it
  [composeTitle, composeBody].forEach((input) => {
    input.addEventListener("input", () => {
      if (input.classList.contains("is-invalid")) setFieldError(input, "");
    });
  });


  /* ---------- Step 14: server info in the header ---------- */

  // APP_NAME and APP_ENV come from environment variables on the server
  async function loadServerInfo() {
    try {
      const config = await api.getConfig();
      appTitle.textContent = config.appName;
      document.title = config.appName;
      envBadge.textContent = config.environment;
      envBadge.classList.toggle("is-production", config.environment === "production");
    } catch (error) {
      envBadge.textContent = "unknown";
    }
  }

  async function checkHealth() {
    try {
      await api.getHealth();
      serverBadge.className = "server-badge is-online";
      serverBadgeText.textContent = "API online";
    } catch (error) {
      serverBadge.className = "server-badge is-offline";
      serverBadgeText.textContent = "API offline";
    }
  }


  /* ---------- Step 15: start up ---------- */

  loadServerInfo();
  checkHealth();
  setInterval(checkHealth, 30000);
  setView("users");
})();
