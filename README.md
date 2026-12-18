<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/f6b7bd10-f4d6-4b4e-a7a1-3d4a371c0e93

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Copy `.env.example` to `.env` and set `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DB_NAME`, and `MYSQL_SSL` for the MySQL database used by the Express API.
3. Run the app:
   `npm run dev`

The public home page loads from `/api/public/home`; doctor schedules and appointments also use the Express API. In production, route the website and `/api/*` requests to this Node app and configure the same database variables. A PHP/LiteSpeed host serving `index.php` does not run this app's API, so its `/api/public/home` route returns 404 until the Node app and routing are deployed.

## Deploy on Vercel

Set `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DB_NAME`, `MYSQL_SSL`, `GEMINI_API_KEY`, and `APP_URL` in Vercel Environment Variables. Run `npx drizzle-kit push --config=src/db/mysql/drizzle.config.ts` once against the remote database to create tables.
