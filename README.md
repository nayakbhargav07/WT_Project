# BloodConnect

BloodConnect uses GitHub Pages for the website, Render for the Express API, and TiDB Cloud Starter for a shared MySQL-compatible database. The code and deployment settings are stored in this GitHub repository.

## Deploy the database on TiDB Cloud

1. Sign in to TiDB Cloud and create a TiDB Cloud Starter instance using MySQL compatibility.
2. In the connection panel, choose the public endpoint and copy the host, port, username, and generated password. TiDB Starter requires TLS; this project enables it with MYSQL_SSL=true.
3. Create/select the database name for the app (for example, test). Keep the database password private.
4. TiDB Starter currently provides a free monthly quota for eligible instances. The service restricts new connections after the quota is reached.

## Deploy the API on Render

1. Sign in to Render using the GitHub account that owns this repository.
2. Choose New > Blueprint, connect nayakbhargav07/WT_Project, and select the main branch. Render reads render.yaml.
3. During Blueprint setup, enter the TiDB values for MYSQLHOST, MYSQLPORT, MYSQLUSER, MYSQLPASSWORD, and MYSQLDATABASE. The Blueprint already sets TLS, the GitHub Pages CORS origin, health check, and start command.
4. Apply the Blueprint and wait for the deploy to complete.
5. In Render, open the web service and copy its public onrender.com URL. Check URL/api/health; it should report that the database is connected.

## Connect GitHub Pages to the API

After the Render service is deployed, set BLOODCONNECT_API_BASE_URL in docs/api-config.js to the Render public URL, including https:// and without a trailing slash. Commit and push that change. The Pages frontend will then call the Render API.

Render's free web service sleeps after 15 minutes without traffic and can take about a minute to wake for the next request. TiDB's free tier also has storage and monthly request quotas. Check each provider's dashboard for current usage and limits.

## Run locally

1. Install Node.js and MySQL 8.
2. Copy .env.example to .env and fill in the database values. Use MYSQL_SSL=true for TiDB Cloud.
3. Run npm install and npm start.
4. Open http://localhost:3000. The app creates the required tables and initial blood-stock rows on startup.

The schema and application code are in this repository. Existing records from a previous database provider must be exported and imported separately; they are not stored in GitHub.