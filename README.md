# BloodConnect

## Hosting overview

GitHub Pages hosts the static frontend in `docs/`. Supabase hosts the shared PostgreSQL database. The Express/Node API must run on a backend host such as Render; GitHub Pages cannot run Node servers or connect directly to a private database. The browser talks to the API, and the API talks to Supabase.

## Connect Supabase and Render

1. Create a Supabase project and keep its database password private.
2. In Supabase, open **Connect** and copy the PostgreSQL connection URI. If using Render's free service, choose the **Session pooler** connection when available; otherwise use Supabase's recommended pooler URI. Replace the password placeholder with your database password.
3. In Render, create a Blueprint from this repository and the `main` branch. The `render.yaml` file creates the API service and asks for `DATABASE_URL`.
4. Paste the Supabase PostgreSQL URI into Render's `DATABASE_URL` secret field. Leave `DATABASE_SSL=true`. Never commit this URI or put it in frontend JavaScript.
5. Wait for the API deploy. Open `https://YOUR-API.onrender.com/api/health`; it should return `{"status":"ok","database":"connected"}`.
6. Copy the API base URL and set it in `docs/api-config.js`, for example: `window.BLOODCONNECT_API_BASE_URL = 'https://YOUR-API.onrender.com';`
7. Commit and push that frontend URL change to GitHub. In the repository's **Settings → Pages**, publish from the `main` branch and `/docs` folder. The frontend will use the API and shared Supabase database.

The server creates the tables and initial blood stock rows on its first startup. Existing database records are not copied automatically; migrate them separately if needed.

## Run locally with WAMP/MySQL

1. Start WAMP and make sure MySQL is running.
2. Install Node.js, then copy `.env.example` to `.env` and set the local MySQL username, password, port, and database name. Create the database in phpMyAdmin if it does not exist.
3. Run `npm install`, then `npm start` from this folder.
4. Open `http://localhost:3000`.

When `DATABASE_URL` is a PostgreSQL URI, the API uses Supabase. If it is empty, the API uses the MySQL settings for local WAMP.
