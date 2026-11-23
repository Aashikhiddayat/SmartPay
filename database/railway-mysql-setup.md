# Railway MySQL setup for SmartBank

This guide creates the database used by the deployed Java backend. Railway holds the records; Render only runs the Java API.

## 1. Create the MySQL service

1. Create a Railway project.
2. Click **New** and add **MySQL**.
3. In the MySQL service, open the variables/connect section and copy the host, port, database name, user, and password. Do not commit or share the password.

## 2. Import the SmartBank tables

Use Railway's MySQL connection command or your local MySQL client with the Railway values. Run these files in this order:

1. `database/schema.sql`
2. `database/sample_data.sql`

The schema creates the `smartbank` database if it is missing. If Railway gives you a pre-created database name that you must use, change the `USE smartbank;` line in both SQL files to that name before importing.

## 3. Configure Render

In the Render backend service, add these values:

```text
DB_URL=jdbc:mysql://RAILWAY_HOST:RAILWAY_PORT/smartbank?useSSL=true&serverTimezone=UTC
DB_USERNAME=RAILWAY_USER
DB_PASSWORD=RAILWAY_PASSWORD
CLIENT_ORIGIN=https://YOUR-VERCEL-SITE.vercel.app
```

Render generates `JWT_SECRET` from `render.yaml`. You do not add database credentials to Vercel.

## 4. Verify

After Render deploys, visit:

```text
https://YOUR-RENDER-SERVICE.onrender.com/api/health
```

Then set this Vercel environment variable and redeploy the frontend:

```text
VITE_API_URL=https://YOUR-RENDER-SERVICE.onrender.com/api
```

## Safety note

Free services are appropriate for an academic demo only. Never load actual bank customer data or real credentials into this project.
