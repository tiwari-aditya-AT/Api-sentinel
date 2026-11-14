# Run locally

## Quick start

From the project root, start the backend:

```powershell
.\mvnw.cmd -Plocal spring-boot:run "-Dspring-boot.run.profiles=local"
```

In a second terminal, start the frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open the URL Vite prints, usually `http://localhost:5173`. Create an account on
the sign-in page, then add monitors.

## What the local profile does

- Reads the datasource from `src/main/resources/application-local.properties`.
  This checkout points at the Neon development database, so existing monitor
  history is available.
- Allows private targets such as `http://localhost:5173` for local testing
- Uses a development-only JWT secret unless `JWT_SECRET` is set
- Does not run Flyway; Hibernate updates the schema

To use a self-contained H2 database instead, stop the backend and replace the
three datasource lines with:

```properties
spring.datasource.url=jdbc:h2:file:./data/api-sentinel;MODE=PostgreSQL;DEFAULT_NULL_ORDERING=HIGH
spring.datasource.username=sa
spring.datasource.password=
spring.datasource.driver-class-name=org.h2.Driver
```

Then start with the same `-Plocal` command. To reset local H2 data, delete
`data/api-sentinel.mv.db`.

## Using PostgreSQL instead

Set the variables from `.env.example` in your terminal or IDE and run without
the local profile:

```powershell
.\mvnw.cmd spring-boot:run
```

Production startup enables Flyway. A new database receives the initial schema
automatically. An existing database without Flyway metadata is baselined at
version 1, then future migrations run normally.

Do not commit real database credentials or JWT secrets. The local H2 profile
exists so that no production secrets are needed for development.
