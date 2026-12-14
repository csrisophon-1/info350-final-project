# Personal Dashboard: Express API + Cloud Deployment

INFO 350 Project 4 (Modules 6 and 7) &middot; Chaiyalerk Srisophon

**Live URL:** https://info350-final-project.onrender.com

## Overview

This is the final version of my personal dashboard from Projects 1 to 3. In Project 3 the API feed pulled users and posts from JSONPlaceholder, and posts I wrote disappeared on refresh because that API is a mock. Now the dashboard runs on its own Express.js back-end, so the feed reads from real routes and new posts are actually saved by the server. The whole app is deployed on Render.

## Features

**Back-end (Express)**
- `GET /api/items` returns all posts as JSON, newest first (supports `?q=` search)
- `POST /api/items` validates and saves a new post, returning `201` with the new item
- `GET /api/items/:id`, `GET /api/items/:id/comments`, and `DELETE /api/items/:id`
- `GET /api/users` and `GET /api/users/:id/posts` for the Users view
- `GET /api/config` and `GET /api/health` for the header badges
- `express.json()` for parsing request bodies
- Custom logging middleware that prints method, URL, status code, and response time for every request
- Server-side validation with clear JSON errors (`400`, `403`, `404`, `409`), plus JSON 404s for unknown API routes and a handler for malformed JSON

**Front-end**
- Everything from Projects 1 to 3: profile form and card, task tracker, JSON storage panel, dark mode
- API feed now calls the Express routes through `api.js` (only the base URL and endpoint paths changed)
- Posts you write are saved to the server, tagged "Your post," and can be deleted
- Header shows the app name and environment from env variables, plus a live API status badge that checks `/api/health` every 30 seconds

**UX and error handling**
- Loading message and skeleton cards while requests run, with a "slow network" toggle to see them clearly
- Friendly error messages for network failures, timeouts, 404s, and server errors, with a Try again button
- Server validation errors show up under the matching form field
- "No results found" empty state for searches
- Responsive layout (stacks to one column on tablets and phones), hover effects, tooltips, and card animations

## Project structure

```
final_project_cs/
├── server.js              Express app: middleware, routes, error handling
├── package.json           Dependencies and start script
├── data/
│   └── seed.js            Starter users, posts, and comments
├── public/                Front-end served by express.static
│   ├── index.html
│   ├── styles.css
│   ├── app.js             Profile, tasks, theme, JSON panel (Projects 1 and 2)
│   ├── api.js             Data layer: every fetch() call lives here
│   └── dashboard_project.js   API feed UI, compose form, header badges
├── .env.example           Sample environment variables
└── README.md
```

## Run it locally

Requires Node.js 20 or newer.

```bash
npm install
npm start
```

Open http://localhost:3000.

To test environment variables locally, copy `.env.example` to `.env`, change the values, and run:

```bash
npm run dev
```

`npm run dev` loads `.env` with Node's built-in `--env-file` flag and restarts when files change.

## Environment variables

| Variable | Used for | Default |
| --- | --- | --- |
| `PORT` | Port the server listens on. Render sets this automatically. | `3000` |
| `APP_NAME` | Dashboard title shown in the header and browser tab | `Personal Dashboard` |
| `APP_ENV` | Environment badge in the header (`development` or `production`) | `development` |
| `MAX_ITEMS` | Most posts the server will hold before `POST` returns `409` | `50` |

All of them are read in `server.js` with `process.env`. `APP_NAME`, `APP_ENV`, and `MAX_ITEMS` are sent to the front-end through `GET /api/config`, which is how the header shows them. Nothing secret is stored in these variables.

## Deploying to Render

1. **Push the project to GitHub.** Create a new repository, then from the project folder:
   ```bash
   git init
   git add .
   git commit -m "Project 4: Express API"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
   git push -u origin main
   ```
   `.gitignore` keeps `node_modules` and `.env` out of the repo.

2. **Create the web service.** In the Render dashboard choose **New > Web Service**, connect GitHub, and pick the repository.

3. **Fill in the settings:**
   - Language: `Node`
   - Branch: `main`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Instance Type: `Free`

4. **Add environment variables.** Under **Environment Variables** (or the **Environment** tab after creation), add:
   - `APP_NAME` = `Chai's Dashboard`
   - `APP_ENV` = `production`
   - `MAX_ITEMS` = `50`

   Don't add `PORT`. Render provides it. Under **Advanced**, you can also set **Health Check Path** to `/api/health`.

5. **Deploy.** Click **Deploy Web Service** and watch the build log. It's live when the log shows `listening on port ...` and the status turns to **Live**. The public URL is at the top of the service page.

6. **Verify the env variable change.** In the **Environment** tab, change `APP_NAME` (for example to `Chai's Dashboard v2`) and choose **Save, rebuild, and deploy**. After the redeploy, refresh the site. The new name shows in the header and browser tab, which confirms the app is reading `process.env`.

The **Logs** tab shows the request logger output, for example:

```
[2026-12-14T16:03:46.850Z] POST /api/items -> 201 (0.5 ms)
```

## Special configuration and notes

- **Data resets on restart.** Posts are stored in memory. Render's free tier has no persistent disk, so posts you add last until the service restarts or redeploys, then the seed data comes back. A database (like Render Postgres) would be the next step.
- **Cold starts.** Free Render services sleep after about 15 minutes with no traffic, so the first visit can take up to a minute. The loading state and Try again button cover this.
- **Delete rules.** Only posts written on the dashboard can be deleted. Seed posts return `403`.
- **Favorites** are still saved in the browser's localStorage, so they're per browser, not per server.

## Screenshots

**Live application on Render**

![Live app showing Chai's Dashboard](screenshots/live-app.png)

**API feed on the live site** (posts loaded from `GET /api/items`)

![API feed with posts from the Express API](screenshots/live-api-feed.png)

**Deployment process in Render** (first deploy, environment update, and redeploy)

![Render events showing both deploys](screenshots/render-deploy.png)

**Environment variables in Render** (`APP_NAME` changed to `Chai's Dashboard v2`)

![Render environment tab](screenshots/render-env.png)

**After the redeploy** (new `APP_NAME` showing in the header, read from `process.env`)

![Live app showing Chai's Dashboard v2](screenshots/live-app-v2.png)

## Testing the API with curl

```bash
curl https://info350-final-project.onrender.com/api/items

curl -X POST https://info350-final-project.onrender.com/api/items \
  -H "Content-Type: application/json" \
  -d '{"title":"Hello from curl","body":"Testing the live POST route.","author":"Chaiyalerk Srisophon"}'
```
