# Collaborative Task Management API

A portfolio-grade Spring Boot backend for teams to organize workspaces, projects, and tasks.

## Planned capabilities

- JWT authentication and role-based workspace permissions
- Workspaces, projects, tasks, comments, labels, and task assignments
- Search, filtering, pagination, and task status workflows
- Audit history and real-time updates via WebSocket
- PostgreSQL, Flyway migrations, Docker Compose, OpenAPI, and CI

## Stack

Java 21 · Spring Boot · Spring Data JPA · PostgreSQL · Flyway · Docker

## Run locally

Prerequisites: Java 21, Maven, and Docker with Compose v2.

Start PostgreSQL and wait for it to become healthy:

```bash
docker compose up -d --wait
```

Then start the API:

Set `JWT_SECRET` to a Base64-encoded random key of at least 32 bytes.
For PowerShell, generate a key for this terminal session:

```powershell
$env:JWT_SECRET = [Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
```

Keep the same secret across restarts if existing tokens should remain valid.

```bash
mvn spring-boot:run
```

Check application and database health at `http://localhost:8080/actuator/health`.
A healthy instance returns `{"status":"UP"}`. Flyway applies the initial schema on startup.

| Variable | Local default |
| --- | --- |
| `DB_URL` | `jdbc:postgresql://localhost:5432/collab_tasks` |
| `DB_USERNAME` | `collab` |
| `DB_PASSWORD` | `collab` |
| `PORT` | `8080` |
| `JWT_SECRET` | Required; Base64-encoded random key, at least 32 bytes |

The bundled database credentials are for local development. Set the variables above for other environments.

Run build verification with `mvn verify`. Stop PostgreSQL with `docker compose down`;
its data stays in the named volume.

## Implementation milestones

The repository contains database migrations, health checks, and JWT authentication.
Workspace permissions and the remaining collaboration features are planned.

1. Authentication (implemented): user registration, password hashing, JWT login, and request validation.
2. Workspaces: membership and owner/admin/member permissions.
3. Projects and tasks: CRUD, assignments, status workflows, filtering, and pagination.
4. Collaboration: comments, labels, audit history, and WebSocket updates.
5. Delivery: integration tests, OpenAPI documentation, and CI.

## Authentication API

| Method | Endpoint | Body / authentication | Result |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | `{"email":"alice@example.com","displayName":"Alice","password":"a-long-password"}` | 201 with user ID, email, and display name |
| POST | `/api/auth/login` | `{"email":"alice@example.com","password":"a-long-password"}` | 200 with accessToken, tokenType, expiresIn |
| GET | `/api/auth/me` | `Authorization: Bearer <accessToken>` | 200 with the authenticated user's profile |

Passwords must contain 12–128 characters and are stored as salted PBKDF2 hashes.
Emails are normalized to lowercase. Duplicate registrations return 409, invalid
requests return 400, and incorrect credentials or invalid tokens return 401.
Access tokens expire after one hour. Only registration, login, and health are public.
There is no refresh-token or logout/revocation endpoint yet.

`mvn verify` runs authentication integration tests using H2 with Hibernate-generated
tables. These tests cover HTTP behavior, password hashing, and token validation;
PostgreSQL migrations still require verification against PostgreSQL.
