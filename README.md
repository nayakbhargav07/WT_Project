# BloodConnect

BloodConnect is a full-stack Express and MySQL application. Railway can serve its pages and API from one host. The GitHub Pages copy uses docs/api-config.js to call the Railway API and requires the Pages origin to be allowed by CORS.

## Run locally

1. Install Node.js 20 or newer and MySQL 8.
2. Create a MySQL database named BloodConnect1.
3. Copy .env.example to .env and fill in the MySQL values. Never commit .env.
4. Run npm install, then npm start.
5. Open http://localhost:3000. On startup, the app creates its tables and initial zero-unit blood stock rows from schema.sql.

## Deploy on Railway

1. Create a Railway project from this GitHub repository.
2. Add a MySQL database service to the Railway project.
3. In the app service, add variable references for MYSQLHOST, MYSQLPORT, MYSQLUSER, MYSQLPASSWORD, and MYSQLDATABASE from the MySQL service. Keep the database password in Railway variables; do not put it in source code.
4. Set the app service start command to npm start. Railway detects the Node project and installs from package-lock.json.
5. Deploy the app service and open its generated public domain. The app binds to Railway's PORT on 0.0.0.0 and serves both website pages and API endpoints.
6. Check your-domain/api/health for app and database status.
7. In Railway variables, set CORS_ORIGIN to https://nayakbhargav07.github.io (or add any additional allowed origins as a comma-separated list).
8. In docs/api-config.js, set BLOODCONNECT_API_BASE_URL to the Railway public service URL, without a trailing slash, then push that change to GitHub. The Pages frontend will send API requests to the Railway backend.

The app runs schema.sql at startup using idempotent table creation. Keep the Railway MySQL service and its persistent volume attached to the project. Export any existing local database separately before deployment if you need to preserve its records; this repository contains the schema, not a copy of your local database contents.

GitHub Pages cannot run this backend or connect to MySQL. Host the complete app through the Railway Node service.
