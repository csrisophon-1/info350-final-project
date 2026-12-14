/* ============================================================
   server.js: Express back-end for the Personal Dashboard (Project 4)

   - Serves the front-end files in /public
   - Replaces JSONPlaceholder with our own JSON API under /api
   - Reads its settings from process.env, so the same code runs
     locally and on Render with different values
   ============================================================ */

const express = require("express");
const path = require("path");
const seed = require("./data/seed");

const app = express();

/* ---------- Environment variables ---------- */
// Render provides PORT. The others are set in the Render dashboard
// (Environment tab), or in a local .env file for `npm run dev`.
const PORT = Number(process.env.PORT) || 3000;
const APP_NAME = process.env.APP_NAME || "Personal Dashboard";
const APP_ENV = process.env.APP_ENV || "development";
const MAX_ITEMS = Number(process.env.MAX_ITEMS) || 50;

const TITLE_MIN = 3;
const TITLE_MAX = 80;
const BODY_MIN = 10;
const BODY_MAX = 280;
const AUTHOR_MAX = 40;

/* ---------- In-memory data ---------- */
// Copied from the seed on every start. Render's free tier has no
// persistent disk, so new items last until the service restarts.
const users = seed.users;
const comments = seed.comments;
let items = seed.posts.map((post) => ({ ...post }));
let nextId = Math.max(...items.map((item) => item.id)) + 1;
const startedAt = Date.now();

/* ---------- Middleware ---------- */

// Request logger: runs first so it sees every request, even bad ones.
app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms.toFixed(1)} ms)`);
  });
  next();
});

app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "public")));

/* ---------- Helpers ---------- */

const toId = (value) => Number.parseInt(value, 10);
const newestFirst = (a, b) => b.createdAt.localeCompare(a.createdAt);

function validateItem(body) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const text = typeof body.body === "string" ? body.body.trim() : "";
  const author = typeof body.author === "string" ? body.author.trim() : "";
  const errors = {};

  if (title.length < TITLE_MIN || title.length > TITLE_MAX) {
    errors.title = `Title must be ${TITLE_MIN} to ${TITLE_MAX} characters.`;
  }
  if (text.length < BODY_MIN || text.length > BODY_MAX) {
    errors.body = `Post must be ${BODY_MIN} to ${BODY_MAX} characters.`;
  }
  if (author.length > AUTHOR_MAX) {
    errors.author = `Author must be ${AUTHOR_MAX} characters or fewer.`;
  }

  return { errors, clean: { title, body: text, author: author || "You" } };
}

/* ---------- Routes: status ---------- */

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", uptimeSeconds: Math.round((Date.now() - startedAt) / 1000) });
});

// Non-secret settings the front-end shows in the header
app.get("/api/config", (req, res) => {
  res.json({ appName: APP_NAME, environment: APP_ENV, maxItems: MAX_ITEMS });
});

/* ---------- Routes: users ---------- */

app.get("/api/users", (req, res) => {
  res.json(users);
});

app.get("/api/users/:id/posts", (req, res) => {
  const userId = toId(req.params.id);
  if (!users.some((user) => user.id === userId)) {
    return res.status(404).json({ error: "User not found." });
  }
  res.json(items.filter((item) => item.userId === userId).sort(newestFirst));
});

/* ---------- Routes: items (posts) ---------- */

// GET /api/items, optionally filtered with ?q=search+text
app.get("/api/items", (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  const results = q
    ? items.filter((item) => `${item.title} ${item.body} ${item.author || ""}`.toLowerCase().includes(q))
    : items;
  res.json([...results].sort(newestFirst));
});

app.get("/api/items/:id", (req, res) => {
  const item = items.find((i) => i.id === toId(req.params.id));
  if (!item) return res.status(404).json({ error: "Item not found." });
  res.json(item);
});

app.get("/api/items/:id/comments", (req, res) => {
  const id = toId(req.params.id);
  if (!items.some((item) => item.id === id)) {
    return res.status(404).json({ error: "Item not found." });
  }
  res.json(comments.filter((comment) => comment.postId === id));
});

app.post("/api/items", (req, res) => {
  const { errors, clean } = validateItem(req.body || {});
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ error: "Some fields need fixing.", fields: errors });
  }
  if (items.length >= MAX_ITEMS) {
    return res.status(409).json({ error: `The feed is full (limit ${MAX_ITEMS}). Delete a post first.` });
  }

  // userId is null for posts written on the dashboard; author holds the name
  const item = { id: nextId++, userId: null, ...clean, createdAt: new Date().toISOString() };
  items.push(item);
  res.status(201).json(item);
});

app.delete("/api/items/:id", (req, res) => {
  const index = items.findIndex((item) => item.id === toId(req.params.id));
  if (index === -1) return res.status(404).json({ error: "Item not found." });
  if (items[index].userId !== null) {
    return res.status(403).json({ error: "Only posts written on this dashboard can be deleted." });
  }
  const [removed] = items.splice(index, 1);
  res.json({ deleted: removed.id });
});

/* ---------- Fallbacks ---------- */

// Unknown /api routes answer with JSON instead of the HTML page
app.use("/api", (req, res) => {
  res.status(404).json({ error: `No route for ${req.method} ${req.originalUrl}` });
});

app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body is not valid JSON." });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server." });
});

app.listen(PORT, () => {
  console.log(`${APP_NAME} listening on port ${PORT} (${APP_ENV})`);
});
