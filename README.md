# SmartBank

SmartBank is an academic banking and account-management application. It uses a React + TypeScript frontend and a Java 21/Javalin backend. Banking rules live in ordinary Java classes; data access will use JDBC and MySQL. Spring and Hibernate are intentionally not used.

## Current phase

Phases 1 and 2 are complete: the normalized MySQL 8 schema and the Java/Maven backend foundation are ready. Authentication, real repositories, and financial REST endpoints are added in later phases, so this repository does not yet run as a complete web application.

## Project structure

```
smartbank/
├── backend/          Java 21 + Maven API (Phase 2 onward)
├── frontend/         React + TypeScript UI (Phase 8 onward)
├── database/         MySQL schema and safe demonstration configuration
└── documentation/    Architecture, diagrams, and screenshots
```

## Database setup (MySQL 8)

1. Install MySQL 8 and create a local database user with a strong password.
2. From a MySQL client, run:

   ```sql
   SOURCE database/schema.sql;
   USE smartbank;
   SOURCE database/sample_data.sql;
   ```

3. Verify the tables with `SHOW TABLES;`.

`sample_data.sql` intentionally contains configuration and reward-rule data only. User accounts and password hashes will be created through the registration flow in Phase 3; credentials are never seeded as plaintext.

## Schema decisions

- Monetary values use `DECIMAL(15,2)` and will be handled as `BigDecimal` in Java.
- `transactions` is the business event. `transaction_entries` is its balanced ledger: transfers have one debit and one credit entry sharing the same transaction reference.
- Reward events, notifications, audit records, and fixed deposits are separated to avoid duplicated or multi-valued columns.
- Account ownership and status are enforced in later Java service/repository layers as well as represented through foreign keys and indexes here.

## Environment variables for later phases

Do not commit the real values. The backend will use names like:

```text
DB_URL=jdbc:mysql://localhost:3306/smartbank
DB_USERNAME=smartbank_app
DB_PASSWORD=change-me
JWT_SECRET=use-a-long-random-secret
CLIENT_ORIGIN=http://localhost:5173
```

Copy `backend/.env.example` to your environment configuration. On Windows PowerShell, values can be set for the current terminal session with `$env:DB_URL = '...'`. Never commit a populated `.env` file.

## Backend verification

Install Java 21 and Apache Maven, then run the following from the `backend` folder:

```powershell
mvn test
mvn package
```

After Phase 3 supplies authentication configuration, start the API with:

```powershell
mvn exec:java -Dexec.mainClass=com.smartbank.SmartBankApplication
```

The initial health check is `GET /api/health`.

## Run the full local demo

1. Import the database. PowerShell supports piping SQL into the MySQL client:

   ```powershell
   Get-Content database/schema.sql | & "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p
   Get-Content database/sample_data.sql | & "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p
   ```

2. Create a MySQL application user (replace the password before use):

   ```sql
   CREATE USER 'smartbank_app'@'localhost' IDENTIFIED BY 'choose-a-strong-password';
   GRANT ALL PRIVILEGES ON smartbank.* TO 'smartbank_app'@'localhost';
   FLUSH PRIVILEGES;
   ```

3. Set the backend environment values in the terminal used to launch the API. Do not put actual secrets in Git:

   ```powershell
   $env:DB_URL='jdbc:mysql://localhost:3306/smartbank?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata'
   $env:DB_USERNAME='smartbank_app'
   $env:DB_PASSWORD='choose-a-strong-password'
   $env:JWT_SECRET='replace-this-with-a-long-random-secret-at-least-32-characters'
   cd backend
   & 'C:\Program Files\apache-maven-3.10.2\bin\mvn.cmd' exec:java -Dexec.mainClass=com.smartbank.SmartBankApplication
   ```

4. Install the regular Node.js distribution (it includes `npm`) if it is not already available. Then, in another terminal:

   ```powershell
   cd frontend
   & 'C:\Program Files\nodejs\npm.cmd' install
   & 'C:\Program Files\nodejs\npm.cmd' run dev
   ```

5. Open `http://localhost:5173`, create a customer account, open a savings/current account, and use Deposit to add funds before trying withdrawals, transfers, or purchases.

The live demo API is at `http://localhost:7000/api`; `http://localhost:7000/api/health` returns a health response.

## Deployment plan

Use this public deployment layout:

```text
Vercel (React frontend) → Render (Java API Docker service) → Railway MySQL
```

The database contains all customer, account, transaction, and reward records. Neither Vercel nor Render stores this banking data.

### 1. Railway: create MySQL

Create a Railway project and add a MySQL database. Copy its public connection values. Import `database/schema.sql` first and `database/sample_data.sql` second using Railway's database connection command or a MySQL client.

Detailed instructions: [Railway MySQL setup](database/railway-mysql-setup.md).

### 2. Render: deploy the backend

Push this repository to GitHub, then create a Render **Web Service** from it:

- Runtime: **Docker**
- Root directory: `backend`
- Dockerfile: `backend/Dockerfile` (or `Dockerfile` when the root directory is `backend`)
- Health check: `/api/health`

Alternatively, create the Render service using the supplied root-level `render.yaml`. It creates the Docker service but deliberately leaves database values for you to enter privately in Render.

Set these Render environment variables from the Railway MySQL connection details:

```text
DB_URL=jdbc:mysql://YOUR_RAILWAY_HOST:YOUR_RAILWAY_PORT/smartbank?useSSL=true&serverTimezone=UTC
DB_USERNAME=YOUR_RAILWAY_MYSQL_USER
DB_PASSWORD=YOUR_RAILWAY_MYSQL_PASSWORD
JWT_SECRET=a-long-random-secret
PORT=10000
CLIENT_ORIGIN=https://YOUR-VERCEL-PROJECT.vercel.app
```

After a successful deployment, note the API URL, such as `https://smartbank-api.onrender.com`.

### 3. Vercel: deploy the frontend

Import the same GitHub repository into Vercel with **Root Directory** set to `frontend`. Add one production environment variable:

```text
VITE_API_URL=https://smartbank-api.onrender.com/api
```

Vercel builds the `frontend/dist` folder. `frontend/vercel.json` ensures React routes load correctly. Update `CLIENT_ORIGIN` in Render to the final Vercel URL and redeploy the backend.

Never put database passwords or `JWT_SECRET` in Vercel; values beginning with `VITE_` are visible in the browser.
