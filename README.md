# Collaborative Task Management API

A full-stack team workspace with a Spring Boot API and Orbit, a polished React frontend.

## Repository layout

- `backend/`: Java 21 API, persistence, Flyway migrations, and integration tests.
- `frontend/`: React + Vite UI, API client, demo workspace, and browser tests.
- Root `pom.xml`: Maven aggregator; `mvn verify` still runs backend checks.

## Frontend

For API requests, import [the Postman collection](postman/Orbit.postman_collection.json).
See [Postman setup and execution order](postman/README.md) for the complete workflow.

Requires Node.js 22.12+ and npm. From the repository root:

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. Choose **Explore the demo** to preview the UI without
a database; demo edits exist only in memory. Sign in or create an account to use
the backend. Access tokens stay in memory and signing out clears them.
Reloading the page requires signing in again.

The development server proxies `/api` to http://localhost:8080.
Production Nginx proxies the same paths to the backend container, keeping browser
requests on one origin. No wildcard CORS policy is required.

The UI includes workspace/project switching, board and list views, title search,
priority/assignee filters, task creation/editing/deletion, project management,
workspace creation/renaming, and team membership/role management.
Task lists load all API pages so board totals and local filters cover the project.
Registered users share their ID from workspace settings to join a team.

Frontend checks:

```bash
npm run build
npm test
npx playwright install chromium
npx playwright test
```

Browser tests exercise the demo at desktop/mobile sizes and verify API sign-in
and failure handling using intercepted responses.

## Planned capabilities

- JWT authentication and role-based workspace permissions
- Workspaces, projects, tasks, comments, labels, and task assignments
- Search, filtering, pagination, and task status workflows
- Audit history and real-time updates via WebSocket
- PostgreSQL, Flyway migrations, Docker Compose, OpenAPI, and CI

## Stack

Java 21 · Spring Boot · Spring Data JPA · PostgreSQL · Flyway · Docker

## Run locally

Prerequisites: Java 21, Maven, and Docker with Compose v2 (or an existing PostgreSQL instance).

Set `JWT_SECRET` using the PowerShell command below before invoking Compose,
including database-only startup: Compose validates variables for all profiles.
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
mvn -f backend/pom.xml spring-boot:run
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

To run all three services, set `JWT_SECRET` first, then run
`docker compose --profile app up --build -d`. The frontend is served at
http://localhost:3000 and the API at http://localhost:8080. PostgreSQL remains
available on port 5432. The default Compose command starts only PostgreSQL.
The full container stack requires Docker; backend tests use H2.

## Implementation milestones

The repository contains database migrations, health checks, and JWT authentication.
Workspace membership, permissions, projects, and tasks are implemented.

1. Authentication (implemented): user registration, password hashing, JWT login, and request validation.
2. Workspaces (implemented): membership and owner/admin/member permissions.
3. Projects and tasks (implemented): CRUD, assignments, status updates, filtering, and pagination.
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

## Workspace API

All workspace routes require an access token. Create a workspace with
`POST /api/workspaces` and `{"name":"Engineering"}`; its creator becomes the owner.
`GET /api/workspaces` returns only workspaces you belong to.

| Method | Endpoint | Body |
| --- | --- | --- |
| GET | `/api/workspaces/{id}` | — |
| PATCH | `/api/workspaces/{id}` | `{"name":"New name"}` |
| GET | `/api/workspaces/{id}/members` | — |
| POST | `/api/workspaces/{id}/members` | `{"userId":"<registered-user-id>","role":"MEMBER"}` |
| PATCH | `/api/workspaces/{id}/members/{userId}` | `{"role":"ADMIN"}` or `{"role":"MEMBER"}` |
| DELETE | `/api/workspaces/{id}/members/{userId}` | — |

| Action | OWNER | ADMIN | MEMBER |
| --- | --- | --- | --- |
| View workspace and membership | Yes | Yes | Yes |
| Rename workspace | Yes | Yes | No |
| Add/remove regular members | Yes | Yes | No |
| Add/remove admins or change roles | Yes | No | No |
| Leave workspace | No | Yes | Yes |

The owner cannot be removed or demoted, and ownership transfer is not implemented.
Non-members receive 404; members lacking permission receive 403. Duplicate membership
returns 409. Creation returns 201, successful removal returns 204.
Membership changes serialize on the workspace row to keep permission checks and
updates consistent. The migration backfills owner memberships for existing workspaces.
Workspace tests cover role boundaries, self-promotion prevention, owner protection,
validation, and isolation between workspaces using H2.

## Projects and tasks

All routes below start with `/api/workspaces/{workspaceId}/projects` and require
workspace membership. Owners/admins can create, replace, and delete projects.
All members can view projects and create, replace, or delete tasks.

| Method | Suffix | Action |
| --- | --- | --- |
| POST | (none) | Create project |
| GET | (none) | List projects |
| GET / PUT / DELETE | `/{projectId}` | Read / replace / delete project |
| POST | `/{projectId}/tasks` | Create task |
| GET | `/{projectId}/tasks` | Search and list tasks |
| GET / PUT / DELETE | `/{projectId}/tasks/{taskId}` | Read / replace / delete task |

Project request: `{"name":"API","description":"Backend work"}`.

Task request:

```json
{
  "title": "Implement search",
  "description": "Search task titles",
  "status": "TODO",
  "priority": "MEDIUM",
  "assigneeId": null,
  "dueAt": "2027-01-01T00:00:00Z"
}
```

Task title, status, and priority are required on both POST and PUT.
Statuses are `TODO`, `IN_PROGRESS`, and `DONE`; any transition is allowed,
including reopening completed tasks. Priorities are `LOW`, `MEDIUM`, and `HIGH`.
PUT replaces editable fields: omitted description, assigneeId, and dueAt become null.
Assignees must be workspace members. Removing a member clears their task assignments.
Deleting a project also deletes its tasks in the same transaction.

List routes accept zero-based `page` (default 0) and `size` (default 20, maximum 100).
Responses contain `content`, `page`, `size`, `totalElements`, and `totalPages`,
ordered by creation time and ID. Task lists additionally accept `status`,
`priority`, `assigneeId`, and `q` (case-insensitive literal title substring).
Filters combine with AND. For example:
`/{projectId}/tasks?status=TODO&priority=HIGH&q=search&page=0&size=10`.

Create returns 201, delete returns 204, invalid input returns 400, insufficient
role returns 403, and inaccessible or mismatched workspace/project/task paths
return 404. Tests cover CRUD, permissions, assignments, member removal, filters,
pagination, and isolation using H2; PostgreSQL migrations remain unverified locally.
