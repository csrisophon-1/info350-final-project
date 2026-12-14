// Starter data loaded every time the server starts.
// Replaces the JSONPlaceholder users, posts, and comments from Project 3.

const users = [
  {
    id: 1, name: "Maya Chen", username: "mchen", email: "maya.chen@example.com",
    phone: "(804) 555-0142", website: "mayachen.dev",
    company: { name: "Riverside Analytics", catchPhrase: "Turning logs into answers" },
    address: { street: "120 Broad St", city: "Richmond" }
  },
  {
    id: 2, name: "Jordan Ellis", username: "jellis", email: "jordan.ellis@example.com",
    phone: "(757) 555-0187", website: "jordanellis.io",
    company: { name: "Harbor Cloud", catchPhrase: "Infrastructure that stays up" },
    address: { street: "48 Granby St", city: "Norfolk" }
  },
  {
    id: 3, name: "Priya Raman", username: "praman", email: "priya.raman@example.com",
    phone: "(571) 555-0119", website: "priyaraman.com",
    company: { name: "Blue Ridge Security", catchPhrase: "Find it before they do" },
    address: { street: "9 King St", city: "Alexandria" }
  },
  {
    id: 4, name: "Marcus Bell", username: "mbell", email: "marcus.bell@example.com",
    phone: "(540) 555-0163", website: "marcusbell.net",
    company: { name: "Shenandoah Labs", catchPhrase: "Small team, big uptime" },
    address: { street: "301 Main St", city: "Blacksburg" }
  },
  {
    id: 5, name: "Sofia Alvarez", username: "salvarez", email: "sofia.alvarez@example.com",
    phone: "(434) 555-0175", website: "sofiaalvarez.design",
    company: { name: "Pixel & Pine", catchPhrase: "Interfaces people enjoy" },
    address: { street: "77 Water St", city: "Charlottesville" }
  },
  {
    id: 6, name: "Devon Price", username: "dprice", email: "devon.price@example.com",
    phone: "(804) 555-0108", website: "devonprice.tech",
    company: { name: "Capitol Data Co", catchPhrase: "Dashboards for everyone" },
    address: { street: "15 Cary St", city: "Richmond" }
  }
];

const posts = [
  { id: 1, userId: 1, title: "Why I log every request", body: "A one-line logger in Express saved me hours this week. Method, path, status, and response time tell you most of what went wrong.", createdAt: "2026-12-01T14:00:00.000Z" },
  { id: 2, userId: 3, title: "Phishing triage in five checks", body: "Sender domain, reply-to header, link targets, attachment hash, and whether the request is unusual for that person. Most reports are done after those five.", createdAt: "2026-12-02T15:20:00.000Z" },
  { id: 3, userId: 2, title: "Environment variables, not secrets in code", body: "PORT, API keys, and feature flags belong in the platform settings. The same build should run in dev and production with different values.", createdAt: "2026-12-03T16:30:00.000Z" },
  { id: 4, userId: 5, title: "Loading states are part of the design", body: "Skeleton cards feel faster than a spinner because the layout doesn't jump when the data arrives.", createdAt: "2026-12-04T13:10:00.000Z" },
  { id: 5, userId: 4, title: "Render free tier tips", body: "Free services sleep after a while without traffic, so the first request can take a moment. Good error handling and a retry button cover it.", createdAt: "2026-12-05T18:45:00.000Z" },
  { id: 6, userId: 6, title: "REST naming that makes sense", body: "Plural nouns for collections, ids for single items, and HTTP verbs for the action. GET /items reads, POST /items creates.", createdAt: "2026-12-06T12:00:00.000Z" },
  { id: 7, userId: 1, title: "Middleware order matters", body: "express.json() has to run before your routes or req.body comes back undefined. I learned that one the hard way.", createdAt: "2026-12-07T17:05:00.000Z" },
  { id: 8, userId: 3, title: "Starting a threat hunt", body: "Write the hypothesis first, then decide which logs would prove or disprove it. Hunting without a question turns into scrolling.", createdAt: "2026-12-08T14:40:00.000Z" },
  { id: 9, userId: 2, title: "Health check endpoints", body: "A tiny /api/health route lets the platform and the front-end both know the service is alive.", createdAt: "2026-12-09T19:25:00.000Z" },
  { id: 10, userId: 5, title: "Mobile first, then widen", body: "Designing the 380px layout first keeps the desktop version honest. Cards stack, then grid.", createdAt: "2026-12-10T11:15:00.000Z" },
  { id: 11, userId: 4, title: "Validate on both sides", body: "Front-end validation is for the user. Server validation is for everyone else, including curl.", createdAt: "2026-12-11T16:50:00.000Z" },
  { id: 12, userId: 6, title: "Status codes are a contract", body: "201 for created, 400 for bad input, 404 for missing. The front-end can show the right message without guessing.", createdAt: "2026-12-12T20:00:00.000Z" }
];

const comments = [
  { id: 1, postId: 1, email: "jordan.ellis@example.com", body: "Adding response time to mine now. Great tip." },
  { id: 2, postId: 1, email: "devon.price@example.com", body: "Same here, it made a slow route obvious right away." },
  { id: 3, postId: 2, email: "maya.chen@example.com", body: "The reply-to header catches so many of these." },
  { id: 4, postId: 3, email: "marcus.bell@example.com", body: "And never commit the .env file." },
  { id: 5, postId: 4, email: "priya.raman@example.com", body: "Skeletons look much better than a blank page." },
  { id: 6, postId: 5, email: "sofia.alvarez@example.com", body: "Good to know about the cold start." },
  { id: 7, postId: 6, email: "jordan.ellis@example.com", body: "Plural nouns, always." },
  { id: 8, postId: 7, email: "marcus.bell@example.com", body: "Been there. Took me twenty minutes to notice." },
  { id: 9, postId: 8, email: "devon.price@example.com", body: "Saving this for my next hunt." },
  { id: 10, postId: 11, email: "maya.chen@example.com", body: "Exactly why I test my APIs with curl first." },
  { id: 11, postId: 12, email: "priya.raman@example.com", body: "409 for conflicts is underrated too." }
];

module.exports = { users, posts, comments };
